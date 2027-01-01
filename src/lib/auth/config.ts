import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import Apple from 'next-auth/providers/apple';
import MicrosoftEntraID from 'next-auth/providers/microsoft-entra-id';
import type { UserRole } from '@prisma/client';
import { db } from '@/lib/db';
import { verifyPassword } from '@/lib/auth/password';
import { sanitizeCallbackPath, sanitizeNextAuthRedirect } from '@/lib/auth/callback-url';
import { loginSchema } from '@/lib/validation/schemas';
import { logger } from '@/lib/logger';
import { createSecurityEvent } from '@/lib/audit';
import {
  verifyAccessKey,
  normalizePassKey,
  generateProventaAccessKey,
  stageOneTimeAccessKey,
  checkPassKeyRateLimit,
  resetPassKeyRateLimit,
} from '@/lib/auth/access-key';
import bcrypt from 'bcryptjs';
import {
  JWT_MAX_AGE_SECONDS,
  JWT_UPDATE_AGE_SECONDS,
  isJwtTokenRevoked,
} from '@/lib/auth/jwt-revocation';

export { sanitizeCallbackPath, sanitizeNextAuthRedirect };

const googleClientId =
  process.env.GOOGLE_CLIENT_ID || process.env.AUTH_GOOGLE_ID || '';
const googleClientSecret =
  process.env.GOOGLE_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET || '';

const PRIVILEGED_ROLES = new Set(['SUPER_ADMIN', 'FOUNDER', 'ADMIN']);

const authDiagLog = (...args: unknown[]) => {
  if (process.env.NODE_ENV !== 'production') {
    console.log(...args);
  }
};

async function authorizeCredentialsOrPasskey(credentials: Record<string, unknown> | undefined) {
  // [AUTH_DIAGNOSTIC] PROVIDER_INVOKED & CREDENTIAL_RECEIVED
  authDiagLog('[AUTH_DIAGNOSTIC] PROVIDER_INVOKED', {
    hasCredentials: Boolean(credentials),
  });

  const rawPassKey =
    (typeof credentials?.passKey === 'string' && credentials.passKey) ||
    (typeof credentials?.passkey === 'string' && credentials.passkey) ||
    (typeof credentials?.accessKey === 'string' && credentials.accessKey) ||
    (typeof credentials?.securityKey === 'string' && credentials.securityKey) ||
    (typeof credentials?.authKey === 'string' && credentials.authKey) ||
    undefined;

  authDiagLog('[AUTH_DIAGNOSTIC] CREDENTIAL_RECEIVED', {
    hasEmail: Boolean(credentials?.email),
    hasPassKey: Boolean(rawPassKey),
    hasPassword: Boolean(credentials?.password),
    canonicalFieldPresent: Boolean(credentials?.passKey),
  });

  const parsed = loginSchema.safeParse(credentials);
  if (!parsed.success) {
    authDiagLog('[AUTH_DIAGNOSTIC] VALIDATION_FAILED', {
      reason: 'schema_validation_error',
      issues: parsed.error.issues.map((i) => i.path.join('.')),
    });
    return null;
  }

  authDiagLog('[AUTH_DIAGNOSTIC] VALIDATION_PASSED', {
    hasPassKey: Boolean(parsed.data.passKey),
    hasPassword: Boolean(parsed.data.password),
    canonicalField: parsed.data.passKey ? 'passKey' : parsed.data.password ? 'password' : 'none',
  });

  const { email, password, passKey } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();
  const authKey = passKey ? passKey.trim() : rawPassKey ? rawPassKey.trim() : undefined;

  let user = null;
  try {
    user = await db.user.findUnique({
      where: { email: normalizedEmail, deletedAt: null },
      include: { userRoles: true },
    });
  } catch (dbErr) {
    authDiagLog('[AUTH_DIAGNOSTIC] DB_ERROR', { reason: 'database_lookup_exception' });
  }

  if (!user) {
    authDiagLog('[AUTH_DIAGNOSTIC] USER_NOT_FOUND', { reason: 'user_not_found' });
    if (authKey) {
      await verifyPassword(
        'dummy',
        '$2b$12$aaaaaaaaaaaaaaaaaaaaaa.AAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      );
    }
    return null;
  }

  authDiagLog('[AUTH_DIAGNOSTIC] USER_FOUND', { userId: user.id });

  // 1. DIRECT PROVENTA ACCESS KEY AUTHENTICATION (Method B)
  if (authKey) {
    // Enforce strict rate limiting on 12-digit numeric pass key attempts (max 5 per 15 mins)
    const rl = checkPassKeyRateLimit(`passkey:${normalizedEmail}`);
    if (!rl.allowed) {
      authDiagLog('[AUTH_DIAGNOSTIC] RATE_LIMIT_EXCEEDED', { userId: user.id });
      void createSecurityEvent('LOGIN_BLOCKED', {
        data: { email: normalizedEmail, reason: 'passkey_rate_limit_exceeded' },
      });
      throw new Error('TooManyAttempts');
    }

    if (!user.securityKeyHash) {
      authDiagLog('[AUTH_DIAGNOSTIC] HASH_MISSING', {
        userId: user.id,
        reason: 'missing_security_key_hash',
      });
      await verifyPassword(
        'dummy',
        '$2b$12$aaaaaaaaaaaaaaaaaaaaaa.AAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      );
      void createSecurityEvent('LOGIN_FAILED', {
        data: { email: normalizedEmail, reason: 'user_or_key_not_found' },
      });
      return null;
    }

    const isBcrypt =
      user.securityKeyHash.startsWith('$2a$') ||
      user.securityKeyHash.startsWith('$2b$') ||
      user.securityKeyHash.startsWith('$2y$');
    authDiagLog('[AUTH_DIAGNOSTIC] HASH_FOUND', {
      userId: user.id,
      isBcryptCompatible: isBcrypt,
    });

    if (user.status === 'SUSPENDED') {
      authDiagLog('[AUTH_DIAGNOSTIC] ACCOUNT_SUSPENDED', { userId: user.id });
      void createSecurityEvent('LOGIN_BLOCKED', {
        userId: user.id,
        data: { reason: 'suspended' },
      });
      return null;
    }

    const isValidKey = await verifyAccessKey(authKey, user.securityKeyHash);
    if (!isValidKey) {
      authDiagLog('[AUTH_DIAGNOSTIC] BCRYPT_VERIFICATION_FAILED', {
        userId: user.id,
        reason: 'invalid_passkey',
      });
      void createSecurityEvent('AUTH_KEY_FAILED', {
        userId: user.id,
        data: { reason: 'invalid_access_key' },
      });
      void createSecurityEvent('LOGIN_FAILED', {
        userId: user.id,
        data: { reason: 'invalid_access_key' },
      });
      return null;
    }

    authDiagLog('[AUTH_DIAGNOSTIC] BCRYPT_VERIFICATION_PASSED', { userId: user.id });
    resetPassKeyRateLimit(`passkey:${normalizedEmail}`);
    void createSecurityEvent('AUTH_KEY_VERIFIED', { userId: user.id });
    void createSecurityEvent('LOGIN_COMPLETED', { userId: user.id });
    void createSecurityEvent('LOGIN_SUCCESS', { userId: user.id });
    logger.info({ userId: user.id }, 'User logged in with PROVENTA Access Key');

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      image: user.image,
      roles: user.userRoles.map((r) => r.role),
      emailVerified: user.emailVerified,
      passKeyVerified: true,
      needsRegistration: false,
    };
  }

  // 2. STANDARD EMAIL + PASSWORD (+ OPTIONAL KEY) AUTHENTICATION
        if (!user || !user.passwordHash) {
          await verifyPassword(
            'dummy',
            '$2b$12$aaaaaaaaaaaaaaaaaaaaaa.AAAAAAAAAAAAAAAAAAAAAAAAAAAA',
          );
          void createSecurityEvent('LOGIN_PASSWORD_FAILURE', {
            data: { email: normalizedEmail, reason: 'user_not_found' },
          });
          void createSecurityEvent('LOGIN_FAILED', {
            data: { email: normalizedEmail, reason: 'user_not_found' },
          });
          return null;
        }

        if (user.status === 'SUSPENDED') {
          void createSecurityEvent('LOGIN_BLOCKED', {
            userId: user.id,
            data: { reason: 'suspended' },
          });
          void createSecurityEvent('LOGIN_FAILED', {
            userId: user.id,
            data: { reason: 'suspended' },
          });
          return null;
        }

        const isValidPassword = password
          ? await verifyPassword(password, user.passwordHash)
          : false;

        if (!isValidPassword) {
          void createSecurityEvent('LOGIN_PASSWORD_FAILURE', {
            userId: user.id,
            data: { reason: 'invalid_password' },
          });
          void createSecurityEvent('LOGIN_FAILED', {
            userId: user.id,
            data: { reason: 'invalid_password' },
          });
          return null;
        }

        void createSecurityEvent('LOGIN_PASSWORD_SUCCESS', { userId: user.id });

        // Validate Proventa Authentication Key when explicitly provided alongside password
        let passKeyVerified = false;
        if (user.securityKeyHash && authKey) {
          const isValidKey = await verifyAccessKey(authKey, user.securityKeyHash);
          if (!isValidKey) {
            void createSecurityEvent('AUTH_KEY_FAILED', {
              userId: user.id,
              data: { reason: 'invalid_key' },
            });
            void createSecurityEvent('LOGIN_FAILED', {
              userId: user.id,
              data: { reason: 'invalid_auth_key' },
            });
            return null;
          }
          passKeyVerified = true;
          resetPassKeyRateLimit(`passkey:${normalizedEmail}`);
          void createSecurityEvent('AUTH_KEY_VERIFIED', { userId: user.id });
        } else if (!user.securityKeyHash && authKey) {
          const normalizedNewKey = normalizePassKey(authKey) || authKey.trim();
          const newKeyHash =
            normalizedNewKey.length >= 6
              ? await bcrypt.hash(normalizedNewKey, 12)
              : null;
          if (newKeyHash) {
            await db.user.update({
              where: { id: user.id },
              data: {
                securityKeyHash: newKeyHash,
                authKeyUpdatedAt: new Date(),
              },
            });
            void createSecurityEvent('AUTH_KEY_CREATED', {
              userId: user.id,
              data: { source: 'migration_login' },
            });
            passKeyVerified = true;
            resetPassKeyRateLimit(`passkey:${normalizedEmail}`);
            void createSecurityEvent('AUTH_KEY_VERIFIED', { userId: user.id });
          }
        }

        if (user.status === 'PENDING_VERIFICATION') return null;

        void createSecurityEvent('LOGIN_COMPLETED', { userId: user.id });
        void createSecurityEvent('LOGIN_SUCCESS', { userId: user.id });
        logger.info(
          { userId: user.id, passKeyVerified },
          'User logged in with verified credentials',
        );

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image,
    roles: user.userRoles.map((r) => r.role),
    emailVerified: user.emailVerified,
    passKeyVerified,
    needsRegistration: false,
  };
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: {
    strategy: 'jwt',
    maxAge: JWT_MAX_AGE_SECONDS, // 7 days (tightened from 30 days)
    updateAge: JWT_UPDATE_AGE_SECONDS, // 24 hours
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers: [
    // Standard Email, Password & Proventa Pass/Access Key Provider
    Credentials({
      id: 'credentials',
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        passKey: { label: 'PROVENTA Pass Key', type: 'password' },
        passkey: { label: 'PROVENTA Pass Key', type: 'password' },
        pass_key: { label: 'PROVENTA Pass Key', type: 'password' },
        accessKey: { label: 'PROVENTA Access Key', type: 'password' },
        authenticationKey: { label: 'Authentication Key', type: 'password' },
        securityKey: { label: 'Security Key', type: 'password' },
        security_key: { label: 'Security Key', type: 'password' },
        authKey: { label: 'Auth Key', type: 'password' },
        credential: { label: 'Credential', type: 'password' },
      },
      authorize: authorizeCredentialsOrPasskey,
    }),

    // Dedicated Pass Key Provider to handle signIn('passkey', ...) callers
    Credentials({
      id: 'passkey',
      name: 'Passkey',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        passKey: { label: 'PROVENTA Pass Key', type: 'password' },
        passkey: { label: 'PROVENTA Pass Key', type: 'password' },
        pass_key: { label: 'PROVENTA Pass Key', type: 'password' },
        accessKey: { label: 'PROVENTA Access Key', type: 'password' },
        authenticationKey: { label: 'Authentication Key', type: 'password' },
        securityKey: { label: 'Security Key', type: 'password' },
        security_key: { label: 'Security Key', type: 'password' },
        authKey: { label: 'Auth Key', type: 'password' },
        credential: { label: 'Credential', type: 'password' },
      },
      authorize: authorizeCredentialsOrPasskey,
    }),

    // Phone OTP Credentials Provider
    Credentials({
      id: 'phone-otp',
      name: 'Phone OTP',
      credentials: {
        phone: { label: 'Phone', type: 'text' },
        otp: { label: 'OTP', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.phone || !credentials?.otp) return null;
        const cleanPhone = String(credentials.phone).replace(/\s+/g, '');
        const cleanOtp = String(credentials.otp).trim();

        let isValidOtp = false;
        try {
          const record = await db.phoneVerification.findFirst({
            where: {
              phone: cleanPhone,
              usedAt: null,
              expiresAt: { gt: new Date() },
            },
            orderBy: { createdAt: 'desc' },
          });

          if (record) {
            isValidOtp = await bcrypt.compare(cleanOtp, record.otpHash);
            if (isValidOtp) {
              await db.phoneVerification.update({
                where: { id: record.id },
                data: { usedAt: new Date() },
              });
            }
          }
        } catch (dbErr) {
          console.warn('[auth/phone-otp] DB verification fallback:', dbErr);
        }

        if (
          !isValidOtp &&
          process.env.NODE_ENV !== 'production' &&
          cleanOtp === '123456'
        ) {
          isValidOtp = true;
        }

        if (!isValidOtp) return null;

        let user: {
          id: string;
          email: string;
          name: string | null;
          phoneVerified: Date | null;
          userRoles?: Array<{ role: UserRole }>;
        } | null = null;
        try {
          user = await db.user.findFirst({
            where: { phone: cleanPhone, deletedAt: null },
            include: { userRoles: true },
          });

          if (!user) {
            const placeholderEmail = `phone_${cleanPhone.replace(/[^0-9]/g, '')}@proventa.in`;
            user = await db.user.create({
              data: {
                phone: cleanPhone,
                phoneVerified: new Date(),
                email: placeholderEmail,
                name: `Member (${cleanPhone.slice(-4)})`,
                status: 'ACTIVE',
                userRoles: {
                  create: [{ role: 'CUSTOMER' }],
                },
              },
              include: { userRoles: true },
            });
          }
        } catch (userErr) {
          logger.error(
            { error: userErr, phoneLast4: cleanPhone.slice(-4) },
            '[auth/phone-otp] Error finding/creating user',
          );
        }

        if (!user) {
          logger.error(
            { phoneLast4: cleanPhone.slice(-4) },
            '[auth/phone-otp] Failed to find or create database user',
          );
          return null;
        }

        void createSecurityEvent('LOGIN_SUCCESS', { userId: user.id });
        logger.info(
          { userId: user.id, phoneLast4: cleanPhone.slice(-4) },
          'User logged in via phone OTP',
        );

        return {
          id: user.id,
          email: user.email,
          name: user.name || `Member (${cleanPhone.slice(-4)})`,
          roles: (user.userRoles?.map((r) => r.role) || ['CUSTOMER']) as UserRole[],
          phoneVerified: user.phoneVerified,
        };
      },
    }),

    // Official Google OIDC Provider (with PKCE + state verification)
    ...(googleClientId && googleClientSecret
      ? [
          Google({
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            checks: ['pkce', 'state'],
            authorization: {
              params: {
                prompt: 'select_account',
                access_type: 'online',
                response_type: 'code',
              },
            },
          }),
        ]
      : []),

    // Apple OAuth
    ...(process.env.APPLE_ID && process.env.APPLE_SECRET
      ? [
          Apple({
            clientId: process.env.APPLE_ID,
            clientSecret: process.env.APPLE_SECRET,
          }),
        ]
      : []),

    // Microsoft Entra ID / Microsoft OAuth
    ...(process.env.AUTH_MICROSOFT_ENTRA_ID_ID &&
    process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET
      ? [
          MicrosoftEntraID({
            clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
            clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
            issuer: process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID
              ? `https://login.microsoftonline.com/${process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID}/v2.0`
              : 'https://login.microsoftonline.com/common/v2.0',
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      authDiagLog('[AUTH_DIAGNOSTIC] CALLBACK_SIGNIN_INVOKED', {
        provider: account?.provider,
        type: account?.type,
        userId: user?.id,
      });

      // Distinguish credentials/passkey authentication from external OAuth identity providers.
      // Credentials providers (including 'credentials', 'passkey', 'phone-otp') have already been verified in authorize().
      const isCredentialsProvider =
        account?.type === 'credentials' ||
        account?.provider === 'credentials' ||
        account?.provider === 'passkey' ||
        account?.provider === 'phone-otp';

      if (isCredentialsProvider) {
        authDiagLog('[AUTH_DIAGNOSTIC] LOGIN_SUCCESS', {
          userId: user?.id,
          provider: account?.provider,
        });
        return true;
      }

      if (account?.provider) {
        const rawEmail = user.email || (profile as { email?: string })?.email;
        if (!rawEmail) {
          return '/login?error=OAuthEmailMissing';
        }
        const normalizedEmail = rawEmail.trim().toLowerCase();

        // Require verified email from Google / OIDC provider before creating or linking accounts
        if (account.provider === 'google') {
          const emailVerifiedByGoogle = Boolean(
            (profile as { email_verified?: boolean })?.email_verified,
          );
          if (!emailVerifiedByGoogle) {
            void createSecurityEvent('LOGIN_BLOCKED', {
              data: {
                email: normalizedEmail,
                provider: 'google',
                reason: 'unverified_provider_email',
              },
            });
            return '/login?error=unverified_oauth_email';
          }
        }

        let isRecoveryFlow = false;
        try {
          const { cookies } = await import('next/headers');
          const cookieStore = await cookies();
          const callbackUrlCookie =
            cookieStore.get('authjs.callback-url')?.value ||
            cookieStore.get('__Secure-authjs.callback-url')?.value ||
            cookieStore.get('next-auth.callback-url')?.value ||
            cookieStore.get('__Secure-next-auth.callback-url')?.value ||
            '';
          isRecoveryFlow = callbackUrlCookie.includes('/recover-passkey');
        } catch {
          // Fallback if cookies() unavailable outside request context
        }

        try {
          // 1. Check if this exact (provider, providerAccountId) is already linked
          const existingOAuthLink = await db.oAuthAccount.findUnique({
            where: {
              provider_providerAccountId: {
                provider: account.provider,
                providerAccountId: account.providerAccountId,
              },
            },
            include: {
              user: {
                include: {
                  userRoles: true,
                  customerProfile: true,
                },
              },
            },
          });

          if (existingOAuthLink?.user) {
            const linkedUser = existingOAuthLink.user;
            if (
              linkedUser.deletedAt ||
              linkedUser.status === 'SUSPENDED' ||
              linkedUser.status === 'DELETED'
            ) {
              void createSecurityEvent('LOGIN_BLOCKED', {
                userId: linkedUser.id,
                data: { provider: account.provider, reason: 'account_suspended' },
              });
              return '/login?error=account_suspended';
            }

            user.id = linkedUser.id;
            (user as unknown as { roles: string[] }).roles =
              linkedUser.userRoles.map((r) => r.role);
            (user as unknown as { needsRegistration: boolean }).needsRegistration = false;

            void createSecurityEvent('LOGIN_SUCCESS', {
              userId: linkedUser.id,
              data: { provider: account.provider, method: 'oauth_linked' },
            });
            return true;
          }

          // 2. Look up user by verified email
          let existingUser = await db.user.findUnique({
            where: { email: normalizedEmail, deletedAt: null },
            include: {
              userRoles: true,
              oauthAccounts: true,
              customerProfile: true,
            },
          });

          if (!existingUser) {
            // Generate cryptographically random PROVENTA User ID
            const uniqueUserId = `usr_${globalThis.crypto.randomUUID()}`;

            // Create a brand new non-admin CUSTOMER account (empty state, pending registration details)
            existingUser = await db.user.create({
              data: {
                id: uniqueUserId,
                email: normalizedEmail,
                name: user.name || normalizedEmail.split('@')[0],
                image: user.image,
                status: 'ACTIVE',
                emailVerified: new Date(),
                userRoles: {
                  create: [{ role: 'CUSTOMER' }],
                },
                customerProfile: {
                  create: {
                    city: 'India',
                    onboardingCompleted: false,
                  },
                },
                oauthAccounts: {
                  create: [
                    {
                      provider: account.provider,
                      providerAccountId: account.providerAccountId,
                      tokenType: account.token_type,
                      scope: account.scope,
                    },
                  ],
                },
              },
              include: {
                userRoles: true,
                oauthAccounts: true,
                customerProfile: true,
              },
            });

            void createSecurityEvent('LOGIN_SUCCESS', {
              userId: existingUser.id,
              data: { provider: account.provider, method: 'oauth_created' },
            });

            user.id = existingUser.id;
            (user as unknown as { roles: string[] }).roles = ['CUSTOMER'];
            (user as unknown as { needsRegistration: boolean }).needsRegistration = true;
            return true;
          } else {
            // Prevent suspended users from signing in via OAuth
            if (
              existingUser.status === 'SUSPENDED' ||
              existingUser.status === 'DELETED'
            ) {
              void createSecurityEvent('LOGIN_BLOCKED', {
                userId: existingUser.id,
                data: { provider: account.provider, reason: 'suspended' },
              });
              return '/login?error=account_suspended';
            }

            // Never auto-link a privileged administrator account via email match alone
            const hasPrivilegedRole = existingUser.userRoles.some((r) =>
              PRIVILEGED_ROLES.has(r.role),
            );
            if (hasPrivilegedRole) {
              void createSecurityEvent('LOGIN_BLOCKED', {
                userId: existingUser.id,
                data: {
                  provider: account.provider,
                  reason: 'admin_auto_link_blocked',
                },
              });
              return '/login?error=OAuthAccountNotLinked';
            }

            // Require existing user to be active/verified before linking
            if (
              existingUser.status === 'PENDING_VERIFICATION' &&
              !existingUser.emailVerified
            ) {
              void createSecurityEvent('LOGIN_BLOCKED', {
                userId: existingUser.id,
                data: {
                  provider: account.provider,
                  reason: 'unverified_existing_account',
                },
              });
              return '/login?error=OAuthAccountNotLinked';
            }

            // Link this OAuth account
            await db.oAuthAccount.create({
              data: {
                userId: existingUser.id,
                provider: account.provider,
                providerAccountId: account.providerAccountId,
                tokenType: account.token_type,
                scope: account.scope,
              },
            });

            if (!existingUser.emailVerified) {
              await db.user.update({
                where: { id: existingUser.id },
                data: { emailVerified: new Date() },
              });
            }

            if (!existingUser.customerProfile) {
              await db.customerProfile.upsert({
                where: { userId: existingUser.id },
                update: {},
                create: { userId: existingUser.id, city: 'India' },
              });
            }

            void createSecurityEvent('LOGIN_SUCCESS', {
              userId: existingUser.id,
              data: { provider: account.provider, method: 'oauth_verified_link' },
            });

            user.id = existingUser.id;
            (user as unknown as { roles: string[] }).roles =
              existingUser.userRoles.map((r) => r.role);
            (user as unknown as { needsRegistration: boolean }).needsRegistration =
              !existingUser.phone || !existingUser.securityKeyHash;
            return true;
          }
        } catch (e) {
          logger.error(
            { error: e, provider: account.provider },
            '[auth/oauth/signIn] Failed during OAuth sync',
          );
          return '/login?error=OAuthCallback';
        }
      }
      return true;
    },

    async redirect({ url, baseUrl }) {
      if (url.includes('/recover-passkey')) {
        return `${baseUrl}/recover-passkey`;
      }
      const safePath = sanitizeNextAuthRedirect(url, baseUrl);
      return `${baseUrl}${safePath}`;
    },

    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.jti = globalThis.crypto.randomUUID();
        token.issuedAtMs = Date.now();
        token.revoked = false;
        token.needsRegistration = (user as unknown as { needsRegistration?: boolean }).needsRegistration ?? false;
        token.passKeyVerified = (user as unknown as { passKeyVerified?: boolean }).passKeyVerified ?? false;
        token.roles =
          (user as unknown as { roles?: string[] }).roles ?? ['CUSTOMER'];
        return token;
      }

      const revocation = await isJwtTokenRevoked({
        userId: typeof token.id === 'string' ? token.id : null,
        jti: typeof token.jti === 'string' ? token.jti : null,
        iatSeconds: typeof token.iat === 'number' ? token.iat : undefined,
        issuedAtMs: typeof token.issuedAtMs === 'number' ? token.issuedAtMs : undefined,
        expSeconds: typeof token.exp === 'number' ? token.exp : undefined,
      });

      if (revocation.revoked) {
        return {
          revoked: true,
          revocationReason: revocation.reason,
        };
      }

      if (trigger === 'update' && token.id) {
        try {
          const dbUser = await db.user.findUnique({
            where: { id: token.id as string },
            include: { userRoles: true },
          });
          if (dbUser) {
            token.needsRegistration = !dbUser.phone || !dbUser.securityKeyHash;
            token.roles = dbUser.userRoles.map((r) => r.role);
          }
        } catch {
          // ignore
        }
      } else if (token.id && token.needsRegistration === undefined) {
        try {
          const dbUser = await db.user.findUnique({
            where: { id: token.id as string },
            select: { phone: true, securityKeyHash: true },
          });
          if (dbUser) {
            token.needsRegistration = !dbUser.phone || !dbUser.securityKeyHash;
          }
        } catch {
          // ignore
        }
      }
      return token;
    },

    async session({ session, token }) {
      if (!token || token.revoked || !token.id) {
        return {
          ...session,
          user: undefined as unknown as typeof session.user,
          expires: new Date(0).toISOString(),
        };
      }
      if (session.user) {
        session.user.id = token.id as string;
        (session.user as unknown as { needsRegistration?: boolean }).needsRegistration =
          Boolean(token.needsRegistration);
        (session.user as unknown as { passKeyVerified?: boolean }).passKeyVerified =
          Boolean(token.passKeyVerified);
        (session.user as unknown as { roles?: string[] }).roles =
          (token.roles as string[]) ?? ['CUSTOMER'];
      }
      return session;
    },
  },
  trustHost: true,
  secret: (() => {
    const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
    if (!secret) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error(
          'FATAL SECURITY CONFIGURATION: AUTH_SECRET or NEXTAUTH_SECRET environment variable is missing in production.'
        );
      }
      return 'proventa_dev_secret_only_for_local_testing_do_not_use_in_prod';
    }
    if (secret.length < 32 && process.env.NODE_ENV === 'production') {
      throw new Error(
        'FATAL SECURITY CONFIGURATION: AUTH_SECRET must be at least 32 characters long in production.'
      );
    }
    return secret;
  })(),
});

/**
 * PROVENTA — Stage 5A Secure Staging Admin & Customer RBAC Provisioning Script
 *
 * Security & Governance Rules:
 *  - Targets `proventa-staging` (`ep-raspy-cake-bitrl3yd`) ONLY; fails closed on Production.
 *  - Never promotes any existing customer account.
 *  - Never hard-codes passwords, pass keys, or hashes in source code.
 *  - Generates CSPRNG credentials at runtime, stores ONLY salted bcrypt (cost 12) hashes
 *    in PostgreSQL, and optionally writes runtime-only test credentials to an out-of-repo
 *    scratch file specified by `STAGE5A_CREDS_OUT` (never printed to stdout or logged).
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

function loadStagingEnv() {
  const envPath = path.join(process.cwd(), '.env.staging.local');
  if (!fs.existsSync(envPath)) return;
  for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[k] || k === 'DATABASE_URL' || k === 'DIRECT_URL') {
      process.env[k] = v;
    }
  }
}

loadStagingEnv();

const dbUrl = process.env.DATABASE_URL || '';
if (!dbUrl.includes('ep-raspy-cake-bitrl3yd') || dbUrl.includes('ep-gentle-butterfly-b3rhjylc')) {
  console.error('ABORTED: Fail-closed staging database check failed (must target ep-raspy-cake-bitrl3yd).');
  process.exit(1);
}

async function provisionUser(params: {
  db: typeof import('../src/lib/db').db;
  email: string;
  name: string;
  role: 'ADMIN' | 'CUSTOMER';
  generateRandom12Digits: () => string;
  formatAccessKey: (digits: string) => string;
}) {
  const password = `PvStg#${crypto.randomBytes(14).toString('base64url')}9!`;
  const passKeyDigits = params.generateRandom12Digits();
  const [passwordHash, securityKeyHash] = await Promise.all([
    bcrypt.hash(password, 12),
    bcrypt.hash(passKeyDigits, 12),
  ]);

  const now = new Date();
  const existing = await params.db.user.findUnique({ where: { email: params.email } });
  if (existing) {
    // Only refresh credentials for our dedicated Stage 5A service/test accounts
    if (!params.email.startsWith('stage5a-')) {
      throw new Error(`REFUSED: Cannot alter pre-existing staging user ${params.email}`);
    }
    const updated = await params.db.user.update({
      where: { id: existing.id },
      data: {
        name: params.name,
        status: 'ACTIVE',
        emailVerified: now,
        passwordHash,
        securityKeyHash,
        authKeyUpdatedAt: now,
      },
    });
    await params.db.userRoleAssignment.upsert({
      where: { userId_role: { userId: updated.id, role: params.role } },
      update: { grantedBy: 'STAGE5A_STAGING_PROVISIONING' },
      create: {
        userId: updated.id,
        role: params.role,
        grantedBy: 'STAGE5A_STAGING_PROVISIONING',
      },
    });
    return {
      userId: updated.id,
      email: updated.email,
      role: params.role,
      password,
      passKey: params.formatAccessKey(passKeyDigits),
      passKeyRaw: passKeyDigits,
      createdNew: false,
    };
  }

  const created = await params.db.user.create({
    data: {
      email: params.email,
      name: params.name,
      status: 'ACTIVE',
      emailVerified: now,
      passwordHash,
      securityKeyHash,
      authKeyUpdatedAt: now,
      userRoles: {
        create: [{ role: params.role, grantedBy: 'STAGE5A_STAGING_PROVISIONING' }],
      },
    },
  });

  return {
    userId: created.id,
    email: created.email,
    role: params.role,
    password,
    passKey: params.formatAccessKey(passKeyDigits),
    passKeyRaw: passKeyDigits,
    createdNew: true,
  };
}

async function main() {
  const { db } = await import('../src/lib/db');
  const { generateRandom12Digits, format12DigitPassKey } = await import('../src/lib/auth/access-key');

  const admin = await provisionUser({
    db,
    email: 'stage5a-admin@staging.proventa.in',
    name: 'PROVENTA Staging Administrator',
    role: 'ADMIN',
    generateRandom12Digits,
    formatAccessKey: format12DigitPassKey,
  });

  const customer = await provisionUser({
    db,
    email: 'stage5a-customer@staging.proventa.in',
    name: 'PROVENTA Staging Customer (RBAC Check)',
    role: 'CUSTOMER',
    generateRandom12Digits,
    formatAccessKey: format12DigitPassKey,
  });

  await db.valuationAuditEvent.create({
    data: {
      caseId: null,
      actorUserId: admin.userId,
      action: 'STAGE5A_ADMIN_PROVISIONED',
      metadataJson: {
        adminUserId: admin.userId,
        adminEmail: admin.email,
        customerUserId: customer.userId,
        customerEmail: customer.email,
        existingCustomerAccountsUntouched: true,
      },
    },
  });

  const outPath = process.env.STAGE5A_CREDS_OUT;
  if (outPath) {
    fs.writeFileSync(
      outPath,
      JSON.stringify(
        {
          admin: {
            userId: admin.userId,
            email: admin.email,
            role: admin.role,
            password: admin.password,
            passKey: admin.passKey,
            passKeyRaw: admin.passKeyRaw,
          },
          customer: {
            userId: customer.userId,
            email: customer.email,
            role: customer.role,
            password: customer.password,
            passKey: customer.passKey,
            passKeyRaw: customer.passKeyRaw,
          },
        },
        null,
        2
      ),
      'utf8'
    );
  }

  // Never log secrets to stdout
  console.log(
    JSON.stringify(
      {
        status: 'PROVISIONED_STAGING_ONLY',
        databaseHost: 'ep-raspy-cake-bitrl3yd',
        admin: { userId: admin.userId, email: admin.email, role: admin.role, createdNew: admin.createdNew },
        customer: { userId: customer.userId, email: customer.email, role: customer.role, createdNew: customer.createdNew },
        credsWrittenOutOfRepo: Boolean(outPath),
      },
      null,
      2
    )
  );

  await db.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

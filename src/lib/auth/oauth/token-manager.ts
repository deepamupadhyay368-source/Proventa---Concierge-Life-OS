import crypto from 'crypto';

const DEV_ONLY_FALLBACK_HEX_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const ALGORITHM = 'aes-256-gcm';
const STANDARD_GCM_IV_BYTES = 12;

function getEncryptionKey(): Buffer {
  const configured = process.env.ENCRYPTION_KEY?.trim();
  if (!configured) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'FATAL SECURITY CONFIGURATION: ENCRYPTION_KEY environment variable is missing in production.'
      );
    }
    return Buffer.from(DEV_ONLY_FALLBACK_HEX_KEY, 'hex');
  }
  if (!/^[0-9a-fA-F]{64}$/.test(configured)) {
    throw new Error(
      'FATAL SECURITY CONFIGURATION: ENCRYPTION_KEY must be a 64-character hexadecimal string (32 bytes).'
    );
  }
  return Buffer.from(configured, 'hex');
}

export class OAuthTokenManager {
  public static encrypt(plainText: string): string {
    const iv = crypto.randomBytes(STANDARD_GCM_IV_BYTES);
    const key = getEncryptionKey();
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

    let encrypted = cipher.update(plainText, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    return `${iv.toString('hex')}:${authTag}:${encrypted}`;
  }

  public static decrypt(cipherPayload: string): string {
    const parts = cipherPayload.split(':');
    if (parts.length !== 3) {
      throw new Error('Invalid cipher payload format');
    }
    const iv = Buffer.from(parts[0], 'hex');
    // Accept 12-byte standard GCM IVs and legacy 16-byte IVs for backward compatibility.
    if (iv.length !== STANDARD_GCM_IV_BYTES && iv.length !== 16) {
      throw new Error('Invalid IV length');
    }
    const authTag = Buffer.from(parts[1], 'hex');
    if (authTag.length !== 16) {
      throw new Error('Invalid authentication tag length');
    }
    const encryptedText = parts[2];
    const key = getEncryptionKey();

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }
}

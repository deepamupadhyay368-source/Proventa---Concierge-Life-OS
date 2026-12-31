import crypto from 'node:crypto';
import { logger } from '@/lib/logger';
import { AppError } from '@/lib/errors';
import { DEFAULT_URL_EXPIRATION_SECONDS, MAX_URL_EXPIRATION_SECONDS } from './validation';

/**
 * PROVENTA — Zero-AWS Private Object Storage Adapter (Cloudflare R2)
 *
 * Implements standard RFC / SigV4 presigned URLs and authenticated HTTP HEAD/DELETE
 * against Cloudflare R2 (`https://<CLOUDFLARE_ACCOUNT_ID>.r2.cloudflarestorage.com`)
 * using ONLY Node.js built-in `node:crypto` and `fetch` — zero `@aws-sdk/*` packages
 * and zero AWS endpoints.
 */

export interface StorageConfig {
  provider: 'r2';
  bucket: string;
  region: 'auto';
  endpoint?: string;
  isConfigured: boolean;
}

const DISALLOWED_HOST_PATTERN = /amazonaws\.com$/i;

function assertNonAwsEndpoint(endpoint: string): void {
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new AppError('Invalid object storage endpoint URL', 'STORAGE_CONFIG_ERROR', 500);
  }
  if (parsed.protocol !== 'https:') {
    throw new AppError('Object storage endpoint must use HTTPS', 'STORAGE_CONFIG_ERROR', 500);
  }
  if (DISALLOWED_HOST_PATTERN.test(parsed.hostname)) {
    throw new AppError(
      'AWS endpoints are strictly prohibited by PROVENTA Zero-AWS policy. Configure Cloudflare R2.',
      'PROHIBITED_AWS_ENDPOINT',
      500
    );
  }
}

export function getStorageConfig(): StorageConfig {
  const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const accessKeyId = String(process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = String(process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucket = String(process.env.R2_BUCKET || 'proventa-uploads').trim();
  const customEndpoint = String(process.env.R2_ENDPOINT || '').trim();
  const endpoint = customEndpoint || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined);

  if (endpoint) {
    assertNonAwsEndpoint(endpoint);
  }

  const isConfigured = Boolean(endpoint && accessKeyId && secretAccessKey && bucket);

  return {
    provider: 'r2',
    bucket,
    region: 'auto',
    endpoint,
    isConfigured,
  };
}

export function isStorageConfigured(): boolean {
  return getStorageConfig().isConfigured;
}

function sha256Hex(data: string | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function assertSafeObjectKey(key: string): string {
  if (!key || typeof key !== 'string' || key.includes('\0') || key.includes('\\')) {
    throw new AppError('Invalid object storage key', 'STORAGE_INVALID_KEY', 400);
  }
  const cleanKey = key.replace(/^\/+/, '');
  if (!cleanKey) {
    throw new AppError('Object storage key cannot be empty', 'STORAGE_INVALID_KEY', 400);
  }
  const parts = cleanKey.split('/');
  if (parts.some((seg) => seg === '' || seg === '.' || seg === '..')) {
    throw new AppError('Object storage key contains disallowed path traversal segment', 'STORAGE_INVALID_KEY', 400);
  }
  return cleanKey;
}

function encodeObjectPath(bucket: string, key: string): string {
  const cleanKey = assertSafeObjectKey(key);
  const segments = [bucket, ...cleanKey.split('/')].map((seg) => encodeRfc3986(seg));
  return `/${segments.join('/')}`;
}

function formatAmzDates(now: Date): { amzDate: string; dateStamp: string } {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso, // YYYYMMDDTHHMMSSZ
    dateStamp: iso.slice(0, 8), // YYYYMMDD
  };
}

function deriveSigningKey(secretAccessKey: string, dateStamp: string, region: string): Buffer {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  return hmacSha256(kService, 'aws4_request');
}

function buildPresignedR2Url(params: {
  method: 'PUT' | 'GET';
  bucket: string;
  key: string;
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  expiresInSeconds: number;
  contentType?: string;
  responseContentDisposition?: string;
  now?: Date;
}): string {
  assertNonAwsEndpoint(params.endpoint);
  const parsedEndpoint = new URL(params.endpoint);
  const host = parsedEndpoint.host;
  const canonicalUri = encodeObjectPath(params.bucket, params.key);
  const { amzDate, dateStamp } = formatAmzDates(params.now ?? new Date());
  const region = 'auto';
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

  const signedHeadersList = params.contentType ? ['content-type', 'host'] : ['host'];
  const signedHeaders = signedHeadersList.join(';');

  const queryParams: Array<[string, string]> = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${params.accessKeyId}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(params.expiresInSeconds)],
    ['X-Amz-SignedHeaders', signedHeaders],
  ];
  if (params.responseContentDisposition) {
    queryParams.push(['response-content-disposition', params.responseContentDisposition]);
  }
  queryParams.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const canonicalQuery = queryParams.map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`).join('&');
  const canonicalHeaders = params.contentType
    ? `content-type:${params.contentType}\nhost:${host}\n`
    : `host:${host}\n`;

  const canonicalRequest = [
    params.method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = deriveSigningKey(params.secretAccessKey, dateStamp, region);
  const signature = hmacSha256(signingKey, stringToSign).toString('hex');

  return `${parsedEndpoint.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

function buildSignedR2Headers(params: {
  method: 'HEAD' | 'DELETE';
  bucket: string;
  key: string;
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  now?: Date;
}): { url: string; headers: Record<string, string> } {
  assertNonAwsEndpoint(params.endpoint);
  const parsedEndpoint = new URL(params.endpoint);
  const host = parsedEndpoint.host;
  const canonicalUri = encodeObjectPath(params.bucket, params.key);
  const { amzDate, dateStamp } = formatAmzDates(params.now ?? new Date());
  const region = 'auto';
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const payloadHash = sha256Hex('');

  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    params.method,
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = deriveSigningKey(params.secretAccessKey, dateStamp, region);
  const signature = hmacSha256(signingKey, stringToSign).toString('hex');

  return {
    url: `${parsedEndpoint.origin}${canonicalUri}`,
    headers: {
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  };
}

/**
 * Generates a presigned PUT URL for private client-direct uploads to Cloudflare R2.
 */
export async function generatePresignedUploadUrl(params: {
  key: string;
  contentType: string;
  sizeBytes?: number;
  expiresInSeconds?: number;
}): Promise<{ uploadUrl: string; key: string; expiresInSeconds: number }> {
  const config = getStorageConfig();
  if (!config.isConfigured || !config.endpoint) {
    throw new AppError(
      'Object storage is not configured on this server (Cloudflare R2 credentials required).',
      'STORAGE_NOT_CONFIGURED',
      503
    );
  }

  const expiresIn = Math.min(
    Math.max(params.expiresInSeconds || DEFAULT_URL_EXPIRATION_SECONDS, 60),
    MAX_URL_EXPIRATION_SECONDS
  );

  try {
    const uploadUrl = buildPresignedR2Url({
      method: 'PUT',
      bucket: config.bucket,
      key: params.key,
      endpoint: config.endpoint,
      accessKeyId: String(process.env.R2_ACCESS_KEY_ID || '').trim(),
      secretAccessKey: String(process.env.R2_SECRET_ACCESS_KEY || '').trim(),
      expiresInSeconds: expiresIn,
      contentType: params.contentType,
    });

    return {
      uploadUrl,
      key: params.key,
      expiresInSeconds: expiresIn,
    };
  } catch (err: unknown) {
    if (err instanceof AppError) throw err;
    logger.error({ err: err instanceof Error ? err.message : String(err) }, '[Storage] Failed to generate presigned R2 upload URL');
    throw new AppError('Failed to generate secure upload URL', 'STORAGE_PRESIGN_ERROR', 500);
  }
}

/**
 * Generates a presigned GET URL for authenticated private downloads from Cloudflare R2.
 */
export async function generatePresignedDownloadUrl(params: {
  key: string;
  filename?: string;
  expiresInSeconds?: number;
}): Promise<{ downloadUrl: string; key: string; expiresInSeconds: number }> {
  const config = getStorageConfig();
  if (!config.isConfigured || !config.endpoint) {
    throw new AppError(
      'Private Cloudflare R2 object storage is not configured on this server.',
      'STORAGE_NOT_CONFIGURED',
      503
    );
  }

  const expiresIn = Math.min(
    Math.max(params.expiresInSeconds || DEFAULT_URL_EXPIRATION_SECONDS, 60),
    MAX_URL_EXPIRATION_SECONDS
  );

  try {
    const downloadUrl = buildPresignedR2Url({
      method: 'GET',
      bucket: config.bucket,
      key: params.key,
      endpoint: config.endpoint,
      accessKeyId: String(process.env.R2_ACCESS_KEY_ID || '').trim(),
      secretAccessKey: String(process.env.R2_SECRET_ACCESS_KEY || '').trim(),
      expiresInSeconds: expiresIn,
      responseContentDisposition: params.filename
        ? `attachment; filename="${encodeURIComponent(params.filename)}"`
        : undefined,
    });

    return {
      downloadUrl,
      key: params.key,
      expiresInSeconds: expiresIn,
    };
  } catch (err: unknown) {
    if (err instanceof AppError) throw err;
    logger.error({ err: err instanceof Error ? err.message : String(err) }, '[Storage] Failed to generate presigned R2 download URL');
    throw new AppError('Failed to generate secure download URL', 'STORAGE_DOWNLOAD_ERROR', 500);
  }
}

/**
 * Checks whether an object exists in the private Cloudflare R2 bucket.
 */
export async function checkObjectExists(key: string): Promise<boolean> {
  const config = getStorageConfig();
  if (!config.isConfigured || !config.endpoint) {
    return false;
  }

  try {
    const { url, headers } = buildSignedR2Headers({
      method: 'HEAD',
      bucket: config.bucket,
      key,
      endpoint: config.endpoint,
      accessKeyId: String(process.env.R2_ACCESS_KEY_ID || '').trim(),
      secretAccessKey: String(process.env.R2_SECRET_ACCESS_KEY || '').trim(),
    });
    const res = await fetch(url, { method: 'HEAD', headers });
    return res.ok;
  } catch (err: unknown) {
    logger.warn({ err: err instanceof Error ? err.message : String(err) }, '[Storage] Error checking object existence');
    return false;
  }
}

/**
 * Deletes an object from the private Cloudflare R2 bucket.
 */
export async function deleteStorageObject(key: string): Promise<boolean> {
  const config = getStorageConfig();
  if (!config.isConfigured || !config.endpoint) {
    throw new AppError('Private Cloudflare R2 object storage is not configured on this server', 'STORAGE_NOT_CONFIGURED', 503);
  }

  try {
    const { url, headers } = buildSignedR2Headers({
      method: 'DELETE',
      bucket: config.bucket,
      key,
      endpoint: config.endpoint,
      accessKeyId: String(process.env.R2_ACCESS_KEY_ID || '').trim(),
      secretAccessKey: String(process.env.R2_SECRET_ACCESS_KEY || '').trim(),
    });
    const res = await fetch(url, { method: 'DELETE', headers });
    if (!res.ok && res.status !== 204 && res.status !== 404) {
      throw new AppError(`Storage delete failed with HTTP ${res.status}`, 'STORAGE_DELETE_ERROR', 500);
    }
    return true;
  } catch (err: unknown) {
    if (err instanceof AppError) throw err;
    logger.error({ err: err instanceof Error ? err.message : String(err) }, '[Storage] Failed to delete object');
    throw new AppError('Failed to delete storage object', 'STORAGE_DELETE_ERROR', 500);
  }
}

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
  method: 'HEAD' | 'DELETE' | 'PUT';
  bucket: string;
  key: string;
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  payloadHash?: string;
  contentType?: string;
  metadata?: Record<string, string>;
  now?: Date;
}): { url: string; headers: Record<string, string> } {
  assertNonAwsEndpoint(params.endpoint);
  const parsedEndpoint = new URL(params.endpoint);
  const host = parsedEndpoint.host;
  const canonicalUri = encodeObjectPath(params.bucket, params.key);
  const { amzDate, dateStamp } = formatAmzDates(params.now ?? new Date());
  const region = 'auto';
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const payloadHash = params.payloadHash ?? sha256Hex('');

  const headerPairs: Array<[string, string]> = [
    ['host', host],
    ['x-amz-content-sha256', payloadHash],
    ['x-amz-date', amzDate],
  ];
  const outgoingHeaders: Record<string, string> = {
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (params.contentType) {
    headerPairs.push(['content-type', params.contentType]);
    outgoingHeaders['Content-Type'] = params.contentType;
  }
  if (params.metadata) {
    for (const [k, v] of Object.entries(params.metadata)) {
      const lowerKey = `x-amz-meta-${k.toLowerCase().replace(/[^a-z0-9-]/g, '-')}`;
      const cleanVal = String(v).replace(/[\r\n]+/g, ' ').trim();
      headerPairs.push([lowerKey, cleanVal]);
      outgoingHeaders[lowerKey] = cleanVal;
    }
  }
  headerPairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const canonicalHeaders = headerPairs.map(([k, v]) => `${k}:${v}\n`).join('');
  const signedHeaders = headerPairs.map(([k]) => k).join(';');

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

  outgoingHeaders.Authorization = `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    url: `${parsedEndpoint.origin}${canonicalUri}`,
    headers: outgoingHeaders,
  };
}

export interface BackupStorageConfig extends StorageConfig {
  accessKeyId?: string;
  secretAccessKey?: string;
  missingVars: string[];
}

/**
 * Validated configuration for PostgreSQL backup archives stored in Cloudflare R2.
 * Requires explicit `R2_BACKUP_BUCKET` (NO hardcoded fallback bucket) and rejects AWS endpoints.
 */
export function getBackupStorageConfig(
  env: Record<string, string | undefined> = process.env
): BackupStorageConfig {
  const accountId = String(env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const accessKeyId = String(env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = String(env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucket = String(env.R2_BACKUP_BUCKET || '').trim();
  const customEndpoint = String(env.R2_ENDPOINT || '').trim();
  const endpoint = customEndpoint || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined);

  if (endpoint) {
    assertNonAwsEndpoint(endpoint);
  }

  const missingVars: string[] = [];
  if (!bucket) missingVars.push('R2_BACKUP_BUCKET');
  if (!endpoint) missingVars.push('R2_ENDPOINT (or CLOUDFLARE_ACCOUNT_ID)');
  if (!accessKeyId) missingVars.push('R2_ACCESS_KEY_ID');
  if (!secretAccessKey) missingVars.push('R2_SECRET_ACCESS_KEY');

  return {
    provider: 'r2',
    bucket,
    region: 'auto',
    endpoint,
    accessKeyId: accessKeyId || undefined,
    secretAccessKey: secretAccessKey || undefined,
    missingVars,
    isConfigured: missingVars.length === 0,
  };
}

export async function putStorageObject(params: {
  key: string;
  body: Buffer;
  contentType: string;
  metadata?: Record<string, string>;
  config?: BackupStorageConfig;
  fetchImpl?: typeof fetch;
}): Promise<{ etag: string | null; sha256: string; status: number }> {
  const cfg = params.config ?? {
    ...getStorageConfig(),
    accessKeyId: String(process.env.R2_ACCESS_KEY_ID || '').trim() || undefined,
    secretAccessKey: String(process.env.R2_SECRET_ACCESS_KEY || '').trim() || undefined,
    missingVars: [],
  };
  if (!cfg.isConfigured || !cfg.endpoint || !cfg.accessKeyId || !cfg.secretAccessKey || !cfg.bucket) {
    throw new AppError(
      'Private Cloudflare R2 object storage is not configured for upload.',
      'STORAGE_NOT_CONFIGURED',
      503
    );
  }
  const sha256 = sha256Hex(params.body);
  const { url, headers } = buildSignedR2Headers({
    method: 'PUT',
    bucket: cfg.bucket,
    key: params.key,
    endpoint: cfg.endpoint,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    payloadHash: sha256,
    contentType: params.contentType,
    metadata: params.metadata,
  });
  const fetcher = params.fetchImpl ?? fetch;
  const res = await fetcher(url, {
    method: 'PUT',
    headers: {
      ...headers,
      'Content-Length': String(params.body.byteLength),
    },
    body: new Uint8Array(params.body),
  });
  if (!res.ok) {
    throw new AppError(`Storage upload failed with HTTP ${res.status}`, 'STORAGE_UPLOAD_ERROR', 502);
  }
  return {
    etag: res.headers?.get?.('etag') ?? null,
    sha256,
    status: res.status,
  };
}

export async function headStorageObject(params: {
  key: string;
  config?: BackupStorageConfig;
  fetchImpl?: typeof fetch;
}): Promise<{ exists: boolean; contentLength: number | null; etag: string | null; metadata: Record<string, string> }> {
  const cfg = params.config ?? {
    ...getStorageConfig(),
    accessKeyId: String(process.env.R2_ACCESS_KEY_ID || '').trim() || undefined,
    secretAccessKey: String(process.env.R2_SECRET_ACCESS_KEY || '').trim() || undefined,
    missingVars: [],
  };
  if (!cfg.isConfigured || !cfg.endpoint || !cfg.accessKeyId || !cfg.secretAccessKey || !cfg.bucket) {
    return { exists: false, contentLength: null, etag: null, metadata: {} };
  }
  const { url, headers } = buildSignedR2Headers({
    method: 'HEAD',
    bucket: cfg.bucket,
    key: params.key,
    endpoint: cfg.endpoint,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
  });
  const fetcher = params.fetchImpl ?? fetch;
  const res = await fetcher(url, { method: 'HEAD', headers });
  if (res.status === 404) {
    return { exists: false, contentLength: null, etag: null, metadata: {} };
  }
  if (!res.ok) {
    throw new AppError(`Storage HEAD failed with HTTP ${res.status}`, 'STORAGE_HEAD_ERROR', 502);
  }
  const metadata: Record<string, string> = {};
  if (res.headers && typeof res.headers.forEach === 'function') {
    res.headers.forEach((value, key) => {
      if (key.toLowerCase().startsWith('x-amz-meta-')) {
        metadata[key.toLowerCase().slice('x-amz-meta-'.length)] = value;
      }
    });
  }
  const lenHeader = res.headers?.get?.('content-length');
  const contentLength = lenHeader && /^\d+$/.test(lenHeader) ? Number(lenHeader) : null;
  return {
    exists: true,
    contentLength,
    etag: res.headers?.get?.('etag') ?? null,
    metadata,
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

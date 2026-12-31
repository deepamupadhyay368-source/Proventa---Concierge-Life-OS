import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { AppError, AuthorizationError, ValidationError } from '@/lib/errors';
import { MAX_FILE_SIZE_BYTES, assertKeyAccess, validateUploadMetadata } from './validation';

/**
 * PROVENTA — Local Development & Test Object Storage Adapter (Zero-AWS)
 *
 * Strictly restricted to non-production environments when Cloudflare R2
 * credentials are absent. NEVER bypasses external AV gates on HTTP upload
 * routes (`storage/upload-url`, `property-os/documents`, `valuation/.../documents`,
 * `risk/.../documents` remain fail-closed HTTP 503).
 */

export interface LocalObjectMetadata {
  key: string;
  sizeBytes: number;
  sha256: string;
  contentType: string;
  storedAtIso: string;
}

export class LocalDevStorageAdapter {
  private readonly rootDir: string;

  constructor(rootDir: string) {
    if (process.env.NODE_ENV === 'production') {
      throw new AppError(
        'LocalDevStorageAdapter is strictly disabled in production. Configure Cloudflare R2.',
        'LOCAL_STORAGE_FORBIDDEN_IN_PROD',
        503
      );
    }
    if (!rootDir || typeof rootDir !== 'string') {
      throw new ValidationError('A valid local storage root directory is required.');
    }
    this.rootDir = path.resolve(rootDir);
  }

  private resolveSafePath(key: string, ownerCustomerId?: string): string {
    assertKeyAccess(key, ownerCustomerId);
    const normalized = key.replace(/^\/+/, '');
    if (normalized.includes('\0') || normalized.includes('\\') || normalized.includes('..')) {
      throw new AuthorizationError('Invalid storage key path.');
    }
    const resolved = path.resolve(this.rootDir, normalized);
    const prefix = this.rootDir.endsWith(path.sep) ? this.rootDir : `${this.rootDir}${path.sep}`;
    if (!resolved.startsWith(prefix)) {
      throw new AuthorizationError('Storage key escapes configured storage root.');
    }
    return resolved;
  }

  putObject(params: {
    key: string;
    ownerCustomerId: string;
    filename: string;
    contentType: string;
    data: Buffer;
  }): LocalObjectMetadata {
    validateUploadMetadata({
      filename: params.filename,
      mimeType: params.contentType,
      sizeBytes: params.data.length,
    });
    if (params.data.length > MAX_FILE_SIZE_BYTES) {
      throw new ValidationError('File exceeds maximum allowed size.');
    }
    const targetPath = this.resolveSafePath(params.key, params.ownerCustomerId);
    fs.mkdirSync(path.dirname(targetPath), { recursive: true, mode: 0o700 });
    fs.writeFileSync(targetPath, params.data, { mode: 0o600 });

    const meta: LocalObjectMetadata = {
      key: params.key,
      sizeBytes: params.data.length,
      sha256: crypto.createHash('sha256').update(params.data).digest('hex'),
      contentType: params.contentType,
      storedAtIso: new Date().toISOString(),
    };
    fs.writeFileSync(`${targetPath}.meta.json`, JSON.stringify(meta), { encoding: 'utf8', mode: 0o600 });
    return meta;
  }

  headObject(key: string, ownerCustomerId?: string): LocalObjectMetadata | null {
    const targetPath = this.resolveSafePath(key, ownerCustomerId);
    const metaPath = `${targetPath}.meta.json`;
    if (!fs.existsSync(targetPath) || !fs.existsSync(metaPath)) return null;
    return JSON.parse(fs.readFileSync(metaPath, 'utf8')) as LocalObjectMetadata;
  }

  getObject(key: string, ownerCustomerId?: string): { data: Buffer; metadata: LocalObjectMetadata } {
    const targetPath = this.resolveSafePath(key, ownerCustomerId);
    const metadata = this.headObject(key, ownerCustomerId);
    if (!metadata) {
      throw new AppError('Storage object not found.', 'STORAGE_OBJECT_NOT_FOUND', 404);
    }
    const data = fs.readFileSync(targetPath);
    const computedSha = crypto.createHash('sha256').update(data).digest('hex');
    if (computedSha !== metadata.sha256) {
      throw new AppError('Stored object integrity checksum mismatch.', 'STORAGE_CORRUPTION', 500);
    }
    return { data, metadata };
  }

  deleteObject(key: string, ownerCustomerId?: string): boolean {
    const targetPath = this.resolveSafePath(key, ownerCustomerId);
    const metaPath = `${targetPath}.meta.json`;
    let deleted = false;
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
      deleted = true;
    }
    if (fs.existsSync(metaPath)) {
      fs.unlinkSync(metaPath);
    }
    return deleted;
  }
}

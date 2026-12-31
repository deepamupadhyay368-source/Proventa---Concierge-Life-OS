import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { raiseOperationalAlert } from './alerting';
import { sanitizeOperationalText } from './sanitize';
import {
  getBackupStorageConfig,
  headStorageObject,
  putStorageObject,
  type BackupStorageConfig,
} from '@/lib/storage/r2';

/**
 * PROVENTA — Backup Archive Upload Abstraction for Cloudflare R2 (Zero-AWS)
 *
 * Guarantees:
 * - Reuses existing Zero-AWS SigV4 R2 adapter (`src/lib/storage/r2.ts`).
 * - Requires explicit `R2_BACKUP_BUCKET` (no hardcoded bucket names or creds).
 * - Never marks a backup `UPLOADED` unless checksum validation, PUT upload, and
 *   post-upload HEAD metadata verification all succeed.
 * - Detects duplicate uploads idempotently (identical SHA-256 -> `ALREADY_STORED`)
 *   and refuses silent overwrite on conflicting checksum.
 * - Surfaces upload failures/interruptions honestly in `BackupRun.metadata.remoteStorage`
 *   and raises `BACKUP_FAILURE` operational alerts.
 */

export type RemoteBackupUploadStatus =
  | 'NOT_CONFIGURED'
  | 'UPLOADED'
  | 'ALREADY_STORED'
  | 'CHECKSUM_MISMATCH'
  | 'FAILED'
  | 'INTERRUPTED';

export interface RemoteBackupUploadResult {
  status: RemoteBackupUploadStatus;
  remotelyStored: boolean;
  bucket: string | null;
  objectKey: string | null;
  sizeBytes: number | null;
  sha256: string | null;
  etag: string | null;
  missingVars?: string[];
  error?: string;
  recordedAtIso: string;
}

export function buildBackupObjectKey(runKey: string, archiveName: string): string {
  const cleanRun = String(runKey || '').trim().replace(/[^a-zA-Z0-9._-]/g, '-');
  const cleanName = path.basename(String(archiveName || '').trim());
  if (!cleanRun || !cleanName || cleanName === '.' || cleanName === '..' || cleanName.includes('\\')) {
    throw new Error('Invalid backup runKey or archiveName for R2 object key.');
  }
  return `backups/${cleanRun}/${cleanName}`;
}

export function readSha256Sidecar(sidecarPath: string): string | null {
  if (!fs.existsSync(sidecarPath)) return null;
  const firstToken = fs.readFileSync(sidecarPath, 'utf8').trim().split(/\s+/)[0] || '';
  return /^[a-f0-9]{64}$/i.test(firstToken) ? firstToken.toLowerCase() : null;
}

function isInterruptionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = 'name' in err ? String((err as { name?: unknown }).name) : '';
  const msg = 'message' in err ? String((err as { message?: unknown }).message) : '';
  return (
    name === 'AbortError' ||
    /abort|timeout|timed out|econnreset|socket hang up|terminated|interrupted/i.test(msg)
  );
}

async function persistRemoteStorageState(
  runId: string,
  result: RemoteBackupUploadResult,
  raiseAlertOnFailure: boolean
): Promise<void> {
  const existing = await db.backupRun.findUnique({
    where: { id: runId },
    select: { id: true, runKey: true, metadata: true },
  });
  if (!existing) return;

  const currentMeta =
    existing.metadata && typeof existing.metadata === 'object' && !Array.isArray(existing.metadata)
      ? (existing.metadata as Record<string, unknown>)
      : {};

  await db.backupRun.update({
    where: { id: runId },
    data: {
      metadata: {
        ...currentMeta,
        remoteStorage: result,
      } as unknown as Prisma.InputJsonValue,
    },
  });

  if (
    raiseAlertOnFailure &&
    (result.status === 'FAILED' ||
      result.status === 'INTERRUPTED' ||
      result.status === 'CHECKSUM_MISMATCH')
  ) {
    await raiseOperationalAlert({
      fingerprint: `backup-r2-upload:${existing.runKey}`,
      category: 'BACKUP_FAILURE',
      severity: 'CRITICAL',
      title: `Backup R2 upload ${result.status.toLowerCase()}`,
      summary: `Backup ${existing.runKey} failed offsite R2 storage (${result.status}): ${result.error ?? 'unknown error'}.`,
      source: 'backup-r2-uploader',
    }).catch(() => undefined);
  }
}

export async function uploadBackupArchiveToR2(params: {
  runId?: string;
  runKey: string;
  archivePath: string;
  expectedSha256?: string;
  sidecarPath?: string;
  encrypted?: boolean;
  env?: Record<string, string | undefined>;
  storageConfig?: BackupStorageConfig;
  fetchImpl?: typeof fetch;
  recordInDb?: boolean;
}): Promise<RemoteBackupUploadResult> {
  const nowIso = new Date().toISOString();
  const shouldRecord = params.recordInDb !== false && Boolean(params.runId);
  const cfg = params.storageConfig ?? getBackupStorageConfig(params.env ?? process.env);

  if (!cfg.isConfigured) {
    const res: RemoteBackupUploadResult = {
      status: 'NOT_CONFIGURED',
      remotelyStored: false,
      bucket: cfg.bucket || null,
      objectKey: null,
      sizeBytes: null,
      sha256: null,
      etag: null,
      missingVars: cfg.missingVars,
      error: `Cloudflare R2 backup storage is not configured. Missing: ${cfg.missingVars.join(', ')}.`,
      recordedAtIso: nowIso,
    };
    if (shouldRecord && params.runId) {
      await persistRemoteStorageState(params.runId, res, false);
    }
    return res;
  }

  if (!fs.existsSync(params.archivePath)) {
    const res: RemoteBackupUploadResult = {
      status: 'FAILED',
      remotelyStored: false,
      bucket: cfg.bucket,
      objectKey: null,
      sizeBytes: null,
      sha256: null,
      etag: null,
      error: `Local backup archive not found: ${path.basename(params.archivePath)}`,
      recordedAtIso: nowIso,
    };
    if (shouldRecord && params.runId) {
      await persistRemoteStorageState(params.runId, res, true);
    }
    return res;
  }

  const archiveName = path.basename(params.archivePath);
  const objectKey = buildBackupObjectKey(params.runKey, archiveName);
  const buffer = fs.readFileSync(params.archivePath);
  const computedSha256 = crypto.createHash('sha256').update(buffer).digest('hex').toLowerCase();

  const expectedRaw = params.expectedSha256?.trim().toLowerCase() ?? null;
  let sidecarSha: string | null = null;
  if (params.sidecarPath) {
    sidecarSha = readSha256Sidecar(params.sidecarPath);
    if (!sidecarSha) {
      const res: RemoteBackupUploadResult = {
        status: 'CHECKSUM_MISMATCH',
        remotelyStored: false,
        bucket: cfg.bucket,
        objectKey,
        sizeBytes: buffer.byteLength,
        sha256: computedSha256,
        etag: null,
        error: `Provided SHA-256 sidecar file is missing or malformed: ${path.basename(params.sidecarPath)}. Upload aborted.`,
        recordedAtIso: nowIso,
      };
      if (shouldRecord && params.runId) {
        await persistRemoteStorageState(params.runId, res, true);
      }
      return res;
    }
  }
  const authoritativeExpected = expectedRaw ?? sidecarSha;

  if (authoritativeExpected && authoritativeExpected !== computedSha256) {
    const res: RemoteBackupUploadResult = {
      status: 'CHECKSUM_MISMATCH',
      remotelyStored: false,
      bucket: cfg.bucket,
      objectKey,
      sizeBytes: buffer.byteLength,
      sha256: computedSha256,
      etag: null,
      error: `Local archive SHA-256 mismatch (expected ${authoritativeExpected.slice(0, 12)}..., computed ${computedSha256.slice(0, 12)}...). Upload aborted.`,
      recordedAtIso: nowIso,
    };
    if (shouldRecord && params.runId) {
      await persistRemoteStorageState(params.runId, res, true);
    }
    return res;
  }

  try {
    // 1. Idempotency & conflict check via HEAD before PUT
    const existingRemote = await headStorageObject({
      key: objectKey,
      config: cfg,
      fetchImpl: params.fetchImpl,
    });
    if (existingRemote.exists) {
      const remoteSha = (existingRemote.metadata['sha256'] || '').toLowerCase();
      if (remoteSha && remoteSha === computedSha256) {
        const res: RemoteBackupUploadResult = {
          status: 'ALREADY_STORED',
          remotelyStored: true,
          bucket: cfg.bucket,
          objectKey,
          sizeBytes: existingRemote.contentLength ?? buffer.byteLength,
          sha256: computedSha256,
          etag: existingRemote.etag,
          recordedAtIso: nowIso,
        };
        if (shouldRecord && params.runId) {
          await persistRemoteStorageState(params.runId, res, false);
        }
        return res;
      }
      const res: RemoteBackupUploadResult = {
        status: 'CHECKSUM_MISMATCH',
        remotelyStored: false,
        bucket: cfg.bucket,
        objectKey,
        sizeBytes: buffer.byteLength,
        sha256: computedSha256,
        etag: existingRemote.etag,
        error: 'Remote object already exists with missing or different SHA-256 metadata. Refusing overwrite.',
        recordedAtIso: nowIso,
      };
      if (shouldRecord && params.runId) {
        await persistRemoteStorageState(params.runId, res, true);
      }
      return res;
    }

    // 2. Upload archive with integrity & lineage metadata
    const putRes = await putStorageObject({
      key: objectKey,
      body: buffer,
      contentType: archiveName.endsWith('.age') ? 'application/octet-stream' : 'application/x-postgresql-dump',
      metadata: {
        sha256: computedSha256,
        'run-key': params.runKey,
        encrypted: String(params.encrypted ?? archiveName.endsWith('.age')),
      },
      config: cfg,
      fetchImpl: params.fetchImpl,
    });

    // 3. Post-upload HEAD verification — NEVER mark UPLOADED unless remote state confirms integrity
    const confirmHead = await headStorageObject({
      key: objectKey,
      config: cfg,
      fetchImpl: params.fetchImpl,
    });
    const confirmSha = (confirmHead.metadata['sha256'] || '').toLowerCase();
    if (
      !confirmHead.exists ||
      (confirmHead.contentLength !== null && confirmHead.contentLength !== buffer.byteLength) ||
      !confirmSha ||
      confirmSha !== computedSha256
    ) {
      const res: RemoteBackupUploadResult = {
        status: 'CHECKSUM_MISMATCH',
        remotelyStored: false,
        bucket: cfg.bucket,
        objectKey,
        sizeBytes: buffer.byteLength,
        sha256: computedSha256,
        etag: putRes.etag,
        error: 'Post-upload HEAD verification failed (missing object, size mismatch, or SHA-256 mismatch).',
        recordedAtIso: nowIso,
      };
      if (shouldRecord && params.runId) {
        await persistRemoteStorageState(params.runId, res, true);
      }
      return res;
    }

    const res: RemoteBackupUploadResult = {
      status: 'UPLOADED',
      remotelyStored: true,
      bucket: cfg.bucket,
      objectKey,
      sizeBytes: buffer.byteLength,
      sha256: computedSha256,
      etag: confirmHead.etag ?? putRes.etag,
      recordedAtIso: nowIso,
    };
    if (shouldRecord && params.runId) {
      await persistRemoteStorageState(params.runId, res, false);
    }
    return res;
  } catch (err: unknown) {
    const status: RemoteBackupUploadStatus = isInterruptionError(err) ? 'INTERRUPTED' : 'FAILED';
    const res: RemoteBackupUploadResult = {
      status,
      remotelyStored: false,
      bucket: cfg.bucket,
      objectKey,
      sizeBytes: buffer.byteLength,
      sha256: computedSha256,
      etag: null,
      error: sanitizeOperationalText(err, 400),
      recordedAtIso: nowIso,
    };
    if (shouldRecord && params.runId) {
      await persistRemoteStorageState(params.runId, res, true);
    }
    return res;
  }
}

export interface RestoreMetadataConsistencyResult {
  consistent: boolean;
  mismatches: string[];
}

/**
 * Verifies recorded BackupRun metadata against remote R2 object metadata prior to restore.
 */
export function verifyRestoreMetadataConsistency(params: {
  expected: {
    bucket: string;
    objectKey: string;
    sizeBytes: number;
    sha256: string;
    encrypted: boolean;
  };
  actual: {
    bucket: string;
    objectKey: string;
    sizeBytes: number | null;
    metadata: Record<string, string>;
  };
}): RestoreMetadataConsistencyResult {
  const mismatches: string[] = [];
  if (params.expected.bucket !== params.actual.bucket) {
    mismatches.push(`bucket mismatch (${params.expected.bucket} != ${params.actual.bucket})`);
  }
  if (params.expected.objectKey !== params.actual.objectKey) {
    mismatches.push(`objectKey mismatch (${params.expected.objectKey} != ${params.actual.objectKey})`);
  }
  if (params.actual.sizeBytes !== null && params.actual.sizeBytes !== params.expected.sizeBytes) {
    mismatches.push(`sizeBytes mismatch (${params.expected.sizeBytes} != ${params.actual.sizeBytes})`);
  }
  const actualSha = (params.actual.metadata['sha256'] || '').toLowerCase();
  if (!actualSha || actualSha !== params.expected.sha256.toLowerCase()) {
    mismatches.push('sha256 metadata missing or mismatched');
  }
  const actualEncrypted = params.actual.metadata['encrypted'];
  if (actualEncrypted !== undefined && actualEncrypted !== String(params.expected.encrypted)) {
    mismatches.push(`encrypted flag mismatch (${params.expected.encrypted} != ${actualEncrypted})`);
  }
  return { consistent: mismatches.length === 0, mismatches };
}

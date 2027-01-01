import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import {
  buildBackupObjectKey,
  uploadBackupArchiveToR2,
  verifyRestoreMetadataConsistency,
} from '@/lib/ops/backup-r2';
import { getBackupStorageConfig } from '@/lib/storage/r2';
import { getEmailConfigurationReadiness } from '@/lib/email/sender';
import { getPaymentConfigurationReadiness } from '@/lib/payments/razorpay';

const TEST_ENV = {
  CLOUDFLARE_ACCOUNT_ID: '0123456789abcdef',
  R2_ACCESS_KEY_ID: 'r2_test_access_key_id',
  R2_SECRET_ACCESS_KEY: 'r2_test_secret_access_key_32chars',
  R2_BACKUP_BUCKET: 'proventa-backups-test',
};

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proventa-m51-r2-'));
const samplePayload = Buffer.from('PGDMP-SYNTHETIC-ARCHIVE-CONTENT-FOR-UNIT-TEST');
const sampleSha256 = crypto.createHash('sha256').update(samplePayload).digest('hex');
const archivePath = path.join(tmpDir, 'proventa_test.dump.age');
fs.writeFileSync(archivePath, samplePayload);

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function makeHeaders(map: Record<string, string>) {
  return {
    get: (k: string) => map[k.toLowerCase()] ?? null,
    forEach: (cb: (value: string, key: string) => void) => {
      for (const [k, v] of Object.entries(map)) cb(v, k);
    },
  };
}

describe('Master 5.1 — Backup Archive R2 Integration & Configuration Readiness', () => {
  it('fails closed with NOT_CONFIGURED when R2_BACKUP_BUCKET or credentials are missing (zero hardcoded fallback)', async () => {
    const cfg = getBackupStorageConfig({
      CLOUDFLARE_ACCOUNT_ID: TEST_ENV.CLOUDFLARE_ACCOUNT_ID,
      R2_ACCESS_KEY_ID: TEST_ENV.R2_ACCESS_KEY_ID,
      R2_SECRET_ACCESS_KEY: TEST_ENV.R2_SECRET_ACCESS_KEY,
    });
    expect(cfg.isConfigured).toBe(false);
    expect(cfg.missingVars).toContain('R2_BACKUP_BUCKET');

    const res = await uploadBackupArchiveToR2({
      runKey: 'run-missing-cfg',
      archivePath,
      env: {},
      recordInDb: false,
    });
    expect(res.status).toBe('NOT_CONFIGURED');
    expect(res.remotelyStored).toBe(false);
    expect(res.missingVars?.length).toBeGreaterThan(0);

    expect(() =>
      getBackupStorageConfig({
        ...TEST_ENV,
        R2_ENDPOINT: 'https://s3.us-east-1.amazonaws.com',
      })
    ).toThrow(/AWS endpoints are strictly prohibited/i);
  });

  it('uploads archive successfully via mocked Zero-AWS R2 adapter and confirms via post-upload HEAD', async () => {
    let headCount = 0;
    const mockFetch = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'HEAD') {
        headCount += 1;
        if (headCount === 1) return { ok: false, status: 404, headers: makeHeaders({}) };
        return {
          ok: true,
          status: 200,
          headers: makeHeaders({
            etag: '"abc123etag"',
            'content-length': String(samplePayload.byteLength),
            'x-amz-meta-sha256': sampleSha256,
            'x-amz-meta-encrypted': 'true',
          }),
        };
      }
      if (init?.method === 'PUT') {
        return { ok: true, status: 200, headers: makeHeaders({ etag: '"abc123etag"' }) };
      }
      throw new Error(`Unexpected method: ${init?.method}`);
    });

    const res = await uploadBackupArchiveToR2({
      runKey: 'nightly-20261231',
      archivePath,
      expectedSha256: sampleSha256,
      env: TEST_ENV,
      fetchImpl: mockFetch as unknown as typeof fetch,
      recordInDb: false,
    });

    expect(res.status).toBe('UPLOADED');
    expect(res.remotelyStored).toBe(true);
    expect(res.bucket).toBe('proventa-backups-test');
    expect(res.objectKey).toBe('backups/nightly-20261231/proventa_test.dump.age');
    expect(res.sha256).toBe(sampleSha256);
    expect(res.etag).toBe('"abc123etag"');
    expect(mockFetch).toHaveBeenCalledTimes(3); // pre-HEAD, PUT, confirm-HEAD
  });

  it('records FAILED honestly on HTTP upload failure (never marks remotelyStored=true)', async () => {
    const mockFetch = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'HEAD') return { ok: false, status: 404, headers: makeHeaders({}) };
      return { ok: false, status: 500, headers: makeHeaders({}) };
    });

    const res = await uploadBackupArchiveToR2({
      runKey: 'run-http-fail',
      archivePath,
      env: TEST_ENV,
      fetchImpl: mockFetch as unknown as typeof fetch,
      recordInDb: false,
    });

    expect(res.status).toBe('FAILED');
    expect(res.remotelyStored).toBe(false);
    expect(res.error).toContain('HTTP 500');
  });

  it('records INTERRUPTED when upload aborts or socket resets', async () => {
    const abortErr = Object.assign(new Error('upload aborted due to timeout'), { name: 'AbortError' });
    const mockFetch = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'HEAD') return { ok: false, status: 404, headers: makeHeaders({}) };
      throw abortErr;
    });

    const res = await uploadBackupArchiveToR2({
      runKey: 'run-interrupted',
      archivePath,
      env: TEST_ENV,
      fetchImpl: mockFetch as unknown as typeof fetch,
      recordInDb: false,
    });

    expect(res.status).toBe('INTERRUPTED');
    expect(res.remotelyStored).toBe(false);
  });

  it('rejects checksum mismatch against expected SHA-256 or sidecar before sending PUT', async () => {
    const sidecarPath = path.join(tmpDir, 'bad.sha256');
    fs.writeFileSync(sidecarPath, `${'0'.repeat(64)}  proventa_test.dump.age\n`);
    const mockFetch = vi.fn();

    const res = await uploadBackupArchiveToR2({
      runKey: 'run-bad-sha',
      archivePath,
      sidecarPath,
      env: TEST_ENV,
      fetchImpl: mockFetch as unknown as typeof fetch,
      recordInDb: false,
    });

    expect(res.status).toBe('CHECKSUM_MISMATCH');
    expect(res.remotelyStored).toBe(false);
    expect(mockFetch).not.toHaveBeenCalled();

    // Missing or malformed explicit sidecar must fail closed before PUT
    const malformedSidecar = path.join(tmpDir, 'malformed.sha256');
    fs.writeFileSync(malformedSidecar, 'not-a-valid-hash\n');
    const badSidecarRes = await uploadBackupArchiveToR2({
      runKey: 'run-malformed-sidecar',
      archivePath,
      sidecarPath: malformedSidecar,
      env: TEST_ENV,
      fetchImpl: mockFetch as unknown as typeof fetch,
      recordInDb: false,
    });
    expect(badSidecarRes.status).toBe('CHECKSUM_MISMATCH');
    expect(badSidecarRes.remotelyStored).toBe(false);
    expect(mockFetch).not.toHaveBeenCalled();

    // Post-upload HEAD omitting x-amz-meta-sha256 must NOT report UPLOADED
    let headCall = 0;
    const missingMetaFetch = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'HEAD') {
        headCall += 1;
        if (headCall === 1) return { ok: false, status: 404, headers: makeHeaders({}) };
        return {
          ok: true,
          status: 200,
          headers: makeHeaders({
            etag: '"no-sha-etag"',
            'content-length': String(samplePayload.byteLength),
          }),
        };
      }
      return { ok: true, status: 200, headers: makeHeaders({ etag: '"no-sha-etag"' }) };
    });
    const noShaRes = await uploadBackupArchiveToR2({
      runKey: 'run-no-confirm-sha',
      archivePath,
      env: TEST_ENV,
      fetchImpl: missingMetaFetch as unknown as typeof fetch,
      recordInDb: false,
    });
    expect(noShaRes.status).toBe('CHECKSUM_MISMATCH');
    expect(noShaRes.remotelyStored).toBe(false);
  });

  it('handles duplicate/retried uploads idempotently (ALREADY_STORED) and refuses conflicting overwrite', async () => {
    const matchingFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: makeHeaders({
        etag: '"existing-etag"',
        'content-length': String(samplePayload.byteLength),
        'x-amz-meta-sha256': sampleSha256,
      }),
    }));
    const dup = await uploadBackupArchiveToR2({
      runKey: 'run-dup',
      archivePath,
      env: TEST_ENV,
      fetchImpl: matchingFetch as unknown as typeof fetch,
      recordInDb: false,
    });
    expect(dup.status).toBe('ALREADY_STORED');
    expect(dup.remotelyStored).toBe(true);
    expect(matchingFetch).toHaveBeenCalledTimes(1); // HEAD only, zero PUT

    const conflictFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: makeHeaders({
        etag: '"different-etag"',
        'content-length': String(samplePayload.byteLength),
        'x-amz-meta-sha256': 'f'.repeat(64),
      }),
    }));
    const conflict = await uploadBackupArchiveToR2({
      runKey: 'run-conflict',
      archivePath,
      env: TEST_ENV,
      fetchImpl: conflictFetch as unknown as typeof fetch,
      recordInDb: false,
    });
    expect(conflict.status).toBe('CHECKSUM_MISMATCH');
    expect(conflict.remotelyStored).toBe(false);
    expect(conflictFetch).toHaveBeenCalledTimes(1);
  });

  it('validates restore metadata consistency and rejects object key traversal', () => {
    const key = buildBackupObjectKey('nightly-20261231', 'dir/sub/proventa.dump.age');
    expect(key).toBe('backups/nightly-20261231/proventa.dump.age');

    const ok = verifyRestoreMetadataConsistency({
      expected: {
        bucket: 'proventa-backups-test',
        objectKey: key,
        sizeBytes: 1234,
        sha256: sampleSha256,
        encrypted: true,
      },
      actual: {
        bucket: 'proventa-backups-test',
        objectKey: key,
        sizeBytes: 1234,
        metadata: { sha256: sampleSha256, encrypted: 'true' },
      },
    });
    expect(ok.consistent).toBe(true);
    expect(ok.mismatches).toEqual([]);

    const bad = verifyRestoreMetadataConsistency({
      expected: {
        bucket: 'proventa-backups-test',
        objectKey: key,
        sizeBytes: 1234,
        sha256: sampleSha256,
        encrypted: true,
      },
      actual: {
        bucket: 'other-bucket',
        objectKey: key,
        sizeBytes: 999,
        metadata: { sha256: 'a'.repeat(64), encrypted: 'false' },
      },
    });
    expect(bad.consistent).toBe(false);
    expect(bad.mismatches.length).toBeGreaterThanOrEqual(4);
  });

  it('exposes accurate read-only email & payment configuration readiness checks', () => {
    const emailProd = getEmailConfigurationReadiness({
      NODE_ENV: 'production',
      SMTP_USER: 'ops@gmail.com',
      SMTP_PASS: 'app-password',
      SMTP_SERVICE: 'gmail',
      RESEND_API_KEY: 're_placeholder',
      EMAIL_FROM: 'ops@gmail.com',
    });
    expect(emailProd.resendUsable).toBe(false);
    expect(emailProd.warnings.length).toBeGreaterThanOrEqual(2);

    const payUnsafe = getPaymentConfigurationReadiness({
      NODE_ENV: 'production',
      RAZORPAY_KEY_ID: 'rzp_live_12345',
      NEXT_PUBLIC_RAZORPAY_KEY_ID: 'rzp_test_99999',
      RAZORPAY_KEY_SECRET: 'secret',
      ALLOW_PAYMENT_SIMULATION: 'true',
    });
    expect(payUnsafe.safeForCurrentEnv).toBe(false);
    expect(payUnsafe.publicKeyMismatch).toBe(true);
    expect(payUnsafe.errors.length).toBeGreaterThanOrEqual(3);

    const payLiveOutsideProd = getPaymentConfigurationReadiness({
      NODE_ENV: 'development',
      RAZORPAY_KEY_ID: 'rzp_live_12345',
      RAZORPAY_KEY_SECRET: 'secret',
      RAZORPAY_WEBHOOK_SECRET: 'whsec',
    });
    expect(payLiveOutsideProd.safeForCurrentEnv).toBe(false);
    expect(payLiveOutsideProd.errors.some((e) => e.includes('outside production'))).toBe(true);
  });
});

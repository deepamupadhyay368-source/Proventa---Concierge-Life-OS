import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  parseExpectedSha256File,
  verifyBackupArchive,
  verifySnapshotIntegrity,
} from '../../scripts/verify-backup';

const tempDirs: string[] = [];

function mkTempArchive(content: Buffer, checksumOverride?: string | null) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-stagef-'));
  tempDirs.push(dir);
  const archivePath = path.join(dir, 'sample.dump');
  const checksumPath = `${archivePath}.sha256`;
  fs.writeFileSync(archivePath, content);
  if (checksumOverride !== null) {
    const sha = checksumOverride ?? crypto.createHash('sha256').update(content).digest('hex');
    fs.writeFileSync(checksumPath, `${sha}  sample.dump\n`, 'utf8');
  }
  return { dir, archivePath, checksumPath };
}

afterEach(() => {
  for (const d of tempDirs.splice(0)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe('Stage F — Hardened Backup Verification (verify-backup.ts)', () => {
  it('verifies timing-safe SHA-256 and rejects malformed checksums', () => {
    const payload = 'proventa-backup-payload';
    const sha = crypto.createHash('sha256').update(payload).digest('hex');
    expect(verifySnapshotIntegrity(payload, sha)).toBe(true);
    expect(verifySnapshotIntegrity(payload, 'a'.repeat(64))).toBe(false);
    expect(verifySnapshotIntegrity(payload, 'not-a-sha')).toBe(false);
    expect(parseExpectedSha256File(`${sha}  file.dump\n`)).toBe(sha);
    expect(parseExpectedSha256File('garbage')).toBeNull();
  });

  it('fails closed when checksum file is missing', () => {
    const { archivePath } = mkTempArchive(Buffer.from('PGDMP-fake-header'), null);
    const res = verifyBackupArchive(archivePath, {
      runPgRestoreList: () => '1; 1259 16384 TABLE public users postgres\n',
    });
    expect(res.verified).toBe(false);
    expect(res.checksumMatch).toBe(false);
    expect(res.errors.some((e) => e.includes('Checksum file missing'))).toBe(true);
  });

  it('fails closed when archive is tampered (SHA-256 mismatch)', () => {
    const { archivePath } = mkTempArchive(Buffer.from('tampered-bytes'), '0'.repeat(64));
    const res = verifyBackupArchive(archivePath, {
      runPgRestoreList: () => '1; 1259 16384 TABLE public users postgres\n',
    });
    expect(res.verified).toBe(false);
    expect(res.checksumMatch).toBe(false);
    expect(res.errors.some((e) => e.includes('SHA-256 mismatch'))).toBe(true);
  });

  it('fails closed in default/strict mode when pg_restore is absent and never marks TOOL_UNAVAILABLE verified', () => {
    const { archivePath } = mkTempArchive(Buffer.from('PGDMP-bytes'));
    const enoent = Object.assign(new Error('spawnSync pg_restore ENOENT'), { code: 'ENOENT' });

    // Default mode (requireTocVerification omitted) must be STRICT and fail closed
    const defaultMode = verifyBackupArchive(archivePath, {
      runPgRestoreList: () => {
        throw enoent;
      },
    });
    expect(defaultMode.checksumMatch).toBe(true);
    expect(defaultMode.tocStatus).toBe('TOOL_UNAVAILABLE');
    expect(defaultMode.verified).toBe(false);
    expect(defaultMode.verificationStatus).toBe('FAILED');
    expect(defaultMode.errors.some((e) => e.includes('pg_restore binary is unavailable'))).toBe(true);

    // Explicit strict mode
    const strict = verifyBackupArchive(archivePath, {
      requireTocVerification: true,
      runPgRestoreList: () => {
        throw enoent;
      },
    });
    expect(strict.verified).toBe(false);
    expect(strict.verificationStatus).toBe('FAILED');
    expect(strict.tocStatus).toBe('TOOL_UNAVAILABLE');
    expect(strict.errors.some((e) => e.includes('pg_restore binary is unavailable'))).toBe(true);

    // Explicit checksum-only mode preserves honest TOOL_UNAVAILABLE & NEVER sets verified: true
    const checksumOnly = verifyBackupArchive(archivePath, {
      requireTocVerification: false,
      runPgRestoreList: () => {
        throw enoent;
      },
    });
    expect(checksumOnly.checksumMatch).toBe(true);
    expect(checksumOnly.tocStatus).toBe('TOOL_UNAVAILABLE');
    expect(checksumOnly.verified).toBe(false);
    expect(checksumOnly.verificationStatus).toBe('CHECKSUM_ONLY_UNVERIFIED_TOC');
    expect(checksumOnly.errors).toHaveLength(0);
    expect(checksumOnly.warnings.some((w) => w.includes('CHECKSUM_ONLY'))).toBe(true);
  });

  it('passes completely when SHA-256 matches and pg_restore --list returns valid entries', () => {
    const { archivePath } = mkTempArchive(Buffer.from('PGDMP-valid'));
    const res = verifyBackupArchive(archivePath, {
      requireTocVerification: true,
      runPgRestoreList: () => [
        '; Archive created at 2026-12-30',
        '1; 1259 100 TABLE public users postgres',
        '2; 1259 101 TABLE public Project postgres',
      ].join('\n'),
    });
    expect(res.verified).toBe(true);
    expect(res.verificationStatus).toBe('FULLY_VERIFIED');
    expect(res.checksumMatch).toBe(true);
    expect(res.tocStatus).toBe('VERIFIED');
    expect(res.tocEntryCount).toBe(2);
    expect(res.errors).toHaveLength(0);
    expect(res.warnings).toHaveLength(0);
  });

  it('fails closed when pg_restore --list fails or returns zero entries', () => {
    const { archivePath } = mkTempArchive(Buffer.from('corrupt-dump'));
    const errRes = verifyBackupArchive(archivePath, {
      runPgRestoreList: () => {
        throw new Error('pg_restore: error: input file does not appear to be a valid archive');
      },
    });
    expect(errRes.verified).toBe(false);
    expect(errRes.verificationStatus).toBe('FAILED');
    expect(errRes.tocStatus).toBe('INVALID_ARCHIVE');

    const emptyRes = verifyBackupArchive(archivePath, {
      runPgRestoreList: () => '; only comments\n',
    });
    expect(emptyRes.verified).toBe(false);
    expect(emptyRes.verificationStatus).toBe('FAILED');
    expect(emptyRes.tocStatus).toBe('INVALID_ARCHIVE');
  });

  it('returns FAILED when checksum mismatches even if TOC is readable', () => {
    const { archivePath } = mkTempArchive(Buffer.from('PGDMP-tampered'), 'f'.repeat(64));
    const res = verifyBackupArchive(archivePath, {
      requireTocVerification: false,
      runPgRestoreList: () => '1; 1259 100 TABLE public users postgres\n',
    });
    expect(res.verified).toBe(false);
    expect(res.verificationStatus).toBe('FAILED');
    expect(res.checksumMatch).toBe(false);
    expect(res.tocStatus).toBe('VERIFIED');
  });

  it('verifies missing archive returns FAILED with honest INVALID_ARCHIVE status', () => {
    const missing = path.join(os.tmpdir(), 'pv-stagef-nonexistent-missing.dump');
    const res = verifyBackupArchive(missing);
    expect(res.verified).toBe(false);
    expect(res.verificationStatus).toBe('FAILED');
    expect(res.tocStatus).toBe('INVALID_ARCHIVE');
    expect(res.warnings).toHaveLength(0);
  });

  it('verifies hardened shell scripts enforce credential hygiene and fail-closed guards', () => {
    const backupSh = fs.readFileSync(path.join(process.cwd(), 'scripts/db-backup.sh'), 'utf8');
    const restoreSh = fs.readFileSync(path.join(process.cwd(), 'scripts/db-restore.sh'), 'utf8');
    const activeBackupLines = backupSh
      .split(/\r?\n/)
      .filter((l) => !l.trim().startsWith('#'))
      .join('\n');
    const activeRestoreLines = restoreSh
      .split(/\r?\n/)
      .filter((l) => !l.trim().startsWith('#'))
      .join('\n');

    // Credential hygiene: NO DIRECT_URL variable expansion or URL CLI args in active lines
    expect(activeBackupLines).not.toMatch(/\$(\{)?DIRECT_URL/);
    expect(activeRestoreLines).not.toMatch(/\$(\{)?DIRECT_URL/);
    expect(activeBackupLines).not.toContain('--dbname=');
    expect(activeRestoreLines).not.toContain('psql "${');

    // Backup script guards
    expect(activeBackupLines).toContain('PGHOST');
    expect(activeBackupLines).toContain('PGDATABASE');
    expect(activeBackupLines).toContain('PGUSER');
    expect(activeBackupLines).toContain('PGPASSFILE');
    expect(activeBackupLines).toContain('"600"');
    expect(activeBackupLines).toContain('"400"');
    expect(activeBackupLines).toContain('*-pooler*');
    expect(activeBackupLines).toContain('PROVENTA_ALLOW_PROD_BACKUP');
    expect(activeBackupLines).toContain('pg_restore --list');
    expect(activeBackupLines).toContain('UNENCRYPTED_LOCAL_ARCHIVE');
    // `age` check occurs before `pg_dump` invocation
    expect(activeBackupLines.indexOf('command -v age')).toBeGreaterThan(-1);
    expect(activeBackupLines.indexOf('command -v age')).toBeLessThan(activeBackupLines.indexOf('pg_dump \\'));

    // Restore script guards
    expect(activeRestoreLines).toContain('PGHOST');
    expect(activeRestoreLines).toContain('PGDATABASE');
    expect(activeRestoreLines).toContain('PGUSER');
    expect(activeRestoreLines).toContain('PGPASSFILE');
    expect(activeRestoreLines).toContain('"600"');
    expect(activeRestoreLines).toContain('"400"');
    expect(activeRestoreLines).toContain('ep-gentle-butterfly-b3rhjylc');
    expect(activeRestoreLines).toContain('neon-aqua-coin');
    expect(activeRestoreLines).toContain('*-pooler*');
    expect(activeRestoreLines).toContain('*.age|*.gpg');
    expect(activeRestoreLines).toContain('Required checksum file');
    expect(activeRestoreLines).not.toContain('--clean');
    expect(activeRestoreLines).toContain('--single-transaction');
    expect(activeRestoreLines).toContain('--exit-on-error');
  });
});

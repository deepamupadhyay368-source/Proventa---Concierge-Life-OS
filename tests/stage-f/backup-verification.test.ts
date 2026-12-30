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

  it('reports TOOL_UNAVAILABLE honestly when pg_restore is absent and fails when TOC required', () => {
    const { archivePath } = mkTempArchive(Buffer.from('PGDMP-bytes'));
    const enoent = Object.assign(new Error('spawnSync pg_restore ENOENT'), { code: 'ENOENT' });

    const soft = verifyBackupArchive(archivePath, {
      runPgRestoreList: () => {
        throw enoent;
      },
    });
    expect(soft.checksumMatch).toBe(true);
    expect(soft.tocStatus).toBe('TOOL_UNAVAILABLE');
    expect(soft.verified).toBe(true);

    const strict = verifyBackupArchive(archivePath, {
      requireTocVerification: true,
      runPgRestoreList: () => {
        throw enoent;
      },
    });
    expect(strict.verified).toBe(false);
    expect(strict.tocStatus).toBe('TOOL_UNAVAILABLE');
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
    expect(res.checksumMatch).toBe(true);
    expect(res.tocStatus).toBe('VERIFIED');
    expect(res.tocEntryCount).toBe(2);
  });

  it('fails closed when pg_restore --list fails or returns zero entries', () => {
    const { archivePath } = mkTempArchive(Buffer.from('corrupt-dump'));
    const errRes = verifyBackupArchive(archivePath, {
      runPgRestoreList: () => {
        throw new Error('pg_restore: error: input file does not appear to be a valid archive');
      },
    });
    expect(errRes.verified).toBe(false);
    expect(errRes.tocStatus).toBe('INVALID_ARCHIVE');

    const emptyRes = verifyBackupArchive(archivePath, {
      runPgRestoreList: () => '; only comments\n',
    });
    expect(emptyRes.verified).toBe(false);
    expect(emptyRes.tocStatus).toBe('INVALID_ARCHIVE');
  });

  it('verifies hardened shell scripts contain required fail-closed guards', () => {
    const backupSh = fs.readFileSync(path.join(process.cwd(), 'scripts/db-backup.sh'), 'utf8');
    const restoreSh = fs.readFileSync(path.join(process.cwd(), 'scripts/db-restore.sh'), 'utf8');

    expect(backupSh).toContain('*-pooler*');
    expect(backupSh).toContain('PGPASSFILE');
    expect(backupSh).toContain('pg_restore --list');
    expect(backupSh).toContain('UNENCRYPTED_LOCAL_ARCHIVE');

    expect(restoreSh).toContain('ep-gentle-butterfly-b3rhjylc');
    expect(restoreSh).toContain('neon-aqua-coin');
    const activeRestoreLines = restoreSh
      .split(/\r?\n/)
      .filter((l) => !l.trim().startsWith('#'))
      .join('\n');
    expect(restoreSh).toContain('Required checksum file');
    expect(activeRestoreLines).not.toContain('--clean');
    expect(activeRestoreLines).toContain('--single-transaction');
    expect(activeRestoreLines).toContain('--exit-on-error');
  });
});

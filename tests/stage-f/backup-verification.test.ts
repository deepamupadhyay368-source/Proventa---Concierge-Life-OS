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

  it('reports ENCRYPTED_DECRYPT_REQUIRED honestly for .dump.age without running pg_restore', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-stagef-enc-'));
    tempDirs.push(dir);
    const encPath = path.join(dir, 'sample.dump.age');
    const encBytes = Buffer.from('age-encryption.org/v1\nencrypted-ciphertext');
    const sha = crypto.createHash('sha256').update(encBytes).digest('hex');
    fs.writeFileSync(encPath, encBytes);
    fs.writeFileSync(`${encPath}.sha256`, `${sha}  sample.dump.age\n`, 'utf8');

    let listCalled = false;
    const okEnc = verifyBackupArchive(encPath, {
      runPgRestoreList: () => {
        listCalled = true;
        return 'should-not-run';
      },
    });
    expect(listCalled).toBe(false);
    expect(okEnc.checksumMatch).toBe(true);
    expect(okEnc.tocStatus).toBe('ENCRYPTED_DECRYPT_REQUIRED');
    expect(okEnc.verificationStatus).toBe('ENCRYPTED_CHECKSUM_ONLY');
    expect(okEnc.verified).toBe(false);
    expect(okEnc.warnings.some((w) => w.includes('ENCRYPTED_ARCHIVE'))).toBe(true);

    fs.writeFileSync(`${encPath}.sha256`, `${'0'.repeat(64)}  sample.dump.age\n`, 'utf8');
    const badEnc = verifyBackupArchive(encPath);
    expect(badEnc.checksumMatch).toBe(false);
    expect(badEnc.tocStatus).toBe('ENCRYPTED_DECRYPT_REQUIRED');
    expect(badEnc.verificationStatus).toBe('FAILED');
    expect(badEnc.verified).toBe(false);
  });

  it('verifies hardened shell scripts, parity SQL, and .gitattributes enforce Phase 1 DR safeguards', () => {
    const backupSh = fs.readFileSync(path.join(process.cwd(), 'scripts/db-backup.sh'), 'utf8');
    const restoreSh = fs.readFileSync(path.join(process.cwd(), 'scripts/db-restore.sh'), 'utf8');
    const paritySql = fs.readFileSync(path.join(process.cwd(), 'scripts/dr-parity-check.sql'), 'utf8');
    const gitattributes = fs.readFileSync(path.join(process.cwd(), '.gitattributes'), 'utf8');

    const activeBackupLines = backupSh
      .split(/\r?\n/)
      .filter((l) => !l.trim().startsWith('#'))
      .join('\n');
    const activeRestoreLines = restoreSh
      .split(/\r?\n/)
      .filter((l) => !l.trim().startsWith('#'))
      .join('\n');
    const activeParityLines = paritySql
      .split(/\r?\n/)
      .filter((l) => !l.trim().startsWith('--'))
      .join('\n');

    // Credential hygiene: NO DIRECT_URL variable expansion or URL CLI args in active lines
    expect(activeBackupLines).not.toMatch(/\$(\{)?DIRECT_URL/);
    expect(activeRestoreLines).not.toMatch(/\$(\{)?DIRECT_URL/);
    expect(activeBackupLines).not.toContain('--dbname=');
    expect(activeRestoreLines).not.toContain('psql "${');

    // Backup script Phase 1.1 hardening guards (flock, unique PID, ownership-tracked cleanup)
    expect(activeBackupLines).toContain('umask 077');
    expect(activeBackupLines).toContain('trap cleanup_partial EXIT');
    expect(activeBackupLines).toContain("trap 'exit 130' INT");
    expect(activeBackupLines).toContain("trap 'exit 143' TERM");
    expect(activeBackupLines).toContain('for bin in date flock pg_dump');
    expect(activeBackupLines).toContain('flock -n 9');
    expect(activeBackupLines).toContain('.proventa-backup.lock');
    expect(activeBackupLines).toContain('ARTIFACTS_ARMED=1');
    expect(activeBackupLines).toContain('proventa_db_${TIMESTAMP}_pid$$');
    expect(activeBackupLines).toContain('if [ "${removed}" -gt 0 ]; then');
    expect(activeBackupLines.indexOf('for bin in date flock pg_dump')).toBeGreaterThan(-1);
    expect(activeBackupLines.indexOf('for bin in date flock pg_dump')).toBeLessThan(
      activeBackupLines.indexOf('TIMESTAMP=$(date')
    );
    expect(activeBackupLines).toContain('PROVENTA_BACKUP_AGE_RECIPIENTS_FILE');
    expect(activeBackupLines).toContain('AGE-SECRET-KEY-');
    expect(activeBackupLines).toContain('age -R "${PROVENTA_BACKUP_AGE_RECIPIENTS_FILE}"');
    expect(activeBackupLines).toContain('age -r "${PROVENTA_BACKUP_AGE_PUBKEY}"');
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

    // Restore script Phase 1 hardening guards (host/cred checks BEFORE sha256sum -c)
    expect(activeRestoreLines.indexOf('ep-gentle-butterfly-b3rhjylc')).toBeGreaterThan(-1);
    expect(activeRestoreLines.indexOf('ep-gentle-butterfly-b3rhjylc')).toBeLessThan(
      activeRestoreLines.indexOf('sha256sum -c')
    );
    expect(activeRestoreLines).toContain('PGHOST');
    expect(activeRestoreLines).toContain('PGDATABASE');
    expect(activeRestoreLines).toContain('PGUSER');
    expect(activeRestoreLines).toContain('PGPASSFILE');
    expect(activeRestoreLines).toContain('"600"');
    expect(activeRestoreLines).toContain('"400"');
    expect(activeRestoreLines).toContain('neon-aqua-coin');
    expect(activeRestoreLines).toContain('*-pooler*');
    expect(activeRestoreLines).toContain('*.age|*.gpg');
    expect(activeRestoreLines).toContain('Required checksum file');
    expect(activeRestoreLines).toContain('pg_namespace');
    expect(activeRestoreLines).toContain('pg_type');
    expect(activeRestoreLines).toContain('pg_proc');
    expect(activeRestoreLines).toContain("grep -qE '^[0-9]+$'");
    expect(activeRestoreLines).not.toContain('--clean');
    expect(activeRestoreLines).toContain('--single-transaction');
    expect(activeRestoreLines).toContain('--exit-on-error');

    // Parity SQL fixes Stage G.1 ORDER BY bug and stays strictly read-only
    expect(activeParityLines).toContain('GROUP BY n.nspname, c.relname, con.contype');
    expect(activeParityLines).toContain('ORDER BY n.nspname, c.relname, con.contype::text');
    expect(activeParityLines).not.toMatch(/\bORDER BY\s+1\s*,\s*2\b/i);
    expect(activeParityLines).not.toMatch(/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE)\b/i);

    // .gitattributes enforces LF on shell and SQL scripts
    expect(gitattributes).toContain('*.sh text eol=lf');
    expect(gitattributes).toContain('*.sql text eol=lf');
  });
});

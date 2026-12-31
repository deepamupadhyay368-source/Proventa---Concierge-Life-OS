/**
 * PROVENTA — Hardened Backup Archive Verification Utility (Stage F.1.2)
 *
 * Replaces the previous hardcoded `sampleState` stub with genuine on-disk
 * SHA-256 verification (timingSafeEqual) and strict-by-default `pg_restore --list`
 * table-of-contents inspection. Fails closed when checksum files are missing
 * or mismatched, and reports `TOOL_UNAVAILABLE` honestly when `pg_restore`
 * is not installed. `TOOL_UNAVAILABLE` is NEVER represented as `verified: true`.
 */

import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

export type TocVerificationStatus =
  | 'VERIFIED'
  | 'TOOL_UNAVAILABLE'
  | 'INVALID_ARCHIVE'
  | 'ENCRYPTED_DECRYPT_REQUIRED';
export type OverallVerificationStatus =
  | 'FULLY_VERIFIED'
  | 'CHECKSUM_ONLY_UNVERIFIED_TOC'
  | 'ENCRYPTED_CHECKSUM_ONLY'
  | 'FAILED';

export interface ArchiveVerificationResult {
  verified: boolean;
  verificationStatus: OverallVerificationStatus;
  archivePath: string;
  sizeBytes: number;
  computedSha256: string;
  expectedSha256: string | null;
  checksumMatch: boolean;
  tocStatus: TocVerificationStatus;
  tocEntryCount: number | null;
  errors: string[];
  warnings: string[];
}

export function verifySnapshotIntegrity(snapshotPayload: string | Buffer, expectedChecksum: string): boolean {
  const computedHex = crypto.createHash('sha256').update(snapshotPayload).digest('hex');
  const expectedHex = expectedChecksum.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(expectedHex)) return false;
  return crypto.timingSafeEqual(
    Buffer.from(computedHex, 'utf8'),
    Buffer.from(expectedHex, 'utf8')
  );
}

export function parseExpectedSha256File(checksumContent: string): string | null {
  const firstLine = checksumContent.trim().split(/\r?\n/)[0]?.trim() ?? '';
  const token = firstLine.split(/\s+/)[0]?.toLowerCase() ?? '';
  return /^[a-f0-9]{64}$/.test(token) ? token : null;
}

export interface VerifyArchiveOptions {
  checksumPath?: string;
  runPgRestoreList?: (archivePath: string) => string;
  requireTocVerification?: boolean;
}

function defaultRunPgRestoreList(archivePath: string): string {
  return execFileSync('pg_restore', ['--list', archivePath], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

export function verifyBackupArchive(
  archivePath: string,
  options: VerifyArchiveOptions = {}
): ArchiveVerificationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const checksumPath = options.checksumPath ?? `${archivePath}.sha256`;
  const requireTocVerification = options.requireTocVerification ?? true;

  if (!fs.existsSync(archivePath)) {
    return {
      verified: false,
      verificationStatus: 'FAILED',
      archivePath,
      sizeBytes: 0,
      computedSha256: '',
      expectedSha256: null,
      checksumMatch: false,
      tocStatus: 'INVALID_ARCHIVE',
      tocEntryCount: null,
      errors: [`FAIL-CLOSED: Archive file not found: ${archivePath}`],
      warnings,
    };
  }

  const bytes = fs.readFileSync(archivePath);
  const computedSha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  if (bytes.length === 0) {
    errors.push('FAIL-CLOSED: Archive file is empty (0 bytes).');
  }

  // Fail-closed checksum file check
  let expectedSha256: string | null = null;
  let checksumMatch = false;
  if (!fs.existsSync(checksumPath)) {
    errors.push(`FAIL-CLOSED: Checksum file missing: ${checksumPath}`);
  } else {
    expectedSha256 = parseExpectedSha256File(fs.readFileSync(checksumPath, 'utf8'));
    if (!expectedSha256) {
      errors.push(`FAIL-CLOSED: Invalid SHA-256 format in checksum file: ${checksumPath}`);
    } else {
      checksumMatch = verifySnapshotIntegrity(bytes, expectedSha256);
      if (!checksumMatch) {
        errors.push('FAIL-CLOSED: Archive SHA-256 mismatch (possible corruption or tampering).');
      }
    }
  }

  // Encrypted archives (*.age / *.gpg) cannot be TOC-inspected directly without decrypting first
  const isEncryptedArchive = /\.(age|gpg)$/i.test(archivePath);
  if (isEncryptedArchive) {
    warnings.push(
      'ENCRYPTED_ARCHIVE: Decrypt archive before running pg_restore --list TOC verification.'
    );
    return {
      verified: false,
      verificationStatus:
        errors.length === 0 && checksumMatch ? 'ENCRYPTED_CHECKSUM_ONLY' : 'FAILED',
      archivePath,
      sizeBytes: bytes.length,
      computedSha256,
      expectedSha256,
      checksumMatch,
      tocStatus: 'ENCRYPTED_DECRYPT_REQUIRED',
      tocEntryCount: null,
      errors,
      warnings,
    };
  }

  // Honest pg_restore --list TOC check (never claim VERIFIED without running it)
  let tocStatus: TocVerificationStatus = 'TOOL_UNAVAILABLE';
  let tocEntryCount: number | null = null;
  const listFn = options.runPgRestoreList ?? defaultRunPgRestoreList;

  try {
    const tocOutput = listFn(archivePath);
    const entries = tocOutput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith(';'));
    if (entries.length === 0) {
      tocStatus = 'INVALID_ARCHIVE';
      errors.push('FAIL-CLOSED: pg_restore --list returned zero archive entries.');
    } else {
      tocStatus = 'VERIFIED';
      tocEntryCount = entries.length;
    }
  } catch (err) {
    const e = err as NodeJS.ErrnoException & { message?: string };
    if (e?.code === 'ENOENT' || /not recognized|ENOENT/i.test(e?.message ?? '')) {
      tocStatus = 'TOOL_UNAVAILABLE';
      if (requireTocVerification) {
        errors.push('FAIL-CLOSED: pg_restore binary is unavailable; cannot verify archive TOC.');
      } else {
        warnings.push('CHECKSUM_ONLY: pg_restore binary is unavailable; archive TOC was NOT verified.');
      }
    } else {
      tocStatus = 'INVALID_ARCHIVE';
      errors.push(`FAIL-CLOSED: pg_restore --list failed: ${e?.message ?? String(err)}`);
    }
  }

  // TOOL_UNAVAILABLE can NEVER produce verified: true (full verification requires checksum + TOC)
  const verified = errors.length === 0 && checksumMatch && tocStatus === 'VERIFIED';
  const verificationStatus: OverallVerificationStatus = verified
    ? 'FULLY_VERIFIED'
    : errors.length === 0 && checksumMatch && !requireTocVerification && tocStatus === 'TOOL_UNAVAILABLE'
      ? 'CHECKSUM_ONLY_UNVERIFIED_TOC'
      : 'FAILED';

  return {
    verified,
    verificationStatus,
    archivePath,
    sizeBytes: bytes.length,
    computedSha256,
    expectedSha256,
    checksumMatch,
    tocStatus,
    tocEntryCount,
    errors,
    warnings,
  };
}

if (require.main === module) {
  const archiveArg = process.argv[2];
  const checksumArg = process.argv[3];
  if (!archiveArg) {
    console.error('Usage: tsx scripts/verify-backup.ts <path/to/backup.dump> [path/to/backup.dump.sha256]');
    process.exit(1);
  }
  // Strict fail-closed by default unless caller explicitly sets PROVENTA_REQUIRE_TOC=false
  const result = verifyBackupArchive(archiveArg, {
    checksumPath: checksumArg,
    requireTocVerification: process.env.PROVENTA_REQUIRE_TOC !== 'false',
  });
  console.log(JSON.stringify(result, null, 2));
  if (!result.verified) {
    process.exit(1);
  }
}

/**
 * PROVENTA — Valuation Document Security & Fail-Closed Malware Scanning Pipeline (Condition 3)
 *
 * Security controls:
 * 1. File size, extension allow/blocklist, MIME & magic-byte validation (%PDF-, PNG, JPEG).
 * 2. Active malware & threat scanning BEFORE a document becomes accessible:
 *    - EICAR standard antivirus test signature detection.
 *    - Active PDF threat payload detection (/JavaScript, /JS, /Launch, /OpenAction, /EmbeddedFile, <script).
 *    - External Antivirus Scanner hook (VALUATION_AV_SCANNER_URL, e.g. ClamAV HTTP bridge).
 * 3. Fail-Closed Quarantine:
 *    - If an external AV scanner is configured/required and unavailable or errors,
 *      the document is QUARANTINED (status: QUARANTINED_SCANNER_UNAVAILABLE, accessible: false).
 *    - If a threat signature is detected, the document is QUARANTINED (QUARANTINED_THREAT_DETECTED, accessible: false).
 *    - Quarantined or unscanned documents are strictly blocked from download (HTTP 423 Locked).
 * 4. Integrity Checksum: SHA-256 computed strictly for tamper-evidence/integrity (NOT described as malware scanning).
 */

import crypto from 'node:crypto';
import { resolveMalwareScannerConfig } from '@/lib/security/malware-scanner-adapter';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.dll', '.bat', '.cmd', '.sh', '.ps1', '.vbs', '.js', '.mjs', '.cjs',
  '.html', '.htm', '.svg', '.php', '.jsp', '.aspx', '.jar', '.msi', '.scr',
]);

export const EICAR_TEST_SIGNATURE =
  'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

const PDF_ACTIVE_THREAT_PATTERNS: Array<{ code: string; regex: RegExp }> = [
  { code: 'PDF_JAVASCRIPT_PAYLOAD', regex: /\/JavaScript\b|\/JS\s*[\(<]/i },
  { code: 'PDF_LAUNCH_ACTION', regex: /\/Launch\b/i },
  { code: 'PDF_OPEN_ACTION_TRIGGER', regex: /\/OpenAction\b/i },
  { code: 'PDF_EMBEDDED_FILE_PAYLOAD', regex: /\/EmbeddedFile\b/i },
  { code: 'ACTIVE_HTML_SCRIPT_INJECTION', regex: /<script\b|javascript:/i },
];

export type MalwareScanStatus =
  | 'SCAN_CLEAN'
  | 'QUARANTINED_THREAT_DETECTED'
  | 'QUARANTINED_SCANNER_UNAVAILABLE';

export interface DocumentSecurityScanResult {
  sanitizedFileName: string;
  sha256: string;
  sizeBytes: number;
  malwareScanStatus: MalwareScanStatus;
  accessible: boolean;
  scannerEngine: string;
  threatCode: string | null;
}

function hasValidMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return false;
  const mt = mimeType.toLowerCase();
  if (mt === 'application/pdf') {
    return buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (mt === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mt === 'image/jpeg' || mt === 'image/jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  return false;
}

export async function scanDocumentForMalware(
  buffer: Buffer,
  options?: {
    externalScannerUrl?: string | null;
    requireExternalAv?: boolean;
    fetchImpl?: typeof fetch;
  }
): Promise<{
  status: MalwareScanStatus;
  accessible: boolean;
  scannerEngine: string;
  threatCode: string | null;
}> {
  const textView = buffer.toString('latin1');

  // 1. Deterministic EICAR antivirus test signature check
  if (textView.includes(EICAR_TEST_SIGNATURE)) {
    return {
      status: 'QUARANTINED_THREAT_DETECTED',
      accessible: false,
      scannerEngine: 'PROVENTA_SIGNATURE_AND_PDF_INSPECTOR',
      threatCode: 'EICAR_STANDARD_AV_TEST_SIGNATURE',
    };
  }

  // 2. Active PDF / script threat inspection
  for (const pat of PDF_ACTIVE_THREAT_PATTERNS) {
    if (pat.regex.test(textView)) {
      return {
        status: 'QUARANTINED_THREAT_DETECTED',
        accessible: false,
        scannerEngine: 'PROVENTA_SIGNATURE_AND_PDF_INSPECTOR',
        threatCode: pat.code,
      };
    }
  }

  // 3. External Antivirus Scanner (ClamAV / ICAP HTTP bridge) — FAIL-CLOSED BY DEFAULT (Phase 1 / Master 5.1)
  // Built-in EICAR + PDF active-content checks are NOT complete antivirus protection.
  // Uses the canonical malware-scanner configuration contract (PROVENTA_AV_SCANNER_URL) so route
  // gates and pipeline scanning can never disagree. Conflicts, invalid URLs, or production bypass
  // flags always fail closed.
  const canonicalConfig = resolveMalwareScannerConfig(process.env);
  if (
    options?.externalScannerUrl === undefined &&
    canonicalConfig.configurationErrors.length > 0
  ) {
    return {
      status: 'QUARANTINED_SCANNER_UNAVAILABLE',
      accessible: false,
      scannerEngine: 'EXTERNAL_AV_CONFIG_INVALID_FAIL_CLOSED',
      threatCode: 'EXTERNAL_AV_CONFIG_INVALID',
    };
  }

  const scannerUrl =
    options?.externalScannerUrl !== undefined
      ? options.externalScannerUrl
      : canonicalConfig.scannerUrl;
  const allowBuiltinOnly =
    process.env.NODE_ENV !== 'production' &&
    process.env.VALUATION_ALLOW_BUILTIN_INSPECTOR_ONLY === 'true';
  const requireExternal =
    options?.requireExternalAv !== undefined
      ? options.requireExternalAv
      : !allowBuiltinOnly;

  if (requireExternal && !scannerUrl) {
    return {
      status: 'QUARANTINED_SCANNER_UNAVAILABLE',
      accessible: false,
      scannerEngine: 'EXTERNAL_AV_REQUIRED_NOT_CONFIGURED',
      threatCode: 'EXTERNAL_AV_NOT_CONFIGURED',
    };
  }

  if (scannerUrl) {
    let parsedScannerUrl: URL;
    try {
      parsedScannerUrl = new URL(scannerUrl);
    } catch {
      return {
        status: 'QUARANTINED_SCANNER_UNAVAILABLE',
        accessible: false,
        scannerEngine: 'EXTERNAL_AV_BRIDGE',
        threatCode: 'SCANNER_INVALID_URL_FAIL_CLOSED',
      };
    }
    if (parsedScannerUrl.protocol !== 'https:' || parsedScannerUrl.username || parsedScannerUrl.password) {
      return {
        status: 'QUARANTINED_SCANNER_UNAVAILABLE',
        accessible: false,
        scannerEngine: 'EXTERNAL_AV_BRIDGE',
        threatCode: 'SCANNER_INVALID_URL_FAIL_CLOSED',
      };
    }
    const fetcher = options?.fetchImpl ?? fetch;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetcher(scannerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: new Uint8Array(buffer),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        return {
          status: 'QUARANTINED_SCANNER_UNAVAILABLE',
          accessible: false,
          scannerEngine: 'EXTERNAL_AV_BRIDGE',
          threatCode: `SCANNER_HTTP_${res.status}`,
        };
      }
      const data = (await res.json().catch(() => null)) as { clean?: boolean; threat?: string } | null;
      if (!data || typeof data.clean !== 'boolean') {
        return {
          status: 'QUARANTINED_SCANNER_UNAVAILABLE',
          accessible: false,
          scannerEngine: 'EXTERNAL_AV_BRIDGE',
          threatCode: 'SCANNER_MALFORMED_RESPONSE',
        };
      }
      if (!data.clean) {
        return {
          status: 'QUARANTINED_THREAT_DETECTED',
          accessible: false,
          scannerEngine: 'EXTERNAL_AV_BRIDGE',
          threatCode: data.threat || 'EXTERNAL_AV_THREAT_DETECTED',
        };
      }
      return {
        status: 'SCAN_CLEAN',
        accessible: true,
        scannerEngine: 'EXTERNAL_AV_BRIDGE+PDF_INSPECTOR',
        threatCode: null,
      };
    } catch {
      return {
        status: 'QUARANTINED_SCANNER_UNAVAILABLE',
        accessible: false,
        scannerEngine: 'EXTERNAL_AV_BRIDGE',
        threatCode: 'SCANNER_UNREACHABLE_FAIL_CLOSED',
      };
    }
  }

  return {
    status: 'SCAN_CLEAN',
    accessible: true,
    scannerEngine: 'PROVENTA_SIGNATURE_AND_PDF_INSPECTOR',
    threatCode: null,
  };
}

export async function validateAndScanValuationDocument(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  externalScannerUrl?: string | null;
  requireExternalAv?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<DocumentSecurityScanResult> {
  if (params.buffer.length === 0 || params.buffer.length > MAX_BYTES) {
    throw new Error('File size must be between 1 byte and 10 MB.');
  }
  const baseName = params.fileName
    .replace(/[/\\]+/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 140);
  const dotIdx = baseName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? baseName.slice(dotIdx).toLowerCase() : '';
  if (BLOCKED_EXTENSIONS.has(ext)) {
    throw new Error(`File extension "${ext}" is blocked by security policy.`);
  }
  if (!hasValidMagicBytes(params.buffer, params.mimeType)) {
    throw new Error('File content failed MIME/magic-byte security validation and was rejected.');
  }

  const sha256 = crypto.createHash('sha256').update(params.buffer).digest('hex');
  const scan = await scanDocumentForMalware(params.buffer, {
    externalScannerUrl: params.externalScannerUrl,
    requireExternalAv: params.requireExternalAv,
    fetchImpl: params.fetchImpl,
  });

  return {
    sanitizedFileName: baseName || `document-${Date.now()}.pdf`,
    sha256,
    sizeBytes: params.buffer.length,
    malwareScanStatus: scan.status,
    accessible: scan.accessible,
    scannerEngine: scan.scannerEngine,
    threatCode: scan.threatCode,
  };
}

/** Backwards-compatible synchronous validation helper for unit checks. */
export function validateAndHashValuationDocument(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}) {
  if (params.buffer.length === 0 || params.buffer.length > MAX_BYTES) {
    throw new Error('File size must be between 1 byte and 10 MB.');
  }
  if (!hasValidMagicBytes(params.buffer, params.mimeType)) {
    throw new Error('File content failed MIME/magic-byte security validation and was rejected.');
  }
  return {
    sanitizedFileName: params.fileName.replace(/[/\\]+/g, '_').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 140),
    sha256: crypto.createHash('sha256').update(params.buffer).digest('hex'),
    sizeBytes: params.buffer.length,
  };
}

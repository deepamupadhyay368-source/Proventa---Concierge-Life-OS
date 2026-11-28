/**
 * PROVENTA — Valuation Document Security Pipeline (Part P)
 * Magic-byte verification, dangerous extension blocking, filename sanitization & SHA-256 checksum.
 */

import crypto from 'node:crypto';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.dll', '.bat', '.cmd', '.sh', '.ps1', '.vbs', '.js', '.mjs', '.cjs',
  '.html', '.htm', '.svg', '.php', '.jsp', '.aspx', '.jar', '.msi', '.scr',
]);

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

export function validateAndHashValuationDocument(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): {
  sanitizedFileName: string;
  sha256: string;
  sizeBytes: number;
  malwareScanStatus: 'PASSED_MAGIC_BYTE';
} {
  if (params.buffer.length === 0 || params.buffer.length > MAX_BYTES) {
    throw new Error('File size must be between 1 byte and 10 MB.');
  }
  const baseName = params.fileName.replace(/[/\\]+/g, '_').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 140);
  const dotIdx = baseName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? baseName.slice(dotIdx).toLowerCase() : '';
  if (BLOCKED_EXTENSIONS.has(ext)) {
    throw new Error(`File extension "${ext}" is blocked by security policy.`);
  }
  if (!hasValidMagicBytes(params.buffer, params.mimeType)) {
    throw new Error('File content failed magic-byte security validation and was rejected.');
  }
  const sha256 = crypto.createHash('sha256').update(params.buffer).digest('hex');
  return {
    sanitizedFileName: baseName || `document-${Date.now()}.pdf`,
    sha256,
    sizeBytes: params.buffer.length,
    malwareScanStatus: 'PASSED_MAGIC_BYTE',
  };
}

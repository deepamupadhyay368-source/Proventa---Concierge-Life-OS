/**
 * PROVENTA — Master 7.0 Phase 1: Bounded & Hardened OOXML (.xlsx) Reader
 *
 * Security guarantees for untrusted institutional spreadsheets (up to 10,000 rows):
 *  - Reuses canonical malware-scanner gate (`resolveMalwareScannerConfig`): binary `.xlsx`
 *    uploads remain strictly FAIL-CLOSED whenever `PROVENTA_AV_SCANNER_URL` is unconfigured.
 *  - Rejects macro-enabled `.xlsm`, `.xlsb`, `.xls`, non-ZIP magic bytes, and `vbaProject.bin`.
 *  - Rejects XML DOCTYPE / ENTITY declarations (XXE / billion-laughs protection).
 *  - NEVER trusts ZIP central-directory `uncompSize`: enforces real `zlib.inflateRawSync`
 *    `maxOutputLength`, per-entry cap (10 MiB), total decompressed cap (25 MiB), entry count cap (200),
 *    and max compression ratio (100:1) against ZIP bombs.
 *  - Preserves sparse Excel cell column positions (`r="D12"` -> index 3) so columns never shift.
 *  - Supports workbook sheet listing and explicit sheet selection by name or 1-based index.
 */

import zlib from 'node:zlib';
import { resolveMalwareScannerConfig } from '@/lib/security/malware-scanner-adapter';

export const XLSX_MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MiB
export const XLSX_MAX_ENTRIES = 200;
export const XLSX_MAX_ENTRY_DECOMPRESSED_BYTES = 10 * 1024 * 1024; // 10 MiB per XML entry
export const XLSX_MAX_TOTAL_DECOMPRESSED_BYTES = 25 * 1024 * 1024; // 25 MiB total
export const XLSX_MAX_COMPRESSION_RATIO = 100;
export const XLSX_MAX_DATA_ROWS = 10_000;
export const XLSX_MAX_COLUMNS = 128;

export type XlsxErrorCode =
  | 'BINARY_UPLOAD_BLOCKED_AV_UNCONFIGURED'
  | 'UNSUPPORTED_FILE_EXTENSION'
  | 'INVALID_FILE_SIZE'
  | 'INVALID_ZIP_ARCHIVE'
  | 'MACRO_WORKBOOK_REJECTED'
  | 'ZIP_BOMB_LIMIT_EXCEEDED'
  | 'XML_ENTITY_REJECTED'
  | 'SHEET_NOT_FOUND'
  | 'ROW_LIMIT_EXCEEDED'
  | 'COLUMN_LIMIT_EXCEEDED'
  | 'EMPTY_WORKBOOK';

export class XlsxIngestionError extends Error {
  constructor(
    public readonly code: XlsxErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'XlsxIngestionError';
  }
}

export interface XlsxSheetInfo {
  name: string;
  sheetIndex: number; // 1-based
  targetPath: string;
}

export interface XlsxReadResult {
  sheetName: string;
  availableSheets: string[];
  headers: string[];
  rows: Array<Record<string, string>>;
  totalDataRows: number;
}

/**
 * Enforces the repository's fail-closed antivirus gate for binary spreadsheet uploads.
 * Does NOT enable uploads or weaken `PROVENTA_AV_SCANNER_URL` checks.
 */
export function assertBinaryUploadAllowed(
  env: Record<string, string | undefined> = process.env
): void {
  const cfg = resolveMalwareScannerConfig(env);
  if (!cfg.scannerOperational) {
    const errDetail =
      cfg.configurationErrors.length > 0
        ? ` (${cfg.configurationErrors.join('; ')})`
        : '';
    throw new XlsxIngestionError(
      'BINARY_UPLOAD_BLOCKED_AV_UNCONFIGURED',
      `Binary XLSX upload blocked fail-closed: external malware scanner is not operational${errDetail}. Use plain-text CSV until PROVENTA_AV_SCANNER_URL is provisioned.`
    );
  }
}

export function assertSupportedSpreadsheetExtension(fileName: string): 'CSV' | 'XLSX' {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith('.xlsm') || lower.endsWith('.xlsb') || lower.endsWith('.xltm')) {
    throw new XlsxIngestionError(
      'MACRO_WORKBOOK_REJECTED',
      `Macro-enabled or binary Excel format is rejected for security: "${fileName}".`
    );
  }
  if (lower.endsWith('.xls')) {
    throw new XlsxIngestionError(
      'UNSUPPORTED_FILE_EXTENSION',
      'Legacy binary .xls files are not supported. Save as .csv or .xlsx.'
    );
  }
  if (lower.endsWith('.csv')) return 'CSV';
  if (lower.endsWith('.xlsx')) return 'XLSX';
  throw new XlsxIngestionError(
    'UNSUPPORTED_FILE_EXTENSION',
    `Unsupported spreadsheet extension for "${fileName}". Expected .csv or .xlsx.`
  );
}

function assertSafeXml(xml: string, entryName: string): void {
  if (/<!DOCTYPE\b|<!ENTITY\b/i.test(xml)) {
    throw new XlsxIngestionError(
      'XML_ENTITY_REJECTED',
      `Unsafe XML DOCTYPE/ENTITY declaration detected in "${entryName}".`
    );
  }
}

function unescapeXmlEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function columnLettersToIndex(letters: string): number {
  let col = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    const code = upper.charCodeAt(i);
    if (code < 65 || code > 90) return -1;
    col = col * 26 + (code - 64);
  }
  return col - 1;
}

function safeInflateZipEntry(raw: Buffer, method: number, entryName: string, remainingBudget: number): Buffer {
  const maxAllowed = Math.min(XLSX_MAX_ENTRY_DECOMPRESSED_BYTES, remainingBudget);
  if (maxAllowed <= 0) {
    throw new XlsxIngestionError(
      'ZIP_BOMB_LIMIT_EXCEEDED',
      `Decompressed archive budget exceeded (${XLSX_MAX_TOTAL_DECOMPRESSED_BYTES} bytes).`
    );
  }

  let output: Buffer;
  if (method === 0) {
    if (raw.length > maxAllowed) {
      throw new XlsxIngestionError(
        'ZIP_BOMB_LIMIT_EXCEEDED',
        `Uncompressed entry "${entryName}" exceeds allowed size limit.`
      );
    }
    output = raw;
  } else if (method === 8) {
    try {
      output = zlib.inflateRawSync(raw, { maxOutputLength: maxAllowed });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'ERR_BUFFER_TOO_LARGE') {
        throw new XlsxIngestionError(
          'ZIP_BOMB_LIMIT_EXCEEDED',
          `ZIP entry "${entryName}" expanded past safe limit (${maxAllowed} bytes).`
        );
      }
      throw new XlsxIngestionError(
        'INVALID_ZIP_ARCHIVE',
        `Corrupt deflate stream in XLSX entry "${entryName}".`
      );
    }
  } else {
    throw new XlsxIngestionError(
      'INVALID_ZIP_ARCHIVE',
      `Unsupported ZIP compression method (${method}) in "${entryName}".`
    );
  }

  if (raw.length > 0 && output.length / raw.length > XLSX_MAX_COMPRESSION_RATIO) {
    throw new XlsxIngestionError(
      'ZIP_BOMB_LIMIT_EXCEEDED',
      `Suspicious compression ratio detected in "${entryName}" (> ${XLSX_MAX_COMPRESSION_RATIO}:1).`
    );
  }
  return output;
}

function extractSafeOoxmlEntries(buffer: Buffer): Map<string, string> {
  if (!Buffer.isBuffer(buffer) || buffer.length < 22 || buffer.length > XLSX_MAX_UPLOAD_BYTES) {
    throw new XlsxIngestionError(
      'INVALID_FILE_SIZE',
      `XLSX file size must be between 22 bytes and ${XLSX_MAX_UPLOAD_BYTES} bytes.`
    );
  }
  if (buffer[0] !== 0x50 || buffer[1] !== 0x4b || buffer[2] !== 0x03 || buffer[3] !== 0x04) {
    throw new XlsxIngestionError('INVALID_ZIP_ARCHIVE', 'Invalid XLSX magic bytes (expected OOXML ZIP).');
  }

  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_558); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) {
    throw new XlsxIngestionError('INVALID_ZIP_ARCHIVE', 'Malformed XLSX archive (missing EOCD record).');
  }

  const cdTotal = buffer.readUInt16LE(eocd + 10);
  const cdOffset = buffer.readUInt32LE(eocd + 16);
  if (cdTotal === 0 || cdTotal > XLSX_MAX_ENTRIES) {
    throw new XlsxIngestionError(
      'ZIP_BOMB_LIMIT_EXCEEDED',
      `XLSX entry count (${cdTotal}) is outside allowed bounds (1..${XLSX_MAX_ENTRIES}).`
    );
  }

  const entries = new Map<string, string>();
  let totalDecompressed = 0;
  let ptr = cdOffset;

  for (let k = 0; k < cdTotal; k++) {
    if (ptr + 46 > buffer.length || buffer.readUInt32LE(ptr) !== 0x02014b50) {
      throw new XlsxIngestionError('INVALID_ZIP_ARCHIVE', 'Malformed XLSX central directory.');
    }
    const compMethod = buffer.readUInt16LE(ptr + 10);
    const compSize = buffer.readUInt32LE(ptr + 20);
    const nameLen = buffer.readUInt16LE(ptr + 28);
    const extraLen = buffer.readUInt16LE(ptr + 30);
    const commentLen = buffer.readUInt16LE(ptr + 32);
    const localOff = buffer.readUInt32LE(ptr + 42);
    if (ptr + 46 + nameLen + extraLen + commentLen > buffer.length) {
      throw new XlsxIngestionError('INVALID_ZIP_ARCHIVE', 'Truncated XLSX central directory entry.');
    }
    const name = buffer.subarray(ptr + 46, ptr + 46 + nameLen).toString('utf8');
    ptr += 46 + nameLen + extraLen + commentLen;

    // Reject path traversal & embedded macros inside ZIP entries
    const lowerName = name.toLowerCase();
    if (lowerName.includes('..') || name.startsWith('/') || name.includes('\\')) {
      throw new XlsxIngestionError('INVALID_ZIP_ARCHIVE', `Unsafe ZIP entry path rejected: "${name}".`);
    }
    if (lowerName.includes('vbaproject.bin') || lowerName.endsWith('.bin') && lowerName.includes('vba')) {
      throw new XlsxIngestionError(
        'MACRO_WORKBOOK_REJECTED',
        'Embedded VBA macro payload detected inside XLSX archive and rejected.'
      );
    }

    const isNeeded =
      lowerName === 'xl/workbook.xml' ||
      lowerName === 'xl/_rels/workbook.xml.rels' ||
      lowerName === 'xl/sharedstrings.xml' ||
      /^xl\/worksheets\/[^/]+\.xml$/i.test(name);
    if (!isNeeded) continue;

    if (localOff + 30 > buffer.length || buffer.readUInt32LE(localOff) !== 0x04034b50) {
      throw new XlsxIngestionError('INVALID_ZIP_ARCHIVE', `Invalid local file header for "${name}".`);
    }
    const lNameLen = buffer.readUInt16LE(localOff + 26);
    const lExtraLen = buffer.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    if (dataStart + compSize > buffer.length) {
      throw new XlsxIngestionError('INVALID_ZIP_ARCHIVE', `Truncated compressed payload for "${name}".`);
    }

    const rawSlice = buffer.subarray(dataStart, dataStart + compSize);
    const inflated = safeInflateZipEntry(
      rawSlice,
      compMethod,
      name,
      XLSX_MAX_TOTAL_DECOMPRESSED_BYTES - totalDecompressed
    );
    totalDecompressed += inflated.length;
    const xmlText = inflated.toString('utf8');
    assertSafeXml(xmlText, name);
    entries.set(name, xmlText);
  }

  return entries;
}

function parseSheets(entries: Map<string, string>): XlsxSheetInfo[] {
  const workbookXml = entries.get('xl/workbook.xml');
  const relsXml = entries.get('xl/_rels/workbook.xml.rels');
  const relMap = new Map<string, string>();

  if (relsXml) {
    const relRx = /<Relationship\b([^>]*?)\/?\s*>/gi;
    let m: RegExpExecArray | null;
    while ((m = relRx.exec(relsXml)) !== null) {
      const attrs = m[1];
      const id = attrs.match(/\bId=["']([^"']+)["']/i)?.[1];
      const target = attrs.match(/\bTarget=["']([^"']+)["']/i)?.[1];
      if (id && target) {
        const cleaned = target.replace(/^\/+/, '');
        relMap.set(id, cleaned.startsWith('xl/') ? cleaned : `xl/${cleaned}`);
      }
    }
  }

  const sheets: XlsxSheetInfo[] = [];
  if (workbookXml) {
    const sheetRx = /<sheet\b([^>]*?)\/?\s*>/gi;
    let m: RegExpExecArray | null;
    let idx = 1;
    while ((m = sheetRx.exec(workbookXml)) !== null) {
      const attrs = m[1];
      const name = unescapeXmlEntities(attrs.match(/\bname=["']([^"']+)["']/i)?.[1] ?? `Sheet${idx}`);
      const rId = attrs.match(/\br:id=["']([^"']+)["']/i)?.[1];
      const targetPath = (rId && relMap.get(rId)) || `xl/worksheets/sheet${idx}.xml`;
      if (entries.has(targetPath)) {
        sheets.push({ name, sheetIndex: idx, targetPath });
      }
      idx++;
    }
  }

  if (sheets.length === 0) {
    const fallback = [...entries.keys()].filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k)).sort();
    fallback.forEach((targetPath, i) => {
      sheets.push({ name: `Sheet${i + 1}`, sheetIndex: i + 1, targetPath });
    });
  }
  return sheets;
}

function parseSharedStrings(xml: string | undefined): string[] {
  if (!xml) return [];
  const strings: string[] = [];
  const siRx = /<si\b[^>]*>([\s\S]*?)<\/si>/gi;
  let siMatch: RegExpExecArray | null;
  while ((siMatch = siRx.exec(xml)) !== null) {
    const parts = [...siMatch[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/gi)].map((t) =>
      unescapeXmlEntities(t[1])
    );
    strings.push(parts.join('').trim());
  }
  return strings;
}

function parseWorksheetMatrix(sheetXml: string, sharedStrings: string[], maxDataRows: number): string[][] {
  const matrix: string[][] = [];
  const rowRx = /<row\b[^>]*>([\s\S]*?)<\/row>/gi;
  let rowMatch: RegExpExecArray | null;
  let maxWidth = 0;

  while ((rowMatch = rowRx.exec(sheetXml)) !== null) {
    const rowBody = rowMatch[1];
    const rowValues: string[] = [];
    const cellRx = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/gi;
    let cellMatch: RegExpExecArray | null;
    let nextFallbackCol = 0;

    while ((cellMatch = cellRx.exec(rowBody)) !== null) {
      const attrs = cellMatch[1];
      const body = cellMatch[2] ?? '';
      const ref = attrs.match(/\br=["']([A-Za-z]+)\d+["']/i)?.[1];
      const colIdx = ref ? columnLettersToIndex(ref) : nextFallbackCol;
      if (colIdx < 0) continue;
      if (colIdx >= XLSX_MAX_COLUMNS) {
        throw new XlsxIngestionError(
          'COLUMN_LIMIT_EXCEEDED',
          `Worksheet exceeds maximum allowed column count (${XLSX_MAX_COLUMNS}).`
        );
      }
      while (rowValues.length <= colIdx) rowValues.push('');
      nextFallbackCol = colIdx + 1;

      const cellType = attrs.match(/\bt=["']([^"']+)["']/i)?.[1] ?? '';
      let val = '';
      if (cellType === 'inlineStr') {
        val = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/gi)]
          .map((t) => unescapeXmlEntities(t[1]))
          .join('');
      } else if (cellType === 's') {
        const rawIdx = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i)?.[1]?.trim() ?? '';
        const idx = Number(rawIdx);
        val = Number.isInteger(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : '';
      } else if (cellType === 'b') {
        const rawBool = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i)?.[1]?.trim() ?? '';
        val = rawBool === '1' ? 'true' : rawBool === '0' ? 'false' : '';
      } else {
        const rawV = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i)?.[1] ?? '';
        val = unescapeXmlEntities(rawV);
      }

      rowValues[colIdx] = val.trim();
    }

    if (rowValues.some((v) => v.length > 0)) {
      if (matrix.length >= maxDataRows + 1) {
        throw new XlsxIngestionError(
          'ROW_LIMIT_EXCEEDED',
          `Worksheet exceeds maximum allowed data rows (${maxDataRows}). Split into smaller batches.`
        );
      }
      maxWidth = Math.max(maxWidth, rowValues.length);
      matrix.push(rowValues);
    }
  }

  for (const row of matrix) {
    while (row.length < maxWidth) row.push('');
  }
  return matrix;
}

/**
 * Parse a bounded OOXML `.xlsx` buffer into header-keyed row objects.
 * By default enforces `assertBinaryUploadAllowed` (fail-closed while AV is unconfigured).
 */
export function parseSafeXlsxBuffer(
  buffer: Buffer,
  options?: {
    fileName?: string;
    sheetName?: string;
    sheetIndex?: number; // 1-based
    maxDataRows?: number;
    /** Explicit internal bypass strictly for pre-scanned buffers / unit tests only. Never set from untrusted HTTP input. */
    skipAvGateForPreScannedBuffer?: boolean;
  }
): XlsxReadResult {
  if (options?.fileName) {
    const fmt = assertSupportedSpreadsheetExtension(options.fileName);
    if (fmt !== 'XLSX') {
      throw new XlsxIngestionError('UNSUPPORTED_FILE_EXTENSION', 'Expected an .xlsx workbook.');
    }
  }
  if (!options?.skipAvGateForPreScannedBuffer) {
    assertBinaryUploadAllowed();
  }

  const maxDataRows = Math.min(Math.max(1, options?.maxDataRows ?? XLSX_MAX_DATA_ROWS), XLSX_MAX_DATA_ROWS);
  const entries = extractSafeOoxmlEntries(buffer);
  const sheets = parseSheets(entries);
  if (sheets.length === 0) {
    throw new XlsxIngestionError('EMPTY_WORKBOOK', 'No worksheets found inside XLSX archive.');
  }

  let selected = sheets[0];
  if (options?.sheetName) {
    const found = sheets.find((s) => s.name.trim().toLowerCase() === options.sheetName!.trim().toLowerCase());
    if (!found) {
      throw new XlsxIngestionError(
        'SHEET_NOT_FOUND',
        `Sheet "${options.sheetName}" not found. Available sheets: ${sheets.map((s) => s.name).join(', ')}.`
      );
    }
    selected = found;
  } else if (options?.sheetIndex != null) {
    const found = sheets.find((s) => s.sheetIndex === options.sheetIndex);
    if (!found) {
      throw new XlsxIngestionError(
        'SHEET_NOT_FOUND',
        `Sheet index ${options.sheetIndex} not found. Available sheets: ${sheets.map((s) => s.name).join(', ')}.`
      );
    }
    selected = found;
  }

  const sheetXml = entries.get(selected.targetPath);
  if (!sheetXml) {
    throw new XlsxIngestionError('EMPTY_WORKBOOK', `Worksheet XML missing for "${selected.name}".`);
  }
  const sharedStrings = parseSharedStrings(entries.get('xl/sharedStrings.xml'));
  const matrix = parseWorksheetMatrix(sheetXml, sharedStrings, maxDataRows);
  if (matrix.length < 2) {
    return {
      sheetName: selected.name,
      availableSheets: sheets.map((s) => s.name),
      headers: matrix[0] ?? [],
      rows: [],
      totalDataRows: 0,
    };
  }

  const headers = matrix[0].map((h, i) => (h.trim() ? h.trim() : `COLUMN_${i + 1}`));
  const rows = matrix.slice(1).map((cols) => {
    const obj: Record<string, string> = {};
    for (let i = 0; i < headers.length; i++) {
      obj[headers[i]] = cols[i] ?? '';
    }
    return obj;
  });

  return {
    sheetName: selected.name,
    availableSheets: sheets.map((s) => s.name),
    headers,
    rows,
    totalDataRows: rows.length,
  };
}

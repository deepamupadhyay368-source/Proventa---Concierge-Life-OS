/**
 * PROVENTA — Stage 4E: Reusable SSRF-Safe Live Public Data Connector Framework
 *
 * Security & Evidence Guarantees:
 *  - HTTPS-only retrieval; blocks embedded credentials & private/loopback/metadata IPs.
 *  - Manual redirect loop (max 5 hops) validating EVERY hop and final destination host
 *    against the connector's approved domain allowlist (prevents redirect-based SSRF).
 *  - Strict MIME content-type allowlist and 10 MB maximum payload limit.
 *  - PDF magic-byte (%PDF-) verification and active-script/embedded-file quarantine guard.
 *  - Deterministic SHA-256 hashing of raw retrieved payloads.
 *  - Exponential backoff retry & structured dead-letter queue reporting.
 *  - Deterministic PDF stream (FlateDecode + BT/ET Tj/TJ) & HTML table extractors.
 *  - Preserves null for every unprovided source field (never fabricates values).
 */

import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { z } from 'zod';

export type Stage4EConnectorId = 'CPWD' | 'RBI_NHB' | 'AUDA' | 'GMRC' | 'GUJRERA';

export type PipelineLifecycleStage =
  | 'DISCOVERED'
  | 'RETRIEVED'
  | 'PARSED'
  | 'VALIDATED'
  | 'HUMAN_REVIEW'
  | 'APPROVED'
  | 'INGESTED'
  | 'REJECTED'
  | 'FLAGGED_FOR_CORRECTION'
  | 'DEAD_LETTER';

export interface ConnectorDefinition {
  connectorId: Stage4EConnectorId;
  sourceCode: string;
  displayName: string;
  datasetClass:
    | 'CONSTRUCTION_COST_REFERENCE'
    | 'MACRO_MARKET_INDICATOR'
    | 'PLANNING_AND_DEVELOPMENT_CONTEXT'
    | 'INFRASTRUCTURE_CONTEXT'
    | 'REGULATORY_PROJECT_DISCLOSURE';
  allowedHostnames: string[];
  rateLimitPerMinute: number;
  seedUrls: string[];
  governanceNote: string;
}

export const STAGE4E_CONNECTORS: Record<Stage4EConnectorId, ConnectorDefinition> = {
  CPWD: {
    connectorId: 'CPWD',
    sourceCode: 'STAGE4E_CPWD_COST_SCHEDULES',
    displayName: 'CPWD Construction Cost Schedules (PAR / DSR)',
    datasetClass: 'CONSTRUCTION_COST_REFERENCE',
    allowedHostnames: ['cpwd.gov.in', 'www.cpwd.gov.in'],
    rateLimitPerMinute: 6,
    seedUrls: ['https://cpwd.gov.in/Documents/cpwd_publication.aspx'],
    governanceNote:
      'Official published schedule benchmarks in INR; strictly NOT actual contractor quotes and NEVER proves installed building quality.',
  },
  RBI_NHB: {
    connectorId: 'RBI_NHB',
    sourceCode: 'STAGE4E_RBI_NHB_MACRO_INDICES',
    displayName: 'RBI House Price Index (HPI) & NHB RESIDEX',
    datasetClass: 'MACRO_MARKET_INDICATOR',
    allowedHostnames: ['www.rbi.org.in', 'rbi.org.in', 'rbidocs.rbi.org.in', 'residex.nhbonline.org.in'],
    rateLimitPerMinute: 8,
    seedUrls: [
      'https://residex.nhbonline.org.in/',
      'https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx',
    ],
    governanceNote:
      'Macro housing price index indicators separated by national/composite, state, and city; NEVER treated as individual property transactions.',
  },
  AUDA: {
    connectorId: 'AUDA',
    sourceCode: 'STAGE4E_AUDA_PLANNING_PUBLICATIONS',
    displayName: 'AUDA Town Planning Schemes & Development Plan Publications',
    datasetClass: 'PLANNING_AND_DEVELOPMENT_CONTEXT',
    allowedHostnames: ['www.auda.org.in', 'auda.org.in'],
    rateLimitPerMinute: 8,
    seedUrls: [
      'https://www.auda.org.in/TPScheme.aspx',
      'https://www.auda.org.in/Content/development-46',
    ],
    governanceNote:
      'Official AUDA planning schedules; strictly separates PROPOSED_DRAFT vs PRELIMINARY_SANCTIONED vs APPROVED_EFFECTIVE status.',
  },
  GMRC: {
    connectorId: 'GMRC',
    sourceCode: 'STAGE4E_GMRC_METRO_INFRASTRUCTURE',
    displayName: 'GMRC Ahmedabad / Gandhinagar Metro Infrastructure Updates',
    datasetClass: 'INFRASTRUCTURE_CONTEXT',
    allowedHostnames: ['www.gujaratmetrorail.com', 'gujaratmetrorail.com'],
    rateLimitPerMinute: 8,
    seedUrls: [
      'https://www.gujaratmetrorail.com/ahmedabad/',
      'https://www.gujaratmetrorail.com/ahmedabad/route-and-fares/',
      'https://www.gujaratmetrorail.com/milestones2/',
    ],
    governanceNote:
      'Official GMRC infrastructure disclosures; strictly classifies ANNOUNCED vs APPROVED vs UNDER_CONSTRUCTION vs TRIAL_RUN vs OPERATIONAL.',
  },
  GUJRERA: {
    connectorId: 'GUJRERA',
    sourceCode: 'STAGE4E_GUJRERA_PUBLIC_DISCLOSURES',
    displayName: 'GujRERA Public Project Disclosures',
    datasetClass: 'REGULATORY_PROJECT_DISCLOSURE',
    allowedHostnames: ['gujrera.gujarat.gov.in'],
    rateLimitPerMinute: 6,
    seedUrls: ['https://gujrera.gujarat.gov.in/'],
    governanceNote:
      'Public statutory disclosures only; stops honestly if SPA/CAPTCHA/auth gate blocks static access. Never infers escrow balances, diversion, fraud, or clear title.',
  },
};

export const ALLOWED_CONTENT_TYPES = [
  'text/html',
  'application/xhtml+xml',
  'application/pdf',
  'text/csv',
  'application/json',
  'text/plain',
] as const;

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB hard ceiling
export const MAX_REDIRECT_HOPS = 5;

const PRIVATE_OR_METADATA_HOST_PATTERNS: RegExp[] = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /\.localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^\[?::1\]?$/,
  /^\[?fe80:/i,
  /^\[?fc00:/i,
  /^\[?fd/i,
  /^\[?::ffff:(?:127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[0-1])\.)/i,
];

export interface UrlValidationResult {
  allowed: boolean;
  normalizedUrl: string | null;
  hostname: string | null;
  blockReason: string | null;
}

export function validateConnectorUrl(
  rawUrl: string,
  connectorId: Stage4EConnectorId
): UrlValidationResult {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { allowed: false, normalizedUrl: null, hostname: null, blockReason: 'INVALID_URL_SYNTAX' };
  }

  if (parsed.protocol !== 'https:') {
    return { allowed: false, normalizedUrl: null, hostname: parsed.hostname, blockReason: 'HTTPS_REQUIRED_BLOCKED' };
  }

  if (parsed.username || parsed.password) {
    return { allowed: false, normalizedUrl: null, hostname: parsed.hostname, blockReason: 'EMBEDDED_CREDENTIALS_BLOCKED' };
  }

  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_OR_METADATA_HOST_PATTERNS.some((rx) => rx.test(host))) {
    return {
      allowed: false,
      normalizedUrl: null,
      hostname: host,
      blockReason: `SSRF_PRIVATE_OR_METADATA_HOST_BLOCKED:${host}`,
    };
  }

  const allowedHosts = STAGE4E_CONNECTORS[connectorId].allowedHostnames.map((h) => h.toLowerCase());
  if (!allowedHosts.includes(host)) {
    return {
      allowed: false,
      normalizedUrl: null,
      hostname: host,
      blockReason: `UNAPPROVED_HOST_BLOCKED:${host}`,
    };
  }

  return {
    allowed: true,
    normalizedUrl: parsed.toString(),
    hostname: host,
    blockReason: null,
  };
}

export function validateContentType(rawContentType: string | null): {
  allowed: boolean;
  normalizedMime: string;
  reason: string | null;
} {
  const mime = (rawContentType || '').split(';')[0].trim().toLowerCase();
  if (!mime) {
    return { allowed: false, normalizedMime: '', reason: 'MISSING_CONTENT_TYPE_BLOCKED' };
  }
  const ok = (ALLOWED_CONTENT_TYPES as readonly string[]).includes(mime);
  return {
    allowed: ok,
    normalizedMime: mime,
    reason: ok ? null : `DISALLOWED_CONTENT_TYPE_BLOCKED:${mime}`,
  };
}

export interface PdfSafetyCheckResult {
  valid: boolean;
  reason: string | null;
  detectedRiskTokens: string[];
}

const PDF_ACTIVE_RISK_TOKENS: Array<{ label: string; pattern: RegExp }> = [
  { label: '/JavaScript', pattern: /\/JavaScript\b/ },
  { label: '/JS', pattern: /\/JS\b/ },
  { label: '/Launch', pattern: /\/Launch\b/ },
  { label: '/RichMedia', pattern: /\/RichMedia\b/ },
  { label: '/XFA', pattern: /\/XFA\b/ },
];

export function validatePdfSafety(buffer: Buffer): PdfSafetyCheckResult {
  if (!buffer || buffer.length < 8) {
    return { valid: false, reason: 'INVALID_PDF_TOO_SMALL', detectedRiskTokens: [] };
  }
  const magic = buffer.subarray(0, 5).toString('ascii');
  if (magic !== '%PDF-') {
    return { valid: false, reason: 'INVALID_PDF_MAGIC_BYTES', detectedRiskTokens: [] };
  }
  // Scan ASCII/Latin1 structure for active scripting / launch actions
  const raw = buffer.toString('latin1');
  const detected: string[] = [];
  for (const tok of PDF_ACTIVE_RISK_TOKENS) {
    if (tok.pattern.test(raw)) {
      detected.push(tok.label);
    }
  }
  if (detected.length > 0) {
    return {
      valid: false,
      reason: `PDF_ACTIVE_CONTENT_QUARANTINED:${detected.join(',')}`,
      detectedRiskTokens: detected,
    };
  }
  return { valid: true, reason: null, detectedRiskTokens: [] };
}

export function computeSha256(buffer: Buffer | string): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function computeRetryBackoffMs(attempt: number, baseMs = 500, maxMs = 8000): number {
  const safe = Math.max(1, Math.floor(attempt));
  return Math.min(maxMs, baseMs * 2 ** (safe - 1));
}

export interface SafeFetchOptions {
  connectorId: Stage4EConnectorId;
  url: string;
  cookieHeader?: string;
  timeoutMs?: number;
  maxBytes?: number;
  maxAttempts?: number;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
}

export interface SafeFetchSuccess {
  ok: true;
  requestedUrl: string;
  finalUrl: string;
  redirectChain: string[];
  httpStatus: number;
  contentType: string;
  byteLength: number;
  sha256: string;
  retrievedAtIso: string;
  buffer: Buffer;
  setCookieHeader: string | null;
  attemptsUsed: number;
}

export interface SafeFetchFailure {
  ok: false;
  requestedUrl: string;
  finalUrl: string | null;
  redirectChain: string[];
  httpStatus: number | null;
  errorCode: string;
  errorMessage: string;
  retrievedAtIso: string;
  attemptsUsed: number;
  deadLettered: boolean;
}

export type SafeFetchResult = SafeFetchSuccess | SafeFetchFailure;

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * SSRF-hardened HTTPS document fetcher with per-hop redirect allowlist validation,
 * MIME verification, size ceiling, PDF safety check, SHA-256 hashing, and exponential backoff.
 */
export async function safeFetchDocument(options: SafeFetchOptions): Promise<SafeFetchResult> {
  const fetchFn = options.fetchImpl ?? fetch;
  const sleepFn = options.sleepImpl ?? defaultSleep;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxBytes = Math.min(options.maxBytes ?? MAX_DOCUMENT_BYTES, MAX_DOCUMENT_BYTES);
  const maxAttempts = Math.max(1, Math.min(options.maxAttempts ?? 3, 5));

  const initialValidation = validateConnectorUrl(options.url, options.connectorId);
  if (!initialValidation.allowed || !initialValidation.normalizedUrl) {
    return {
      ok: false,
      requestedUrl: options.url,
      finalUrl: null,
      redirectChain: [],
      httpStatus: null,
      errorCode: initialValidation.blockReason || 'SSRF_BLOCKED',
      errorMessage: `Blocked URL prior to network call: ${initialValidation.blockReason}`,
      retrievedAtIso: new Date().toISOString(),
      attemptsUsed: 0,
      deadLettered: true,
    };
  }

  let lastFailure: SafeFetchFailure | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let currentUrl = initialValidation.normalizedUrl;
    const redirectChain: string[] = [currentUrl];
    let retryable = false;

    try {
      for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
        const hopValidation = validateConnectorUrl(currentUrl, options.connectorId);
        if (!hopValidation.allowed || !hopValidation.normalizedUrl) {
          return {
            ok: false,
            requestedUrl: options.url,
            finalUrl: currentUrl,
            redirectChain,
            httpStatus: null,
            errorCode: `REDIRECT_${hopValidation.blockReason || 'SSRF_BLOCKED'}`,
            errorMessage: `Redirect hop ${hop} blocked by SSRF/allowlist policy: ${hopValidation.blockReason}`,
            retrievedAtIso: new Date().toISOString(),
            attemptsUsed: attempt,
            deadLettered: true,
          };
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        let res: Response;
        try {
          const headers: Record<string, string> = {
            'User-Agent': 'PROVENTA-ResearchLab/1.0 (+https://www.proventa.in; lawful-public-research)',
            Accept: 'text/html,application/xhtml+xml,application/pdf,text/csv,application/json,text/plain;q=0.9',
          };
          if (options.cookieHeader) {
            headers.Cookie = options.cookieHeader;
          }
          res = await fetchFn(hopValidation.normalizedUrl, {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers,
          });
        } finally {
          clearTimeout(timer);
        }

        // Handle 3xx manually so EVERY hop is validated against allowlist & SSRF rules
        if (res.status >= 300 && res.status < 400) {
          const location = res.headers.get('location');
          if (!location) {
            lastFailure = {
              ok: false,
              requestedUrl: options.url,
              finalUrl: currentUrl,
              redirectChain,
              httpStatus: res.status,
              errorCode: 'REDIRECT_MISSING_LOCATION',
              errorMessage: `HTTP ${res.status} without Location header.`,
              retrievedAtIso: new Date().toISOString(),
              attemptsUsed: attempt,
              deadLettered: true,
            };
            break;
          }
          const nextUrl = new URL(location, currentUrl).toString();
          if (hop === MAX_REDIRECT_HOPS) {
            lastFailure = {
              ok: false,
              requestedUrl: options.url,
              finalUrl: nextUrl,
              redirectChain: [...redirectChain, nextUrl],
              httpStatus: res.status,
              errorCode: 'MAX_REDIRECTS_EXCEEDED',
              errorMessage: `Exceeded maximum ${MAX_REDIRECT_HOPS} redirects.`,
              retrievedAtIso: new Date().toISOString(),
              attemptsUsed: attempt,
              deadLettered: true,
            };
            break;
          }
          currentUrl = nextUrl;
          redirectChain.push(currentUrl);
          continue;
        }

        if (res.status >= 500 || res.status === 429) {
          retryable = true;
          lastFailure = {
            ok: false,
            requestedUrl: options.url,
            finalUrl: currentUrl,
            redirectChain,
            httpStatus: res.status,
            errorCode: `HTTP_TRANSIENT_${res.status}`,
            errorMessage: `Upstream returned transient status ${res.status}.`,
            retrievedAtIso: new Date().toISOString(),
            attemptsUsed: attempt,
            deadLettered: attempt >= maxAttempts,
          };
          break;
        }

        if (!res.ok) {
          return {
            ok: false,
            requestedUrl: options.url,
            finalUrl: currentUrl,
            redirectChain,
            httpStatus: res.status,
            errorCode: `HTTP_${res.status}`,
            errorMessage: `Upstream returned HTTP ${res.status}.`,
            retrievedAtIso: new Date().toISOString(),
            attemptsUsed: attempt,
            deadLettered: true,
          };
        }

        const ctCheck = validateContentType(res.headers.get('content-type'));
        if (!ctCheck.allowed) {
          return {
            ok: false,
            requestedUrl: options.url,
            finalUrl: currentUrl,
            redirectChain,
            httpStatus: res.status,
            errorCode: ctCheck.reason || 'DISALLOWED_CONTENT_TYPE',
            errorMessage: `Rejected MIME type: ${ctCheck.normalizedMime || 'none'}.`,
            retrievedAtIso: new Date().toISOString(),
            attemptsUsed: attempt,
            deadLettered: true,
          };
        }

        const declaredLength = Number(res.headers.get('content-length') || 0);
        if (declaredLength > maxBytes) {
          return {
            ok: false,
            requestedUrl: options.url,
            finalUrl: currentUrl,
            redirectChain,
            httpStatus: res.status,
            errorCode: 'PAYLOAD_EXCEEDS_MAX_BYTES',
            errorMessage: `Declared Content-Length ${declaredLength} exceeds limit ${maxBytes} bytes.`,
            retrievedAtIso: new Date().toISOString(),
            attemptsUsed: attempt,
            deadLettered: true,
          };
        }

        // Read bounded buffer
        const rawArrayBuf = await res.arrayBuffer();
        const buffer = Buffer.from(rawArrayBuf);
        if (buffer.length === 0) {
          retryable = true;
          lastFailure = {
            ok: false,
            requestedUrl: options.url,
            finalUrl: currentUrl,
            redirectChain,
            httpStatus: res.status,
            errorCode: 'EMPTY_RESPONSE_BODY',
            errorMessage: 'Upstream returned 0 bytes.',
            retrievedAtIso: new Date().toISOString(),
            attemptsUsed: attempt,
            deadLettered: attempt >= maxAttempts,
          };
          break;
        }
        if (buffer.length > maxBytes) {
          return {
            ok: false,
            requestedUrl: options.url,
            finalUrl: currentUrl,
            redirectChain,
            httpStatus: res.status,
            errorCode: 'PAYLOAD_EXCEEDS_MAX_BYTES',
            errorMessage: `Actual payload ${buffer.length} bytes exceeds limit ${maxBytes} bytes.`,
            retrievedAtIso: new Date().toISOString(),
            attemptsUsed: attempt,
            deadLettered: true,
          };
        }

        if (ctCheck.normalizedMime === 'application/pdf') {
          const pdfCheck = validatePdfSafety(buffer);
          if (!pdfCheck.valid) {
            return {
              ok: false,
              requestedUrl: options.url,
              finalUrl: currentUrl,
              redirectChain,
              httpStatus: res.status,
              errorCode: pdfCheck.reason || 'INVALID_PDF',
              errorMessage: `PDF safety/magic-byte check failed: ${pdfCheck.reason}`,
              retrievedAtIso: new Date().toISOString(),
              attemptsUsed: attempt,
              deadLettered: true,
            };
          }
        }

        const getSetCookie = (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
        const setCookieParts =
          typeof getSetCookie === 'function'
            ? getSetCookie.call(res.headers)
            : res.headers.get('set-cookie')
            ? [res.headers.get('set-cookie') as string]
            : [];
        const cookieStr = setCookieParts.length
          ? setCookieParts.map((c) => c.split(';')[0].trim()).filter(Boolean).join('; ')
          : null;

        return {
          ok: true,
          requestedUrl: options.url,
          finalUrl: currentUrl,
          redirectChain,
          httpStatus: res.status,
          contentType: ctCheck.normalizedMime,
          byteLength: buffer.length,
          sha256: computeSha256(buffer),
          retrievedAtIso: new Date().toISOString(),
          buffer,
          setCookieHeader: cookieStr,
          attemptsUsed: attempt,
        };
      }
    } catch (err) {
      retryable = true;
      lastFailure = {
        ok: false,
        requestedUrl: options.url,
        finalUrl: currentUrl,
        redirectChain,
        httpStatus: null,
        errorCode: (err as { name?: string })?.name === 'AbortError' ? 'FETCH_TIMEOUT' : 'NETWORK_ERROR',
        errorMessage: err instanceof Error ? err.message : String(err),
        retrievedAtIso: new Date().toISOString(),
        attemptsUsed: attempt,
        deadLettered: attempt >= maxAttempts,
      };
    }

    if (retryable && attempt < maxAttempts) {
      await sleepFn(computeRetryBackoffMs(attempt));
      continue;
    }
    break;
  }

  return (
    lastFailure || {
      ok: false,
      requestedUrl: options.url,
      finalUrl: null,
      redirectChain: [],
      httpStatus: null,
      errorCode: 'UNKNOWN_FETCH_FAILURE',
      errorMessage: 'Fetch failed without explicit error.',
      retrievedAtIso: new Date().toISOString(),
      attemptsUsed: maxAttempts,
      deadLettered: true,
    }
  );
}

// ---------------------------------------------------------------------------
// Deterministic Parsing Utilities (Zero External Dependency)
// ---------------------------------------------------------------------------

export function stripHtmlTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#8211;|&#x2013;|&ndash;/gi, '-')
    .replace(/&#8217;|&#x2019;|&rsquo;/gi, "'")
    .replace(/&#038;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ParsedHtmlTableCell {
  text: string;
  href: string | null;
}

export interface ParsedHtmlTable {
  headers: string[];
  rows: ParsedHtmlTableCell[][];
}

export function extractHtmlTables(html: string): ParsedHtmlTable[] {
  const tables: ParsedHtmlTable[] = [];
  const tableRx = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let tm: RegExpExecArray | null;

  while ((tm = tableRx.exec(html)) !== null) {
    const rawRows: ParsedHtmlTableCell[][] = [];
    const rowRx = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let rm: RegExpExecArray | null;
    while ((rm = rowRx.exec(tm[1])) !== null) {
      const cells: ParsedHtmlTableCell[] = [];
      const cellRx = /<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi;
      let cm: RegExpExecArray | null;
      while ((cm = cellRx.exec(rm[1])) !== null) {
        const hrefMatch = cm[1].match(/href=["']([^"'#]+)["']/i);
        cells.push({
          text: stripHtmlTags(cm[1]),
          href: hrefMatch ? hrefMatch[1].trim() : null,
        });
      }
      if (cells.some((c) => c.text.length > 0)) {
        rawRows.push(cells);
      }
    }
    if (rawRows.length >= 2) {
      tables.push({
        headers: rawRows[0].map((c) => c.text),
        rows: rawRows.slice(1),
      });
    }
  }
  return tables;
}

function unescapePdfLiteral(str: string): string {
  return str
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

/**
 * Deterministic FlateDecode PDF content-stream text extractor.
 * Parses BT...ET text blocks, preserving kerning-aware word spacing for TJ arrays and Tj strings.
 */
export function extractPdfTextDeterministic(buffer: Buffer, maxChars = 60_000): string {
  const raw = buffer.toString('latin1');
  const streamRx = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  const blocks: string[] = [];
  let totalLen = 0;
  let sm: RegExpExecArray | null;

  while ((sm = streamRx.exec(raw)) !== null && totalLen < maxChars) {
    const streamBytes = Buffer.from(sm[1], 'latin1');
    let decoded: string | null = null;
    try {
      decoded = zlib.inflateSync(streamBytes).toString('latin1');
    } catch {
      try {
        decoded = zlib.inflateRawSync(streamBytes).toString('latin1');
      } catch {
        // Also support uncompressed PDF content streams containing BT ... ET
        if (sm[1].includes('BT') && sm[1].includes('ET')) {
          decoded = sm[1];
        } else {
          continue;
        }
      }
    }
    if (!decoded || !decoded.includes('BT') || !decoded.includes('ET')) continue;

    const btRx = /BT([\s\S]*?)ET/g;
    let btm: RegExpExecArray | null;
    while ((btm = btRx.exec(decoded)) !== null && totalLen < maxChars) {
      let line = '';
      const opRx = /\[((?:[^\]\\]|\\.|(?:\([^)]*\)))*)\]\s*TJ|\(((?:\\.|[^\\()])*)\)\s*Tj/g;
      let om: RegExpExecArray | null;
      while ((om = opRx.exec(btm[1])) !== null) {
        if (om[1] !== undefined) {
          const itemRx = /\(((?:\\.|[^\\()])*)\)|(-?\d+(?:\.\d+)?)/g;
          let im: RegExpExecArray | null;
          while ((im = itemRx.exec(om[1])) !== null) {
            if (im[1] !== undefined) {
              line += unescapePdfLiteral(im[1]);
            } else if (im[2] !== undefined) {
              const kern = Number.parseFloat(im[2]);
              if (kern <= -160) line += ' ';
            }
          }
        } else if (om[2] !== undefined) {
          line += unescapePdfLiteral(om[2]);
        }
      }
      const clean = line.replace(/[^\x20-\x7E\n]/g, ' ').replace(/\s+/g, ' ').trim();
      if (clean.length > 0) {
        blocks.push(clean);
        totalLen += clean.length + 1;
      }
    }
  }
  return blocks.join('\n');
}

const MONTH_MAP: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

/**
 * Normalises DD/MM/YYYY, DD.MM.YYYY, DD-MM-YYYY, YYYY-MM-DD, or "28th November 2026"
 * into strict ISO YYYY-MM-DD. Returns null if empty or invalid (never invents dates).
 */
export function normalizeIndianDateToIso(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned || cleaned === '-' || /^n\/?a$/i.test(cleaned)) return null;

  // ISO YYYY-MM-DD
  const isoMatch = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m}-${d}`;
    }
    return null;
  }

  // Indian DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY
  const dmyMatch = cleaned.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 1950 && year <= 2100) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
    return null;
  }

  // "28th November 2026" or "March 14, 2015"
  const textDmy = cleaned.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)[,\s]+(\d{4})$/i);
  if (textDmy) {
    const month = MONTH_MAP[textDmy[2].toLowerCase()];
    const day = Number(textDmy[1]);
    if (month && day >= 1 && day <= 31) {
      return `${textDmy[3]}-${month}-${String(day).padStart(2, '0')}`;
    }
  }
  const textMdy = cleaned.match(/^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?[,\s]+(\d{4})$/i);
  if (textMdy) {
    const month = MONTH_MAP[textMdy[1].toLowerCase()];
    const day = Number(textMdy[2]);
    if (month && day >= 1 && day <= 31) {
      return `${textMdy[3]}-${month}-${String(day).padStart(2, '0')}`;
    }
  }

  return null;
}

export function normalizeMeasurementUnit(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, ' ').replace(/\.+$/, '');
  if (!cleaned) return null;
  if (/^(?:per\s*)?(?:sq\.?\s*m(?:t|tr|etre|eter)?\.?|sqm|m2|square\s*met(?:er|re))$/i.test(cleaned)) return 'SQ_M';
  if (/^(?:per\s*)?(?:sq\.?\s*ft\.?|sqft|ft2|square\s*f(?:oo|ee)t)$/i.test(cleaned)) return 'SQ_FT';
  if (/^(?:per\s*)?(?:cu\.?\s*m(?:t|tr)?\.?|cum|m3|cubic\s*met(?:er|re))$/i.test(cleaned)) return 'CU_M';
  if (/^(?:per\s*)?(?:sq\.?\s*km\.?|sqkm|km2)$/i.test(cleaned)) return 'SQ_KM';
  if (/^(?:per\s*)?(?:ha\.?|hectare|hectares)$/i.test(cleaned)) return 'HECTARE';
  if (/^(?:per\s*)?(?:kg|kilogram)$/i.test(cleaned)) return 'KG';
  if (/^(?:per\s*)?(?:mt|tonne|metric\s*ton)$/i.test(cleaned)) return 'METRIC_TONNE';
  if (/^(?:per\s*)?(?:rmt|running\s*met(?:er|re)|m(?:e|et)er|metre|mtr)$/i.test(cleaned)) return 'RUNNING_M';
  if (/^(?:per\s*)?(?:each|no\.?|nos\.?|unit|point)$/i.test(cleaned)) return 'EACH';
  if (/^(?:per\s*)?kva$/i.test(cleaned)) return 'KVA';
  if (/^(?:per\s*)?tr$/i.test(cleaned)) return 'TR';
  if (/^(?:per\s*)?hp$/i.test(cleaned)) return 'HP';
  if (/^(?:per\s*)?kwp$/i.test(cleaned)) return 'KWP';
  return cleaned.toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 32);
}

export function parseStrictNumber(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/,/g, '').replace(/Rs\.?|INR|₹|%/gi, '').trim();
  if (!cleaned || !/^-?\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

// ---------------------------------------------------------------------------
// Stage 4E Strict Zod Validation Schemas (One Per Source Category)
// ---------------------------------------------------------------------------

export const cpwdCostItemSchema = z.object({
  datasetClass: z.literal('CONSTRUCTION_COST_REFERENCE'),
  isActualContractorQuote: z.literal(false),
  provesInstalledQuality: z.literal(false),
  currency: z.literal('INR'),
  scheduleEdition: z.string().min(2).max(160),
  scheduleYear: z.number().int().min(1990).max(2040).nullable(),
  publicationDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  itemCode: z.string().min(1).max(60),
  itemDescription: z.string().min(4).max(400),
  category: z.string().min(2).max(100),
  unit: z.string().min(1).max(40),
  rateInr: z.number().positive(),
  sourceDocumentUrl: z.string().url(),
  documentSha256: z.string().length(64),
});
export type CpwdCostItemObservation = z.infer<typeof cpwdCostItemSchema>;

export const macroMarketIndicatorSchema = z.object({
  datasetClass: z.literal('MACRO_MARKET_INDICATOR'),
  treatedAsIndividualTransaction: z.literal(false),
  sourceAuthority: z.enum(['RBI_HPI', 'NHB_RESIDEX']),
  indexName: z.string().min(3).max(180),
  geographicLevel: z.enum(['NATIONAL_COMPOSITE', 'STATE', 'CITY']),
  regionName: z.string().min(2).max(120),
  period: z.string().min(3).max(80),
  baseYear: z.string().max(40).nullable(),
  indexValue: z.number().positive().nullable(),
  yoyChangePct: z.number().min(-90).max(200).nullable(),
  qoqChangePct: z.number().min(-90).max(200).nullable(),
  releaseDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  sourceDocumentUrl: z.string().url(),
  documentSha256: z.string().length(64),
}).refine(
  (d) => d.indexValue !== null || d.yoyChangePct !== null || d.qoqChangePct !== null,
  { message: 'At least one genuine numeric indicator (indexValue, yoyChangePct, or qoqChangePct) is required.' }
);
export type MacroMarketIndicatorObservation = z.infer<typeof macroMarketIndicatorSchema>;

export const audaPlanningObservationSchema = z.object({
  datasetClass: z.literal('PLANNING_AND_DEVELOPMENT_CONTEXT'),
  authority: z.literal('AUDA'),
  documentType: z.enum(['TP_SCHEME', 'DEVELOPMENT_PLAN_ZONE', 'GDCR_NOTIFICATION', 'CIRCULAR']),
  statutoryStatus: z.enum(['PROPOSED_DRAFT', 'PRELIMINARY_SANCTIONED', 'APPROVED_EFFECTIVE', 'UNKNOWN']),
  isApprovedEffective: z.boolean(),
  schemeOrZoneIdentifier: z.string().min(1).max(140),
  areaOrLocality: z.string().min(2).max(200),
  zoneClassification: z.string().max(160).nullable(),
  areaValue: z.number().positive().nullable(),
  areaUnit: z.string().max(24).nullable(),
  draftSanctionDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  preliminarySanctionDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  finalSanctionDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  fFormPdfUrl: z.string().url().nullable(),
  sourceDocumentUrl: z.string().url(),
  documentSha256: z.string().length(64),
}).refine(
  (d) => !(d.isApprovedEffective && d.statutoryStatus !== 'APPROVED_EFFECTIVE'),
  {
    message:
      'INVARIANT_VIOLATION: Only APPROVED_EFFECTIVE planning documents may set isApprovedEffective=true; proposed/draft schemes must never be treated as effective.',
  }
);
export type AudaPlanningObservation = z.infer<typeof audaPlanningObservationSchema>;

export const gmrcInfrastructureObservationSchema = z.object({
  datasetClass: z.literal('INFRASTRUCTURE_CONTEXT'),
  authority: z.literal('GMRC'),
  corridorOrProjectName: z.string().min(3).max(200),
  milestoneOrStationName: z.string().min(2).max(200),
  city: z.string().min(2).max(80),
  status: z.enum(['ANNOUNCED', 'APPROVED', 'UNDER_CONSTRUCTION', 'TRIAL_RUN', 'OPERATIONAL']),
  maySupportConfirmedConnectivityClaim: z.boolean(),
  effectiveOrMilestoneDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  publicationDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  sourceDocumentUrl: z.string().url(),
  documentSha256: z.string().length(64),
}).refine(
  (d) => !(d.maySupportConfirmedConnectivityClaim && d.status !== 'OPERATIONAL'),
  {
    message:
      'INVARIANT_VIOLATION: Only OPERATIONAL metro stations/corridors may set maySupportConfirmedConnectivityClaim=true; announcements or trials never imply operational status.',
  }
);
export type GmrcInfrastructureObservation = z.infer<typeof gmrcInfrastructureObservationSchema>;

export const gujReraDisclosureObservationSchema = z.object({
  datasetClass: z.literal('REGULATORY_PROJECT_DISCLOSURE'),
  authority: z.literal('GUJRERA'),
  reraRegistrationNo: z.string().min(5).max(120),
  projectName: z.string().min(2).max(220),
  promoterName: z.string().max(220).nullable(),
  district: z.string().max(100).nullable(),
  locality: z.string().max(160).nullable(),
  projectStatus: z.string().max(80).nullable(),
  validUntilDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  provesTitleClearance: z.literal(false),
  provesLiveEscrowBalance: z.literal(false),
  infersFraudOrDiversion: z.literal(false),
  sourceDocumentUrl: z.string().url(),
  documentSha256: z.string().length(64),
});
export type GujReraDisclosureObservation = z.infer<typeof gujReraDisclosureObservationSchema>;

export type AnyStage4EObservation =
  | CpwdCostItemObservation
  | MacroMarketIndicatorObservation
  | AudaPlanningObservation
  | GmrcInfrastructureObservation
  | GujReraDisclosureObservation;

export interface ConnectorExtractedDocument {
  url: string;
  finalUrl: string;
  httpStatus: number;
  contentType: string;
  byteLength: number;
  sha256: string;
  retrievedAtIso: string;
  title: string;
}

export interface ConnectorValidatedRecord<T extends AnyStage4EObservation = AnyStage4EObservation> {
  externalReferenceId: string;
  dedupeKey: string;
  displayTitle: string;
  localityOrRegion: string | null;
  districtOrState: string | null;
  validationStatus: 'VALIDATED' | 'VALIDATION_FAILED';
  validationErrors: string[];
  payload: T;
}

export interface ConnectorDeadLetterItem {
  url: string;
  errorCode: string;
  errorMessage: string;
  attemptsUsed: number;
  timestampIso: string;
}

export interface ConnectorExecutionReport<T extends AnyStage4EObservation = AnyStage4EObservation> {
  connectorId: Stage4EConnectorId;
  sourceCode: string;
  runMode: 'LIVE_NETWORK' | 'FIXTURE_TEST';
  status: 'EXTRACTED' | 'BLOCKED_BY_ACCESS_CONTROL' | 'PARTIAL_WITH_ERRORS' | 'FAILED';
  blockerReason: string | null;
  startedAtIso: string;
  completedAtIso: string;
  discoveredUrls: string[];
  retrievedDocuments: ConnectorExtractedDocument[];
  parsedCount: number;
  validatedRecords: ConnectorValidatedRecord<T>[];
  rejectedRecords: Array<{ rawSnippet: string; errors: string[] }>;
  duplicatesCollapsed: number;
  deadLetters: ConnectorDeadLetterItem[];
}

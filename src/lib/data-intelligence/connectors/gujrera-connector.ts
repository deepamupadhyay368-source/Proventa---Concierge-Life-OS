/**
 * PROVENTA — Stage 4E Connector E: GujRERA Public Project Disclosures
 *
 * Strictly obeys lawful public-access boundaries:
 *  - Accesses ONLY genuinely public non-CAPTCHA static pages/documents on gujrera.gujarat.gov.in.
 *  - If automated static retrieval encounters a CAPTCHA, auth wall, anti-bot challenge, or
 *    interactive client-only SPA shell with zero static public project tables/documents,
 *    records the source HONESTLY as BLOCKED_BY_ACCESS_CONTROL and stops immediately without bypass
 *    and without probing undocumented internal APIs.
 *  - Never infers escrow diversion, fraud, title clearance, or live bank balances.
 */

import {
  STAGE4E_CONNECTORS,
  computeSha256,
  extractHtmlTables,
  gujReraDisclosureObservationSchema,
  normalizeIndianDateToIso,
  safeFetchDocument,
  stripHtmlTags,
  type ConnectorDeadLetterItem,
  type ConnectorExecutionReport,
  type ConnectorExtractedDocument,
  type ConnectorValidatedRecord,
  type GujReraDisclosureObservation,
} from './connector-framework';

export interface GujReraAccessCheckResult {
  blocked: boolean;
  reason: string | null;
}

export function detectGujReraAccessBlocker(html: string): GujReraAccessCheckResult {
  if (/(recaptcha|hcaptcha|g-recaptcha|captcha|turnstile|cf-challenge)/i.test(html)) {
    return {
      blocked: true,
      reason: 'BLOCKED_CAPTCHA_OR_ANTIBOT_GATE: GujRERA page contains CAPTCHA or anti-bot verification; automated bypass is strictly prohibited.',
    };
  }
  if (/(login\s+required|sign\s+in\s+to\s+continue|access\s+denied|forbidden)/i.test(html) && html.length < 10_000) {
    return {
      blocked: true,
      reason: 'BLOCKED_AUTH_GATE: GujRERA page requires authenticated access.',
    };
  }
  const plainText = stripHtmlTags(html);
  const isClientOnlySpaShell = /<app-root\b/i.test(html) && plainText.length < 500 && !/<table\b/i.test(html);
  if (isClientOnlySpaShell) {
    return {
      blocked: true,
      reason:
        'BLOCKED_CLIENT_ONLY_SPA_NO_STATIC_DISCLOSURES: https://gujrera.gujarat.gov.in/ serves a 2 KB Angular SPA shell (<app-root>) with zero static HTML/PDF/CSV project disclosures and no documented public open-data API. Per Stage 4E policy, PROVENTA stops honestly without probing undocumented endpoints or bypassing interactive portal controls.',
    };
  }
  return { blocked: false, reason: null };
}

export interface ParsedGujReraResult {
  parsedCount: number;
  validatedRecords: ConnectorValidatedRecord<GujReraDisclosureObservation>[];
  rejectedRecords: Array<{ rawSnippet: string; errors: string[] }>;
  duplicatesCollapsed: number;
}

/**
 * Pure deterministic parser for genuinely public GujRERA HTML project disclosure tables.
 * Preserves null for missing fields and enforces compile-time + Zod invariants:
 *   provesTitleClearance: false, provesLiveEscrowBalance: false, infersFraudOrDiversion: false.
 */
export function parseGujReraPublicDisclosureHtml(params: {
  html: string;
  sourceDocumentUrl: string;
  documentSha256: string;
  maxRecords?: number;
}): ParsedGujReraResult {
  const maxRecords = params.maxRecords ?? 30;
  const tables = extractHtmlTables(params.html);
  const validatedRecords: ConnectorValidatedRecord<GujReraDisclosureObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  const seenKeys = new Set<string>();
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  for (const table of tables) {
    const hdr = table.headers.map((h) => h.toLowerCase());
    const reraCol = hdr.findIndex((h) => /rera|registration\s*no|reg\.?\s*no/i.test(h));
    const nameCol = hdr.findIndex((h) => /project\s*name/i.test(h));
    if (reraCol < 0 || nameCol < 0) continue;

    const promoterCol = hdr.findIndex((h) => /promoter|developer/i.test(h));
    const districtCol = hdr.findIndex((h) => /district|city/i.test(h));
    const localityCol = hdr.findIndex((h) => /locality|taluka|village|address/i.test(h));
    const statusCol = hdr.findIndex((h) => /status/i.test(h));
    const validCol = hdr.findIndex((h) => /valid|completion|end\s*date/i.test(h));

    for (const row of table.rows) {
      if (validatedRecords.length >= maxRecords) break;
      const reraNo = (row[reraCol]?.text || '').trim();
      const projectName = (row[nameCol]?.text || '').trim();
      if (!reraNo && !projectName) continue;
      parsedCount++;

      const obs: GujReraDisclosureObservation = {
        datasetClass: 'REGULATORY_PROJECT_DISCLOSURE',
        authority: 'GUJRERA',
        reraRegistrationNo: reraNo,
        projectName,
        promoterName: promoterCol >= 0 && row[promoterCol]?.text ? row[promoterCol].text.trim() : null,
        district: districtCol >= 0 && row[districtCol]?.text ? row[districtCol].text.trim() : null,
        locality: localityCol >= 0 && row[localityCol]?.text ? row[localityCol].text.trim() : null,
        projectStatus: statusCol >= 0 && row[statusCol]?.text ? row[statusCol].text.trim() : null,
        validUntilDateIso: validCol >= 0 ? normalizeIndianDateToIso(row[validCol]?.text) : null,
        provesTitleClearance: false,
        provesLiveEscrowBalance: false,
        infersFraudOrDiversion: false,
        sourceDocumentUrl: params.sourceDocumentUrl,
        documentSha256: params.documentSha256,
      };

      const check = gujReraDisclosureObservationSchema.safeParse(obs);
      if (!check.success) {
        rejectedRecords.push({
          rawSnippet: row.map((c) => c.text).join(' | ').slice(0, 180),
          errors: check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
        });
        continue;
      }

      const dedupeKey = computeSha256(`GUJRERA|${check.data.reraRegistrationNo.toUpperCase()}`).slice(0, 24);
      if (seenKeys.has(dedupeKey)) {
        duplicatesCollapsed++;
        continue;
      }
      seenKeys.add(dedupeKey);

      validatedRecords.push({
        externalReferenceId: `gujrera-${check.data.reraRegistrationNo.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}`,
        dedupeKey,
        displayTitle: `[GujRERA ${check.data.reraRegistrationNo}] ${check.data.projectName}`,
        localityOrRegion: check.data.locality,
        districtOrState: check.data.district ?? 'Gujarat',
        validationStatus: 'VALIDATED',
        validationErrors: [],
        payload: check.data,
      });
    }
  }

  return { parsedCount, validatedRecords, rejectedRecords, duplicatesCollapsed };
}

export async function runGujReraLiveConnector(options?: {
  fetchImpl?: typeof fetch;
}): Promise<ConnectorExecutionReport<GujReraDisclosureObservation>> {
  const startedAtIso = new Date().toISOString();
  const seedUrl = STAGE4E_CONNECTORS.GUJRERA.seedUrls[0];
  const discoveredUrls = [seedUrl];
  const retrievedDocuments: ConnectorExtractedDocument[] = [];
  const deadLetters: ConnectorDeadLetterItem[] = [];

  const res = await safeFetchDocument({
    connectorId: 'GUJRERA',
    url: seedUrl,
    fetchImpl: options?.fetchImpl,
  });

  if (!res.ok) {
    deadLetters.push({
      url: seedUrl,
      errorCode: res.errorCode,
      errorMessage: res.errorMessage,
      attemptsUsed: res.attemptsUsed,
      timestampIso: res.retrievedAtIso,
    });
    return {
      connectorId: 'GUJRERA',
      sourceCode: STAGE4E_CONNECTORS.GUJRERA.sourceCode,
      runMode: 'LIVE_NETWORK',
      status: 'FAILED',
      blockerReason: res.errorMessage,
      startedAtIso,
      completedAtIso: new Date().toISOString(),
      discoveredUrls,
      retrievedDocuments,
      parsedCount: 0,
      validatedRecords: [],
      rejectedRecords: [],
      duplicatesCollapsed: 0,
      deadLetters,
    };
  }

  const html = res.buffer.toString('utf8');
  retrievedDocuments.push({
    url: seedUrl,
    finalUrl: res.finalUrl,
    httpStatus: res.httpStatus,
    contentType: res.contentType,
    byteLength: res.byteLength,
    sha256: res.sha256,
    retrievedAtIso: res.retrievedAtIso,
    title: 'GujRERA Official Landing Portal',
  });

  // Honest access/SPA gate detection — NEVER bypass CAPTCHA, auth, or undocumented internal APIs
  const gateCheck = detectGujReraAccessBlocker(html);
  if (gateCheck.blocked) {
    return {
      connectorId: 'GUJRERA',
      sourceCode: STAGE4E_CONNECTORS.GUJRERA.sourceCode,
      runMode: 'LIVE_NETWORK',
      status: 'BLOCKED_BY_ACCESS_CONTROL',
      blockerReason: gateCheck.reason,
      startedAtIso,
      completedAtIso: new Date().toISOString(),
      discoveredUrls,
      retrievedDocuments,
      parsedCount: 0,
      validatedRecords: [],
      rejectedRecords: [],
      duplicatesCollapsed: 0,
      deadLetters,
    };
  }

  const parsed = parseGujReraPublicDisclosureHtml({
    html,
    sourceDocumentUrl: res.finalUrl,
    documentSha256: res.sha256,
  });

  return {
    connectorId: 'GUJRERA',
    sourceCode: STAGE4E_CONNECTORS.GUJRERA.sourceCode,
    runMode: 'LIVE_NETWORK',
    status: parsed.validatedRecords.length > 0 ? 'EXTRACTED' : 'BLOCKED_BY_ACCESS_CONTROL',
    blockerReason:
      parsed.validatedRecords.length === 0
        ? 'No static public project disclosure tables were exposed on https://gujrera.gujarat.gov.in/.'
        : null,
    startedAtIso,
    completedAtIso: new Date().toISOString(),
    discoveredUrls,
    retrievedDocuments,
    parsedCount: parsed.parsedCount,
    validatedRecords: parsed.validatedRecords,
    rejectedRecords: parsed.rejectedRecords,
    duplicatesCollapsed: parsed.duplicatesCollapsed,
    deadLetters,
  };
}

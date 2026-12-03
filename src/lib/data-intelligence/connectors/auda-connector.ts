/**
 * PROVENTA — Stage 4E Connector C: AUDA Planning & Development Publications
 *
 * Retrieves live official Town Planning Scheme schedules (TPScheme.aspx) and
 * Development Plan Zone Schedules (Content/development-46) from www.auda.org.in.
 * Enforces:
 *  - Strict separation of PROPOSED_DRAFT vs PRELIMINARY_SANCTIONED vs APPROVED_EFFECTIVE.
 *  - Proposed/Draft TP Schemes can NEVER set isApprovedEffective = true.
 *  - Null preserved for unprovided sanction dates, area values, or F-Form PDFs.
 */

import {
  STAGE4E_CONNECTORS,
  audaPlanningObservationSchema,
  computeSha256,
  extractHtmlTables,
  normalizeIndianDateToIso,
  parseStrictNumber,
  safeFetchDocument,
  type AudaPlanningObservation,
  type ConnectorDeadLetterItem,
  type ConnectorExecutionReport,
  type ConnectorExtractedDocument,
  type ConnectorValidatedRecord,
} from './connector-framework';

export interface ParsedAudaResult {
  parsedCount: number;
  validatedRecords: ConnectorValidatedRecord<AudaPlanningObservation>[];
  rejectedRecords: Array<{ rawSnippet: string; errors: string[] }>;
  duplicatesCollapsed: number;
}

/**
 * Deterministic HTML table parser for AUDA TPScheme.aspx.
 * Expected columns: Sr. No. | T.P.S. No | Area/Village | Draft Sanction Date | Preliminary Sanction Date | Final Sanction Date | "F" Form
 */
export function parseAudaTpSchemeHtml(params: {
  html: string;
  sourceDocumentUrl: string;
  documentSha256: string;
  maxRecords?: number;
}): ParsedAudaResult {
  const maxRecords = params.maxRecords ?? 40;
  const tables = extractHtmlTables(params.html);
  const validatedRecords: ConnectorValidatedRecord<AudaPlanningObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  const seenKeys = new Set<string>();
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  for (const table of tables) {
    const headerJoined = table.headers.join(' ').toLowerCase();
    if (!headerJoined.includes('t.p.s') && !headerJoined.includes('draft t.p')) continue;

    for (const row of table.rows) {
      if (validatedRecords.length >= maxRecords) break;
      if (row.length < 4) continue;

      const tpsNo = (row[1]?.text || '').trim();
      const areaVillage = (row[2]?.text || '').trim();
      if (!tpsNo || !areaVillage) continue;
      parsedCount++;

      const draftIso = normalizeIndianDateToIso(row[3]?.text);
      const prelimIso = normalizeIndianDateToIso(row[4]?.text);
      const finalIso = normalizeIndianDateToIso(row[5]?.text);

      // Strict statutory stage hierarchy: ONLY Final sanctioned scheme is APPROVED_EFFECTIVE
      const statutoryStatus: AudaPlanningObservation['statutoryStatus'] = finalIso
        ? 'APPROVED_EFFECTIVE'
        : prelimIso
          ? 'PRELIMINARY_SANCTIONED'
          : draftIso
            ? 'PROPOSED_DRAFT'
            : 'UNKNOWN';

      const rawHref = row[6]?.href || null;
      let fFormPdfUrl: string | null = null;
      if (rawHref && /\.pdf(\?|$)/i.test(rawHref)) {
        try {
          const resolved = new URL(rawHref, 'https://www.auda.org.in/');
          if (resolved.hostname.toLowerCase().endsWith('auda.org.in')) {
            resolved.protocol = 'https:';
            fFormPdfUrl = resolved.toString();
          }
        } catch {
          fFormPdfUrl = null;
        }
      }

      const obs: AudaPlanningObservation = {
        datasetClass: 'PLANNING_AND_DEVELOPMENT_CONTEXT',
        authority: 'AUDA',
        documentType: 'TP_SCHEME',
        statutoryStatus,
        isApprovedEffective: statutoryStatus === 'APPROVED_EFFECTIVE',
        schemeOrZoneIdentifier: `TPS-${tpsNo}`,
        areaOrLocality: areaVillage,
        zoneClassification: null,
        areaValue: null,
        areaUnit: null,
        draftSanctionDateIso: draftIso,
        preliminarySanctionDateIso: prelimIso,
        finalSanctionDateIso: finalIso,
        fFormPdfUrl,
        sourceDocumentUrl: params.sourceDocumentUrl,
        documentSha256: params.documentSha256,
      };

      const check = audaPlanningObservationSchema.safeParse(obs);
      if (!check.success) {
        rejectedRecords.push({
          rawSnippet: row.map((c) => c.text).join(' | ').slice(0, 180),
          errors: check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
        });
        continue;
      }

      const dedupeKey = computeSha256(
        `AUDA|TPS|${check.data.schemeOrZoneIdentifier}|${check.data.areaOrLocality.toLowerCase()}|${check.data.statutoryStatus}`
      ).slice(0, 24);
      if (seenKeys.has(dedupeKey)) {
        duplicatesCollapsed++;
        continue;
      }
      seenKeys.add(dedupeKey);

      validatedRecords.push({
        externalReferenceId: `auda-tps-${tpsNo.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${dedupeKey.slice(0, 8)}`,
        dedupeKey,
        displayTitle: `[AUDA ${check.data.schemeOrZoneIdentifier}] ${check.data.areaOrLocality} (${check.data.statutoryStatus})`,
        localityOrRegion: check.data.areaOrLocality,
        districtOrState: 'Ahmedabad (AUDA)',
        validationStatus: 'VALIDATED',
        validationErrors: [],
        payload: check.data,
      });
    }
  }

  return { parsedCount, validatedRecords, rejectedRecords, duplicatesCollapsed };
}

/**
 * Deterministic HTML table parser for AUDA Development Plan & Zoning page (Content/development-46).
 * Parses:
 *  1. Draft TP Schemes Zoning Table -> PROPOSED_DRAFT (isApprovedEffective = false)
 *  2. AUDA Development Plan Zone Schedule -> APPROVED_EFFECTIVE zoning classes (R1, R2, R3, RAH, etc.)
 */
export function parseAudaDevelopmentPlanHtml(params: {
  html: string;
  sourceDocumentUrl: string;
  documentSha256: string;
  maxRecords?: number;
}): ParsedAudaResult {
  const maxRecords = params.maxRecords ?? 25;
  const tables = extractHtmlTables(params.html);
  const validatedRecords: ConnectorValidatedRecord<AudaPlanningObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  const seenKeys = new Set<string>();
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  for (const table of tables) {
    const headerJoined = table.headers.join(' ').toLowerCase();

    // Table A: Draft TP Schemes with Zone & Area in Ha.
    if (headerJoined.includes('name of t.p.schemes') && headerJoined.includes('zone')) {
      for (const row of table.rows) {
        if (validatedRecords.length >= maxRecords) break;
        if (row.length < 4) continue;
        const schemeName = row[1]?.text.trim();
        const zone = row[2]?.text.trim();
        const areaHa = parseStrictNumber(row[3]?.text);
        if (!schemeName || /total/i.test(schemeName)) continue;
        parsedCount++;

        const isDraft = /^dtps|draft/i.test(schemeName);
        const obs: AudaPlanningObservation = {
          datasetClass: 'PLANNING_AND_DEVELOPMENT_CONTEXT',
          authority: 'AUDA',
          documentType: 'TP_SCHEME',
          statutoryStatus: isDraft ? 'PROPOSED_DRAFT' : 'UNKNOWN',
          isApprovedEffective: false, // Never assume approved without explicit final sanction evidence
          schemeOrZoneIdentifier: schemeName.slice(0, 120),
          areaOrLocality: schemeName.slice(0, 160),
          zoneClassification: zone || null,
          areaValue: areaHa,
          areaUnit: areaHa !== null ? 'HECTARE' : null,
          draftSanctionDateIso: null,
          preliminarySanctionDateIso: null,
          finalSanctionDateIso: null,
          fFormPdfUrl: null,
          sourceDocumentUrl: params.sourceDocumentUrl,
          documentSha256: params.documentSha256,
        };

        const check = audaPlanningObservationSchema.safeParse(obs);
        if (!check.success) {
          rejectedRecords.push({
            rawSnippet: row.map((c) => c.text).join(' | ').slice(0, 180),
            errors: check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
          });
          continue;
        }

        const dedupeKey = computeSha256(`AUDA|DP_TPS|${check.data.schemeOrZoneIdentifier.toLowerCase()}`).slice(0, 24);
        if (seenKeys.has(dedupeKey)) {
          duplicatesCollapsed++;
          continue;
        }
        seenKeys.add(dedupeKey);
        validatedRecords.push({
          externalReferenceId: `auda-dp-tps-${dedupeKey.slice(0, 10)}`,
          dedupeKey,
          displayTitle: `[AUDA Draft TP Zone] ${check.data.schemeOrZoneIdentifier} — ${check.data.zoneClassification ?? 'Unspecified'}`,
          localityOrRegion: check.data.areaOrLocality,
          districtOrState: 'Ahmedabad (AUDA)',
          validationStatus: 'VALIDATED',
          validationErrors: [],
          payload: check.data,
        });
      }
      continue;
    }

    // Table B: AUDA Development Plan Zones (Zones | Codes | Area in Sq Km)
    if (headerJoined.includes('zones') && headerJoined.includes('codes')) {
      for (const row of table.rows) {
        if (validatedRecords.length >= maxRecords) break;
        if (row.length < 4) continue;
        const zoneName = row[1]?.text.trim();
        const zoneCode = row[2]?.text.trim();
        const areaSqKm = parseStrictNumber(row[3]?.text);
        if (!zoneName || !zoneCode || /total/i.test(zoneName)) continue;
        parsedCount++;

        const obs: AudaPlanningObservation = {
          datasetClass: 'PLANNING_AND_DEVELOPMENT_CONTEXT',
          authority: 'AUDA',
          documentType: 'DEVELOPMENT_PLAN_ZONE',
          statutoryStatus: 'APPROVED_EFFECTIVE',
          isApprovedEffective: true,
          schemeOrZoneIdentifier: `AUDA-ZONE-${zoneCode}`,
          areaOrLocality: 'AUDA Development Plan Jurisdiction',
          zoneClassification: `${zoneName} (${zoneCode})`,
          areaValue: areaSqKm,
          areaUnit: areaSqKm !== null ? 'SQ_KM' : null,
          draftSanctionDateIso: null,
          preliminarySanctionDateIso: null,
          finalSanctionDateIso: null,
          fFormPdfUrl: null,
          sourceDocumentUrl: params.sourceDocumentUrl,
          documentSha256: params.documentSha256,
        };

        const check = audaPlanningObservationSchema.safeParse(obs);
        if (!check.success) {
          rejectedRecords.push({
            rawSnippet: row.map((c) => c.text).join(' | ').slice(0, 180),
            errors: check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
          });
          continue;
        }

        const dedupeKey = computeSha256(`AUDA|DP_ZONE|${zoneCode.toLowerCase()}`).slice(0, 24);
        if (seenKeys.has(dedupeKey)) {
          duplicatesCollapsed++;
          continue;
        }
        seenKeys.add(dedupeKey);
        validatedRecords.push({
          externalReferenceId: `auda-dp-zone-${zoneCode.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${dedupeKey.slice(0, 6)}`,
          dedupeKey,
          displayTitle: `[AUDA DP Zone ${zoneCode}] ${zoneName} (${areaSqKm ?? 'N/A'} Sq Km)`,
          localityOrRegion: 'AUDA Region, Ahmedabad',
          districtOrState: 'Ahmedabad (AUDA)',
          validationStatus: 'VALIDATED',
          validationErrors: [],
          payload: check.data,
        });
      }
    }
  }

  return { parsedCount, validatedRecords, rejectedRecords, duplicatesCollapsed };
}

export async function runAudaLiveConnector(options?: {
  maxTpRecords?: number;
  maxDpRecords?: number;
  fetchImpl?: typeof fetch;
}): Promise<ConnectorExecutionReport<AudaPlanningObservation>> {
  const startedAtIso = new Date().toISOString();
  const discoveredUrls = [...STAGE4E_CONNECTORS.AUDA.seedUrls];
  const retrievedDocuments: ConnectorExtractedDocument[] = [];
  const deadLetters: ConnectorDeadLetterItem[] = [];
  const validatedRecords: ConnectorValidatedRecord<AudaPlanningObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  // 1. AUDA Town Planning Schemes Registry
  const tpUrl = 'https://www.auda.org.in/TPScheme.aspx';
  const tpRes = await safeFetchDocument({
    connectorId: 'AUDA',
    url: tpUrl,
    fetchImpl: options?.fetchImpl,
  });
  if (tpRes.ok) {
    retrievedDocuments.push({
      url: tpUrl,
      finalUrl: tpRes.finalUrl,
      httpStatus: tpRes.httpStatus,
      contentType: tpRes.contentType,
      byteLength: tpRes.byteLength,
      sha256: tpRes.sha256,
      retrievedAtIso: tpRes.retrievedAtIso,
      title: 'AUDA Town Planning Schemes Registry (TPScheme.aspx)',
    });
    const parsedTp = parseAudaTpSchemeHtml({
      html: tpRes.buffer.toString('utf8'),
      sourceDocumentUrl: tpRes.finalUrl,
      documentSha256: tpRes.sha256,
      maxRecords: options?.maxTpRecords ?? 15,
    });
    parsedCount += parsedTp.parsedCount;
    duplicatesCollapsed += parsedTp.duplicatesCollapsed;
    validatedRecords.push(...parsedTp.validatedRecords);
    rejectedRecords.push(...parsedTp.rejectedRecords);
  } else {
    deadLetters.push({
      url: tpUrl,
      errorCode: tpRes.errorCode,
      errorMessage: tpRes.errorMessage,
      attemptsUsed: tpRes.attemptsUsed,
      timestampIso: tpRes.retrievedAtIso,
    });
  }

  // 2. AUDA Development Plan & Zone Schedule
  const dpUrl = 'https://www.auda.org.in/Content/development-46';
  const dpRes = await safeFetchDocument({
    connectorId: 'AUDA',
    url: dpUrl,
    fetchImpl: options?.fetchImpl,
  });
  if (dpRes.ok) {
    retrievedDocuments.push({
      url: dpUrl,
      finalUrl: dpRes.finalUrl,
      httpStatus: dpRes.httpStatus,
      contentType: dpRes.contentType,
      byteLength: dpRes.byteLength,
      sha256: dpRes.sha256,
      retrievedAtIso: dpRes.retrievedAtIso,
      title: 'AUDA Development Plan & Zone Classification Schedule',
    });
    const parsedDp = parseAudaDevelopmentPlanHtml({
      html: dpRes.buffer.toString('utf8'),
      sourceDocumentUrl: dpRes.finalUrl,
      documentSha256: dpRes.sha256,
      maxRecords: options?.maxDpRecords ?? 12,
    });
    parsedCount += parsedDp.parsedCount;
    duplicatesCollapsed += parsedDp.duplicatesCollapsed;
    validatedRecords.push(...parsedDp.validatedRecords);
    rejectedRecords.push(...parsedDp.rejectedRecords);
  } else {
    deadLetters.push({
      url: dpUrl,
      errorCode: dpRes.errorCode,
      errorMessage: dpRes.errorMessage,
      attemptsUsed: dpRes.attemptsUsed,
      timestampIso: dpRes.retrievedAtIso,
    });
  }

  return {
    connectorId: 'AUDA',
    sourceCode: STAGE4E_CONNECTORS.AUDA.sourceCode,
    runMode: 'LIVE_NETWORK',
    status: validatedRecords.length > 0 ? (deadLetters.length > 0 ? 'PARTIAL_WITH_ERRORS' : 'EXTRACTED') : 'FAILED',
    blockerReason: validatedRecords.length === 0 ? 'Failed to extract valid AUDA planning records.' : null,
    startedAtIso,
    completedAtIso: new Date().toISOString(),
    discoveredUrls,
    retrievedDocuments,
    parsedCount,
    validatedRecords,
    rejectedRecords,
    duplicatesCollapsed,
    deadLetters,
  };
}

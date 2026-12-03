/**
 * PROVENTA — Stage 4E Connector A: CPWD Construction Cost Schedules (PAR / DSR)
 *
 * Lawful public document discovery & deterministic PDF schedule extraction from cpwd.gov.in.
 * Enforces:
 *  - Official CPWD PDF documents only (<= 10 MB, %PDF- verified, active-script checked).
 *  - Currency INR & exact schedule units preserved (never treated as contractor quotes).
 *  - Null preserved whenever publication date or schedule year is absent.
 */

import {
  STAGE4E_CONNECTORS,
  computeSha256,
  cpwdCostItemSchema,
  extractPdfTextDeterministic,
  normalizeMeasurementUnit,
  parseStrictNumber,
  safeFetchDocument,
  type ConnectorDeadLetterItem,
  type ConnectorExecutionReport,
  type ConnectorExtractedDocument,
  type ConnectorValidatedRecord,
  type CpwdCostItemObservation,
} from './connector-framework';

export interface DiscoveredCpwdPdf {
  url: string;
  label: string;
  editionHint: string;
  scheduleYear: number | null;
  priority: number;
}

export function discoverCpwdSchedulePdfs(publicationPageHtml: string, baseUrl = 'https://cpwd.gov.in/'): DiscoveredCpwdPdf[] {
  const discovered: DiscoveredCpwdPdf[] = [];
  const seen = new Set<string>();
  const linkRx = /<a\b[^>]*href=["']([^"']*\.pdf(?:\?[^"']*)?)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;

  while ((m = linkRx.exec(publicationPageHtml)) !== null) {
    const rawHref = m[1].trim();
    const label = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    // Target official English CPWD Plinth Area Rates (PAR) & Delhi Schedule of Rates (DSR/DAR)
    if (!/(?:^|\/)(?:SupplementPAR|PAR\d|DSR|DAR)/i.test(rawHref)) continue;
    if (/hindi/i.test(rawHref)) continue;

    let resolved: string;
    try {
      resolved = new URL(rawHref, baseUrl).toString();
    } catch {
      continue;
    }
    if (seen.has(resolved)) continue;
    seen.add(resolved);

    const yearMatch = (rawHref + ' ' + label).match(/\b(20\d{2})\b/) || rawHref.match(/(?:PAR|DSR|DAR)(\d{2})\b/i);
    let scheduleYear: number | null = null;
    if (yearMatch) {
      const y = Number(yearMatch[1]);
      scheduleYear = y < 100 ? 2000 + y : y;
    }

    // Prioritize compact PAR / SupplementPAR schedules and English DSR rate schedules over bulky DAR volumes
    const isSupplementPar = /SupplementPAR/i.test(rawHref);
    const isPar = /\bPAR\d/i.test(rawHref);
    const isDsr = /\bDSR\d/i.test(rawHref);
    const priority = (isPar ? 400 : isSupplementPar ? 300 : isDsr ? 250 : 100) + (scheduleYear ?? 0);

    const fileBase = resolved.split('/').pop() || rawHref;
    discovered.push({
      url: resolved,
      label: label || fileBase,
      editionHint: `CPWD ${fileBase.replace(/\.pdf$/i, '')}`,
      scheduleYear,
      priority,
    });
  }

  return discovered.sort((a, b) => b.priority - a.priority);
}

function inferCpwdCategory(description: string): string {
  const d = description.toLowerCase();
  if (/(pile|piling|diaphragm\s*wall|excavat|foundation|sub-?base|earthwork|sand\s*zone)/.test(d)) {
    return 'FOUNDATIONS_AND_PILING';
  }
  if (/(cement|opc|ppc|portland|concrete|batch\s*mix|ready\s*mix|rmc|aggregate|bajri)/.test(d)) {
    return 'CEMENT_AND_CONCRETE';
  }
  if (/(tmt|reinforcement|rebar|tor\s*steel|fe\s*415|fe\s*500|fe\s*550|mild\s*steel|stainless\s*steel|structural\s*steel)/.test(d)) {
    return 'REINFORCEMENT_STEEL';
  }
  if (/(bitumen|waterproof|membrane|joint\s*filler|sealing\s*compound|coal\s*tar|insulating\s*board)/.test(d)) {
    return 'WATERPROOFING_AND_ENVELOPE';
  }
  if (/(roof|gi\s*sheet|corrugated|galvanised\s*steel\s*ceiling|asbestos|truss)/.test(d)) {
    return 'ROOFING_SYSTEMS';
  }
  if (/(brick|aac|block|masonry|fly\s*ash\s*brick|stone\s*work|plaster|gypsum\s*plain)/.test(d)) {
    return 'MASONRY_AND_BLOCKS';
  }
  if (/(marble|tile|floor|granite|kota|terrazo|ceramic|vitrified|primer|paint)/.test(d)) {
    return 'FLOORING_AND_FINISHES';
  }
  if (/(door|window|frame|shutter|mortice|latch|lock|handle|glaz|aluminium)/.test(d)) {
    return 'DOORS_AND_WINDOWS';
  }
  if (/(lift|elevator|escalator)/.test(d)) {
    return 'LIFTS_AND_SPECIAL_EQUIPMENT';
  }
  if (/(ac\s*plant|air-?conditioning|vrv|vrf|chilling|hvac|fire)/.test(d)) {
    return 'HVAC_AND_FIRE_SAFETY';
  }
  if (/(sub-?station|bus\s*bar|bus\s*trunk|bus\s*duct|rising\s*main|ups|generator|solar|electrical|cable|lighting|switch|fan)/.test(d)) {
    return 'ELECTRICAL_INSTALLATIONS';
  }
  if (/(water\s*supply|sanitary|drainage|sewer|plumbing|cistern|wash\s*basin|s\.c\.i\.|pipe|toilet|solar\s*water)/.test(d)) {
    return 'PLUMBING';
  }
  if (/(rcc|framed|storey|plinth|structural|building|residential|office)/.test(d)) {
    return 'STRUCTURAL_SYSTEMS';
  }
  return 'GENERAL_CPWD_SCHEDULE';
}

export interface ParsedCpwdScheduleResult {
  parsedCount: number;
  validatedRecords: ConnectorValidatedRecord<CpwdCostItemObservation>[];
  rejectedRecords: Array<{ rawSnippet: string; errors: string[] }>;
  duplicatesCollapsed: number;
}

/**
 * Pure deterministic parser for extracted CPWD Plinth Area Rate / DSR schedule text.
 * Supports both:
 *  - Inline rate lines: `5.1 Supplying installation ... 20000/- per KVA`
 *  - Tabular/pipe/whitespace rate lines: `1.1 | RCC framed residential building | Sqm | 24500`
 */
export function parseCpwdCostScheduleText(params: {
  text: string;
  scheduleEdition: string;
  scheduleYear: number | null;
  publicationDateIso: string | null;
  sourceDocumentUrl: string;
  documentSha256: string;
  maxRecords?: number;
}): ParsedCpwdScheduleResult {
  const maxRecords = params.maxRecords ?? 40;
  const validatedRecords: ConnectorValidatedRecord<CpwdCostItemObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  const seenKeys = new Set<string>();
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  // Normalize glued PDF tokens where digits run into descriptions, ratings (e.g. 125A18600/-), or rates (per meter3.1.2)
  const normalizedText = params.text
    .replace(/\r\n/g, '\n')
    .replace(/(\d+(?:\.\d+)+)([A-Za-z])/g, '$1 $2')
    .replace(/(per\s+(?:sq\.?\s*mt\.?|sq\.?\s*m\.?|meter|mt\.?|KVA|TR|HP|KWp|Each))(\d)/gi, '$1 $2')
    .replace(/([a-zA-Z.])(\d{3,7}\s*\/-)/g, '$1 $2')
    .replace(/([A-Za-z])(\d{1,2}\.\d{1,2}(?:\.\d{1,2})?)\b/g, '$1 $2')
    .replace(/\s+/g, ' ');

  const candidates: Array<{
    itemCode: string;
    description: string;
    rateRaw: string;
    unitRaw: string;
    rawSnippet: string;
  }> = [];

  // Pattern 1: Real CPWD PAR format "... <code like 3.1.1 or 5.1 or 6.1> <description without crossing next /- or item code> <rate>/- per <unit>"
  const parPattern =
    /\b(\d{1,2}(?:\.\d{1,2}){1,3})\s+([A-Za-z0-9](?:(?!\/-|\b\d{1,2}\.\d{1,2}\b).){3,240}?)\s+(\d[\d,]*(?:\.\d+)?)\s*\/-\s*per\s+(sq\.?\s*mt\.?|sq\.?\s*m\.?|meter|mt\.?|KVA|TR|HP|KWp|Each|Cum|Sqm|Rmt|Kg)\b/gi;

  let m: RegExpExecArray | null;
  while ((m = parPattern.exec(normalizedText)) !== null && candidates.length < maxRecords * 2) {
    const itemCode = m[1].trim();
    const description = m[2].replace(/\s+/g, ' ').trim();
    const rateRaw = m[3].trim();
    const unitRaw = m[4].trim();
    candidates.push({
      itemCode,
      description,
      rateRaw,
      unitRaw,
      rawSnippet: m[0].slice(0, 180),
    });
  }

  // Pattern 2: Structured line-by-line schedule rows (e.g. `1.1.1 | RCC M25 Concrete | Cum | 7850.50` or tabular PAR rows)
  const rawLines = params.text.split(/\r?\n/);
  for (const rawLine of rawLines) {
    if (candidates.length >= maxRecords * 2) break;
    const line = rawLine.trim();
    if (!line || line.length < 10) continue;

    // Pipe or tab separated fixture/table rows
    if (line.includes('|') || line.includes('\t')) {
      const cols = line.split(/[|\t]/).map((c) => c.trim()).filter(Boolean);
      if (cols.length >= 4 && /^\d+(?:\.\d+)*$/.test(cols[0])) {
        candidates.push({
          itemCode: cols[0],
          description: cols[1],
          unitRaw: cols[2],
          rateRaw: cols[3],
          rawSnippet: line.slice(0, 180),
        });
      }
      continue;
    }

    // Space-separated tabular CPWD Plinth Area Rate row ending with `<unit> <rate>` (e.g. `1.1 RCC Framed structure up to 6 storeys Sqm 18500`)
    const tabMatch = line.match(
      /^(\d{1,2}(?:\.\d{1,2}){0,3})\s+(.{8,240}?)\s+(Sq\.?\s*m\.?|Sqm|Cu\.?\s*m\.?|Cum|Each|Kg|MT|Rmt|Meter|KVA|TR|HP|KWp)\s+(?:Rs\.?\s*)?(\d[\d,]*(?:\.\d+)?)(?:\/-)?$/i
    );
    if (tabMatch) {
      candidates.push({
        itemCode: tabMatch[1].trim(),
        description: tabMatch[2].trim(),
        unitRaw: tabMatch[3].trim(),
        rateRaw: tabMatch[4].trim(),
        rawSnippet: line.slice(0, 180),
      });
    }
  }

  // Pattern 3: CPWD DSR concatenated Basic Material / Work Rate tables (e.g. `4001Stainless steel (Grade-304) kg350.004002...`)
  if (candidates.length < maxRecords) {
    const dsrFlat = params.text.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ');
    const dsrRx =
      /(?:^|(?<=\s)|(?<=\.\d\d))(\d{4})\s*([A-Za-z][A-Za-z0-9\s.,:;()\/\-&%]{6,155}?)\s*(sqm|cum|kg|kilogram|tonne|quintal|metre|each|litre)\s*(\d+(?:\.\d{2}))(?=\d{4}|\s|$)/gi;
    let dm: RegExpExecArray | null;
    while ((dm = dsrRx.exec(dsrFlat)) !== null && candidates.length < maxRecords * 2) {
      const codeNum = Number(dm[1]);
      // Skip labour wage rows (0100..0299) and raw plant-hire day/hour rows (0001..0080) so materials & civil items take priority
      if (codeNum < 82 || (codeNum >= 84 && codeNum < 300)) continue;
      const desc = dm[2].replace(/\s+/g, ' ').trim();
      if (/score\d/i.test(desc) || desc.length < 6) continue;
      candidates.push({
        itemCode: dm[1],
        description: desc,
        unitRaw: dm[3],
        rateRaw: dm[4],
        rawSnippet: dm[0].slice(0, 180),
      });
    }
  }

  for (const c of candidates) {
    if (validatedRecords.length >= maxRecords) break;
    parsedCount++;

    const rateInr = parseStrictNumber(c.rateRaw);
    const unit = normalizeMeasurementUnit(c.unitRaw);

    if (rateInr === null || rateInr <= 0 || !unit) {
      rejectedRecords.push({
        rawSnippet: c.rawSnippet,
        errors: [
          rateInr === null || rateInr <= 0 ? `Invalid INR rate: "${c.rateRaw}"` : '',
          !unit ? `Missing/invalid unit: "${c.unitRaw}"` : '',
        ].filter(Boolean),
      });
      continue;
    }

    const obs: CpwdCostItemObservation = {
      datasetClass: 'CONSTRUCTION_COST_REFERENCE',
      isActualContractorQuote: false,
      provesInstalledQuality: false,
      currency: 'INR',
      scheduleEdition: params.scheduleEdition,
      scheduleYear: params.scheduleYear,
      publicationDateIso: params.publicationDateIso,
      itemCode: c.itemCode,
      itemDescription: c.description.slice(0, 380),
      category: inferCpwdCategory(c.description),
      unit,
      rateInr,
      sourceDocumentUrl: params.sourceDocumentUrl,
      documentSha256: params.documentSha256,
    };

    const parsed = cpwdCostItemSchema.safeParse(obs);
    if (!parsed.success) {
      rejectedRecords.push({
        rawSnippet: c.rawSnippet,
        errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
      continue;
    }

    const dedupeKey = computeSha256(
      `CPWD|${parsed.data.scheduleEdition}|${parsed.data.itemCode}|${parsed.data.rateInr}|${parsed.data.unit}`
    ).slice(0, 24);

    if (seenKeys.has(dedupeKey)) {
      duplicatesCollapsed++;
      continue;
    }
    seenKeys.add(dedupeKey);

    validatedRecords.push({
      externalReferenceId: `cpwd-${parsed.data.scheduleYear ?? 'undated'}-${parsed.data.itemCode}-${dedupeKey.slice(0, 8)}`,
      dedupeKey,
      displayTitle: `[CPWD ${parsed.data.itemCode}] ${parsed.data.itemDescription.slice(0, 110)} (INR ${parsed.data.rateInr}/${parsed.data.unit})`,
      localityOrRegion: 'India (CPWD Schedule Reference)',
      districtOrState: 'National',
      validationStatus: 'VALIDATED',
      validationErrors: [],
      payload: parsed.data,
    });
  }

  return { parsedCount, validatedRecords, rejectedRecords, duplicatesCollapsed };
}

export async function runCpwdLiveConnector(options?: {
  maxPdfDownloads?: number;
  maxRecordsPerPdf?: number;
  fetchImpl?: typeof fetch;
}): Promise<ConnectorExecutionReport<CpwdCostItemObservation>> {
  const startedAtIso = new Date().toISOString();
  const maxPdfDownloads = options?.maxPdfDownloads ?? 7;
  const maxRecordsPerPdf = options?.maxRecordsPerPdf ?? 60;
  const discoveredUrls: string[] = [];
  const retrievedDocuments: ConnectorExtractedDocument[] = [];
  const deadLetters: ConnectorDeadLetterItem[] = [];
  const validatedRecords: ConnectorValidatedRecord<CpwdCostItemObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  // Step 1: Retrieve homepage benign session cookie (cpwd.gov.in requires ASP.NET_SessionId cookie to avoid 302 loop on subpages)
  const homeRes = await safeFetchDocument({
    connectorId: 'CPWD',
    url: 'https://cpwd.gov.in/',
    fetchImpl: options?.fetchImpl,
  });
  const cookieHeader = homeRes.ok ? homeRes.setCookieHeader || undefined : undefined;

  // Step 2: Fetch CPWD Publications Index
  const pubUrl = STAGE4E_CONNECTORS.CPWD.seedUrls[0];
  discoveredUrls.push(pubUrl);
  const pubRes = await safeFetchDocument({
    connectorId: 'CPWD',
    url: pubUrl,
    cookieHeader,
    fetchImpl: options?.fetchImpl,
  });

  if (!pubRes.ok) {
    deadLetters.push({
      url: pubUrl,
      errorCode: pubRes.errorCode,
      errorMessage: pubRes.errorMessage,
      attemptsUsed: pubRes.attemptsUsed,
      timestampIso: pubRes.retrievedAtIso,
    });
    return {
      connectorId: 'CPWD',
      sourceCode: STAGE4E_CONNECTORS.CPWD.sourceCode,
      runMode: 'LIVE_NETWORK',
      status: 'FAILED',
      blockerReason: pubRes.errorMessage,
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

  retrievedDocuments.push({
    url: pubUrl,
    finalUrl: pubRes.finalUrl,
    httpStatus: pubRes.httpStatus,
    contentType: pubRes.contentType,
    byteLength: pubRes.byteLength,
    sha256: pubRes.sha256,
    retrievedAtIso: pubRes.retrievedAtIso,
    title: 'CPWD Publications Directory',
  });

  const pubHtml = pubRes.buffer.toString('utf8');
  const pdfCandidates = discoverCpwdSchedulePdfs(pubHtml);
  for (const c of pdfCandidates.slice(0, 10)) {
    discoveredUrls.push(c.url);
  }

  // Step 3: Download top candidate CPWD PAR/DSR PDFs safely & parse rates
  let downloaded = 0;
  for (const candidate of pdfCandidates) {
    if (downloaded >= maxPdfDownloads && validatedRecords.length > 0) break;
    if (downloaded >= maxPdfDownloads + 2) break; // bound network work

    const pdfRes = await safeFetchDocument({
      connectorId: 'CPWD',
      url: candidate.url,
      cookieHeader,
      fetchImpl: options?.fetchImpl,
      maxAttempts: 2,
    });

    if (!pdfRes.ok) {
      deadLetters.push({
        url: candidate.url,
        errorCode: pdfRes.errorCode,
        errorMessage: pdfRes.errorMessage,
        attemptsUsed: pdfRes.attemptsUsed,
        timestampIso: pdfRes.retrievedAtIso,
      });
      continue;
    }

    downloaded++;
    retrievedDocuments.push({
      url: candidate.url,
      finalUrl: pdfRes.finalUrl,
      httpStatus: pdfRes.httpStatus,
      contentType: pdfRes.contentType,
      byteLength: pdfRes.byteLength,
      sha256: pdfRes.sha256,
      retrievedAtIso: pdfRes.retrievedAtIso,
      title: candidate.editionHint,
    });

    const extractedText = extractPdfTextDeterministic(pdfRes.buffer, 260_000);
    const parsed = parseCpwdCostScheduleText({
      text: extractedText,
      scheduleEdition: candidate.editionHint,
      scheduleYear: candidate.scheduleYear,
      publicationDateIso: null, // CPWD PAR PDFs publish edition year without exact daily gazette date -> keep null
      sourceDocumentUrl: pdfRes.finalUrl,
      documentSha256: pdfRes.sha256,
      maxRecords: maxRecordsPerPdf,
    });

    parsedCount += parsed.parsedCount;
    duplicatesCollapsed += parsed.duplicatesCollapsed;
    validatedRecords.push(...parsed.validatedRecords);
    rejectedRecords.push(...parsed.rejectedRecords);
  }

  return {
    connectorId: 'CPWD',
    sourceCode: STAGE4E_CONNECTORS.CPWD.sourceCode,
    runMode: 'LIVE_NETWORK',
    status: validatedRecords.length > 0 ? (deadLetters.length > 0 ? 'PARTIAL_WITH_ERRORS' : 'EXTRACTED') : 'FAILED',
    blockerReason: validatedRecords.length === 0 ? 'No structured INR schedule rows could be parsed from retrieved CPWD PDFs.' : null,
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

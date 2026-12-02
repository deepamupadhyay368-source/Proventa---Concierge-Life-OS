/**
 * PROVENTA — Stage 4E Connector D: GMRC Infrastructure & Metro Project Updates
 *
 * Retrieves live official Ahmedabad & Gandhinagar Metro publications from gujaratmetrorail.com:
 *  1. Official English Press Note PDFs discovered on /ahmedabad/ (e.g., station operational notices).
 *  2. Operational station registry on /ahmedabad/route-and-fares/.
 *  3. Project milestones on /milestones2/ (strictly separating ANNOUNCED / APPROVED /
 *     UNDER_CONSTRUCTION / TRIAL_RUN / OPERATIONAL).
 *
 * Enforces:
 *  - NEVER infers OPERATIONAL from announcements, bhoomi poojan, tenders, or trials.
 *  - maySupportConfirmedConnectivityClaim is true ONLY when status === 'OPERATIONAL'.
 */

import {
  STAGE4E_CONNECTORS,
  computeSha256,
  extractPdfTextDeterministic,
  gmrcInfrastructureObservationSchema,
  normalizeIndianDateToIso,
  safeFetchDocument,
  stripHtmlTags,
  type ConnectorDeadLetterItem,
  type ConnectorExecutionReport,
  type ConnectorExtractedDocument,
  type ConnectorValidatedRecord,
  type GmrcInfrastructureObservation,
} from './connector-framework';

export interface ParsedGmrcResult {
  parsedCount: number;
  validatedRecords: ConnectorValidatedRecord<GmrcInfrastructureObservation>[];
  rejectedRecords: Array<{ rawSnippet: string; errors: string[] }>;
  duplicatesCollapsed: number;
}

export function classifyGmrcStatusFromText(text: string): GmrcInfrastructureObservation['status'] {
  const t = text.toLowerCase();
  if (/(?:become\s+operational|inauguration\s+of\s+metro\s+rail\s+services|project\s+commissioned|inaugurated\s+by|revenue\s+service|commercial\s+operation|operational\s+station)/.test(t)) {
    return 'OPERATIONAL';
  }
  if (/(?:trial\s+run|metro\s+trial|testing\s+and\s+commissioning|cmrs\s+inspection)/.test(t)) {
    return 'TRIAL_RUN';
  }
  if (/(?:bhoomi\s+poojan|groundbreaking|foundation\s+stone|construction|casting|pier|viaduct|tunnel|gec\s+contract|under\s+construction|civil\s+work)/.test(t)) {
    return 'UNDER_CONSTRUCTION';
  }
  if (/(?:loan\s+agreement|cabinet\s+approv|dpr\s+approv|sanctioned|approved)/.test(t)) {
    return 'APPROVED';
  }
  return 'ANNOUNCED';
}

export function discoverGmrcEnglishPressNotePdfs(html: string): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();
  const rx = /href=["'](https?:\/\/www\.gujaratmetrorail\.com\/[^"']*Press-Note-Eng[^"']*\.pdf(?:\?[^"']*)?)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(html)) !== null) {
    const u = m[1].replace(/^http:/i, 'https:');
    if (!seen.has(u)) {
      seen.add(u);
      urls.push(u);
    }
  }
  return urls;
}

/**
 * Pure deterministic parser for GMRC Press Note PDF text (e.g., Sabarmati Railway Metro Station commissioning).
 */
export function parseGmrcPressNoteText(params: {
  text: string;
  sourceDocumentUrl: string;
  documentSha256: string;
}): ParsedGmrcResult {
  const validatedRecords: ConnectorValidatedRecord<GmrcInfrastructureObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  let parsedCount = 0;

  // Rejoin split digits like "2\n7\n.11.2026" -> "27.11.2026" and "28\nth\nNovember 2026" -> "28th November 2026"
  const flat = params.text
    .replace(/\r?\n/g, ' ')
    .replace(/(\d)\s+(\d)\s*\.\s*(\d{2})\s*\.\s*(20\d{2})/g, '$1$2.$3.$4')
    .replace(/(\d{1,2})\s+(st|nd|rd|th)\s+([A-Za-z]+)\s+(20\d{2})/gi, '$1$2 $3 $4')
    .replace(/\s+/g, ' ')
    .trim();

  const pubDateMatch = flat.match(/\b(\d{2}\.\d{2}\.20\d{2})\b/);
  const publicationDateIso = pubDateMatch ? normalizeIndianDateToIso(pubDateMatch[1]) : null;

  const effDateMatch = flat.match(/\bfrom\s+(\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s+20\d{2})\b/i);
  const effectiveOrMilestoneDateIso = effDateMatch ? normalizeIndianDateToIso(effDateMatch[1]) : null;

  const stationMatch = flat.match(/\b([A-Z][A-Za-z\s]{2,50}?Metro\s+Station)\b/);
  const milestoneOrStationName = stationMatch ? stationMatch[1].trim() : 'GMRC Official Press Note Update';

  const status = classifyGmrcStatusFromText(flat);
  const corridor = /Gift City|Mahatma Mandir|Phase[- ]?2|Phase[- ]?II/i.test(flat)
    ? 'Ahmedabad Metro Phase-I / Phase-II Corridor (APMC–Motera–Gandhinagar/GIFT City)'
    : 'Ahmedabad Metro Rail Project';

  parsedCount++;
  const obs: GmrcInfrastructureObservation = {
    datasetClass: 'INFRASTRUCTURE_CONTEXT',
    authority: 'GMRC',
    corridorOrProjectName: corridor,
    milestoneOrStationName,
    city: /Surat/i.test(flat) ? 'Surat' : 'Ahmedabad / Gandhinagar',
    status,
    maySupportConfirmedConnectivityClaim: status === 'OPERATIONAL',
    effectiveOrMilestoneDateIso,
    publicationDateIso,
    sourceDocumentUrl: params.sourceDocumentUrl,
    documentSha256: params.documentSha256,
  };

  const check = gmrcInfrastructureObservationSchema.safeParse(obs);
  if (check.success) {
    const dedupeKey = computeSha256(
      `GMRC|PRESS|${check.data.milestoneOrStationName.toLowerCase()}|${check.data.status}|${check.data.effectiveOrMilestoneDateIso ?? ''}`
    ).slice(0, 24);
    validatedRecords.push({
      externalReferenceId: `gmrc-press-${dedupeKey.slice(0, 10)}`,
      dedupeKey,
      displayTitle: `[GMRC ${check.data.status}] ${check.data.milestoneOrStationName} (${check.data.effectiveOrMilestoneDateIso ?? check.data.publicationDateIso ?? 'undated'})`,
      localityOrRegion: check.data.milestoneOrStationName,
      districtOrState: check.data.city,
      validationStatus: 'VALIDATED',
      validationErrors: [],
      payload: check.data,
    });
  } else {
    rejectedRecords.push({
      rawSnippet: flat.slice(0, 180),
      errors: check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }

  return { parsedCount, validatedRecords, rejectedRecords, duplicatesCollapsed: 0 };
}

/**
 * Pure deterministic parser for GMRC Ahmedabad operational stations on /ahmedabad/route-and-fares/.
 */
export function parseGmrcOperationalStationsHtml(params: {
  html: string;
  sourceDocumentUrl: string;
  documentSha256: string;
  maxRecords?: number;
}): ParsedGmrcResult {
  const maxRecords = params.maxRecords ?? 80;
  const validatedRecords: ConnectorValidatedRecord<GmrcInfrastructureObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  const seenStationNames = new Set<string>();
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  const optRx = /<option\b[^>]*value=["'](\d+)["'][^>]*>([\s\S]*?)<\/option>/gi;
  let m: RegExpExecArray | null;
  while ((m = optRx.exec(params.html)) !== null) {
    const rawStationName = stripHtmlTags(m[2]);
    if (!rawStationName || /select|from|to/i.test(rawStationName)) continue;

    const isWorkInProgress = /\(\s*work\s+in\s+progress\s*\)/i.test(rawStationName);
    const stationName = rawStationName.replace(/\(\s*work\s+in\s+progress\s*\)/gi, '').replace(/\s+/g, ' ').trim();
    if (!stationName) continue;

    const normalizedKey = `${stationName.toLowerCase()}|${isWorkInProgress ? 'wip' : 'op'}`;
    if (seenStationNames.has(normalizedKey)) {
      duplicatesCollapsed++;
      continue;
    }
    seenStationNames.add(normalizedKey);
    if (validatedRecords.length >= maxRecords) continue;
    parsedCount++;

    const isPhase2Corridor = /(GNLU|GIFT|Koba|Infocity|Sector|Mahat?ma Mandir|Tapovan|Narmada|Koteshwar|PDEU|Raysan|Randesan|Dholakuva|Sachivalaya|Akshardham|Airport|Sardarnagar|Biotechnology)/i.test(stationName);
    const derivedStatus: GmrcInfrastructureObservation['status'] = isWorkInProgress ? 'UNDER_CONSTRUCTION' : 'OPERATIONAL';
    const obs: GmrcInfrastructureObservation = {
      datasetClass: 'INFRASTRUCTURE_CONTEXT',
      authority: 'GMRC',
      corridorOrProjectName: isPhase2Corridor
        ? 'Ahmedabad Metro Phase-II (Motera–Gandhinagar / GIFT City)'
        : 'Ahmedabad Metro Phase-I (East-West & North-South Corridors)',
      milestoneOrStationName: `${stationName} Metro Station`,
      city: isPhase2Corridor ? 'Gandhinagar / Ahmedabad' : 'Ahmedabad',
      status: derivedStatus,
      maySupportConfirmedConnectivityClaim: derivedStatus === 'OPERATIONAL',
      effectiveOrMilestoneDateIso: null,
      publicationDateIso: null,
      sourceDocumentUrl: params.sourceDocumentUrl,
      documentSha256: params.documentSha256,
    };

    const check = gmrcInfrastructureObservationSchema.safeParse(obs);
    if (check.success) {
      const dedupeKey = computeSha256(`GMRC|STATION|${stationName.toLowerCase()}|${derivedStatus}`).slice(0, 24);
      validatedRecords.push({
        externalReferenceId: `gmrc-station-${stationName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${dedupeKey.slice(0, 6)}`,
        dedupeKey,
        displayTitle: `[GMRC ${derivedStatus}] ${stationName} Metro Station`,
        localityOrRegion: stationName,
        districtOrState: obs.city,
        validationStatus: 'VALIDATED',
        validationErrors: [],
        payload: check.data,
      });
    } else {
      rejectedRecords.push({
        rawSnippet: stationName,
        errors: check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }
  }

  return { parsedCount, validatedRecords, rejectedRecords, duplicatesCollapsed };
}

/**
 * Pure deterministic parser for GMRC Milestones page (/milestones2/).
 * Strictly tags historical Bhoomi Poojan / JICA loan / Inauguration milestones without falsely
 * upgrading non-operational events to OPERATIONAL.
 */
export function parseGmrcMilestonesHtml(params: {
  html: string;
  sourceDocumentUrl: string;
  documentSha256: string;
  maxRecords?: number;
}): ParsedGmrcResult {
  const maxRecords = params.maxRecords ?? 8;
  const validatedRecords: ConnectorValidatedRecord<GmrcInfrastructureObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  const seenKeys = new Set<string>();
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  const text = stripHtmlTags(params.html);
  // Real GMRC milestone sequence pattern: "<Month DD, YYYY> <01..99> <Ahmedabad Phase-I|Ahmedabad Phase-II|Surat Phase-I> <description>"
  const msRx =
    /\b((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+20\d{2})\s+\d{2}\s+(Ahmedabad\s+Phase-(?:I{1,2}|[12])|Surat\s+Phase-(?:I{1,2}|[12]))\s+([^.]{12,180}?)(?=\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+20\d{2}|\s+[A-Z0-9-]{4,}-|$)/gi;

  let m: RegExpExecArray | null;
  while ((m = msRx.exec(text)) !== null && validatedRecords.length < maxRecords) {
    const dateIso = normalizeIndianDateToIso(m[1]);
    const corridor = m[2].trim();
    const desc = m[3].trim().slice(0, 180);
    parsedCount++;

    const status = classifyGmrcStatusFromText(desc);
    const city = /Surat/i.test(corridor) ? 'Surat' : /Phase-(?:II|2)/i.test(corridor) ? 'Ahmedabad / Gandhinagar' : 'Ahmedabad';

    const obs: GmrcInfrastructureObservation = {
      datasetClass: 'INFRASTRUCTURE_CONTEXT',
      authority: 'GMRC',
      corridorOrProjectName: `GMRC ${corridor}`,
      milestoneOrStationName: desc,
      city,
      status,
      maySupportConfirmedConnectivityClaim: status === 'OPERATIONAL',
      effectiveOrMilestoneDateIso: dateIso,
      publicationDateIso: dateIso,
      sourceDocumentUrl: params.sourceDocumentUrl,
      documentSha256: params.documentSha256,
    };

    const check = gmrcInfrastructureObservationSchema.safeParse(obs);
    if (!check.success) {
      rejectedRecords.push({
        rawSnippet: m[0].slice(0, 180),
        errors: check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
      continue;
    }

    const dedupeKey = computeSha256(`GMRC|MS|${corridor}|${dateIso ?? ''}|${desc.slice(0, 60).toLowerCase()}`).slice(0, 24);
    if (seenKeys.has(dedupeKey)) {
      duplicatesCollapsed++;
      continue;
    }
    seenKeys.add(dedupeKey);

    validatedRecords.push({
      externalReferenceId: `gmrc-ms-${dedupeKey.slice(0, 10)}`,
      dedupeKey,
      displayTitle: `[GMRC ${corridor} · ${status}] ${desc.slice(0, 90)}`,
      localityOrRegion: corridor,
      districtOrState: city,
      validationStatus: 'VALIDATED',
      validationErrors: [],
      payload: check.data,
    });
  }

  return { parsedCount, validatedRecords, rejectedRecords, duplicatesCollapsed };
}

export async function runGmrcLiveConnector(options?: {
  maxStationRecords?: number;
  maxMilestoneRecords?: number;
  fetchImpl?: typeof fetch;
}): Promise<ConnectorExecutionReport<GmrcInfrastructureObservation>> {
  const startedAtIso = new Date().toISOString();
  const discoveredUrls = [...STAGE4E_CONNECTORS.GMRC.seedUrls];
  const retrievedDocuments: ConnectorExtractedDocument[] = [];
  const deadLetters: ConnectorDeadLetterItem[] = [];
  const validatedRecords: ConnectorValidatedRecord<GmrcInfrastructureObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  // 1. Discover & parse GMRC Press Note PDF from /ahmedabad/
  const ahmUrl = 'https://www.gujaratmetrorail.com/ahmedabad/';
  const ahmRes = await safeFetchDocument({ connectorId: 'GMRC', url: ahmUrl, fetchImpl: options?.fetchImpl });
  if (ahmRes.ok) {
    retrievedDocuments.push({
      url: ahmUrl,
      finalUrl: ahmRes.finalUrl,
      httpStatus: ahmRes.httpStatus,
      contentType: ahmRes.contentType,
      byteLength: ahmRes.byteLength,
      sha256: ahmRes.sha256,
      retrievedAtIso: ahmRes.retrievedAtIso,
      title: 'GMRC Ahmedabad Metro Rail Project Portal',
    });
    const pressNoteUrls = discoverGmrcEnglishPressNotePdfs(ahmRes.buffer.toString('utf8'));
    for (const pUrl of pressNoteUrls.slice(0, 2)) {
      discoveredUrls.push(pUrl);
      const pdfRes = await safeFetchDocument({ connectorId: 'GMRC', url: pUrl, fetchImpl: options?.fetchImpl });
      if (pdfRes.ok) {
        retrievedDocuments.push({
          url: pUrl,
          finalUrl: pdfRes.finalUrl,
          httpStatus: pdfRes.httpStatus,
          contentType: pdfRes.contentType,
          byteLength: pdfRes.byteLength,
          sha256: pdfRes.sha256,
          retrievedAtIso: pdfRes.retrievedAtIso,
          title: `GMRC Press Note (${pUrl.split('/').pop()})`,
        });
        const pdfText = extractPdfTextDeterministic(pdfRes.buffer, 30_000);
        const parsedNote = parseGmrcPressNoteText({
          text: pdfText,
          sourceDocumentUrl: pdfRes.finalUrl,
          documentSha256: pdfRes.sha256,
        });
        parsedCount += parsedNote.parsedCount;
        validatedRecords.push(...parsedNote.validatedRecords);
        rejectedRecords.push(...parsedNote.rejectedRecords);
      } else {
        deadLetters.push({
          url: pUrl,
          errorCode: pdfRes.errorCode,
          errorMessage: pdfRes.errorMessage,
          attemptsUsed: pdfRes.attemptsUsed,
          timestampIso: pdfRes.retrievedAtIso,
        });
      }
    }
  } else {
    deadLetters.push({
      url: ahmUrl,
      errorCode: ahmRes.errorCode,
      errorMessage: ahmRes.errorMessage,
      attemptsUsed: ahmRes.attemptsUsed,
      timestampIso: ahmRes.retrievedAtIso,
    });
  }

  // 2. Live Operational Stations Registry
  const rfUrl = 'https://www.gujaratmetrorail.com/ahmedabad/route-and-fares/';
  const rfRes = await safeFetchDocument({ connectorId: 'GMRC', url: rfUrl, fetchImpl: options?.fetchImpl });
  if (rfRes.ok) {
    retrievedDocuments.push({
      url: rfUrl,
      finalUrl: rfRes.finalUrl,
      httpStatus: rfRes.httpStatus,
      contentType: rfRes.contentType,
      byteLength: rfRes.byteLength,
      sha256: rfRes.sha256,
      retrievedAtIso: rfRes.retrievedAtIso,
      title: 'GMRC Ahmedabad Route & Fares Operational Station List',
    });
    const parsedStations = parseGmrcOperationalStationsHtml({
      html: rfRes.buffer.toString('utf8'),
      sourceDocumentUrl: rfRes.finalUrl,
      documentSha256: rfRes.sha256,
      maxRecords: options?.maxStationRecords ?? 80,
    });
    parsedCount += parsedStations.parsedCount;
    duplicatesCollapsed += parsedStations.duplicatesCollapsed;
    validatedRecords.push(...parsedStations.validatedRecords);
    rejectedRecords.push(...parsedStations.rejectedRecords);
  } else {
    deadLetters.push({
      url: rfUrl,
      errorCode: rfRes.errorCode,
      errorMessage: rfRes.errorMessage,
      attemptsUsed: rfRes.attemptsUsed,
      timestampIso: rfRes.retrievedAtIso,
    });
  }

  // 3. Official GMRC Project Milestones (non-operational & operational separated)
  const msUrl = 'https://www.gujaratmetrorail.com/milestones2/';
  const msRes = await safeFetchDocument({ connectorId: 'GMRC', url: msUrl, fetchImpl: options?.fetchImpl });
  if (msRes.ok) {
    retrievedDocuments.push({
      url: msUrl,
      finalUrl: msRes.finalUrl,
      httpStatus: msRes.httpStatus,
      contentType: msRes.contentType,
      byteLength: msRes.byteLength,
      sha256: msRes.sha256,
      retrievedAtIso: msRes.retrievedAtIso,
      title: 'GMRC Official Project Milestones Timeline',
    });
    const parsedMs = parseGmrcMilestonesHtml({
      html: msRes.buffer.toString('utf8'),
      sourceDocumentUrl: msRes.finalUrl,
      documentSha256: msRes.sha256,
      maxRecords: options?.maxMilestoneRecords ?? 6,
    });
    parsedCount += parsedMs.parsedCount;
    duplicatesCollapsed += parsedMs.duplicatesCollapsed;
    validatedRecords.push(...parsedMs.validatedRecords);
    rejectedRecords.push(...parsedMs.rejectedRecords);
  } else {
    deadLetters.push({
      url: msUrl,
      errorCode: msRes.errorCode,
      errorMessage: msRes.errorMessage,
      attemptsUsed: msRes.attemptsUsed,
      timestampIso: msRes.retrievedAtIso,
    });
  }

  return {
    connectorId: 'GMRC',
    sourceCode: STAGE4E_CONNECTORS.GMRC.sourceCode,
    runMode: 'LIVE_NETWORK',
    status: validatedRecords.length > 0 ? (deadLetters.length > 0 ? 'PARTIAL_WITH_ERRORS' : 'EXTRACTED') : 'FAILED',
    blockerReason: validatedRecords.length === 0 ? 'Failed to extract valid GMRC infrastructure milestones.' : null,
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

/**
 * PROVENTA — Connector G: Gujarat Strategic Infrastructure, NHSRCL Bullet Train,
 * GIFT City Urban Zone & Gujarat R&B Engineering Publications.
 *
 * Enforces strict stage separation:
 *  - NHSRCL HSR stations strictly tagged `UNDER_CONSTRUCTION` unless official notice confirms operations.
 *  - GIFT City interactive occupancy-details CAPTCHA gate explicitly recorded without bypass.
 *  - Gujarat R&B structural/building SOPs strictly tagged `SPECIFICATION_GUIDELINE` (`provesInstalledQuality: false`).
 */

import {
  STAGE4E_CONNECTORS,
  computeSha256,
  extractPdfTextDeterministic,
  gujaratInfraObservationSchema,
  normalizeIndianDateToIso,
  safeFetchDocument,
  stripHtmlTags,
  type ConnectorDeadLetterItem,
  type ConnectorExecutionReport,
  type ConnectorExtractedDocument,
  type ConnectorValidatedRecord,
  type GujaratInfraObservation,
} from './connector-framework';

export interface ParsedGujaratInfraResult {
  parsedCount: number;
  validatedRecords: ConnectorValidatedRecord<GujaratInfraObservation>[];
  rejectedRecords: Array<{ rawSnippet: string; errors: string[] }>;
  duplicatesCollapsed: number;
}

const GUJARAT_HSR_STATIONS = new Set([
  'sabarmati',
  'amdavad',
  'ahmedabad',
  'anand-nadiad',
  'vadodara',
  'bharuch',
  'surat',
  'bilimora',
  'vapi',
]);

export function parseNhsrclStationsHtml(params: {
  html: string;
  sourceDocumentUrl: string;
  documentSha256: string;
  onlyGujarat?: boolean;
}): ParsedGujaratInfraResult {
  const onlyGujarat = params.onlyGujarat ?? true;
  const text = stripHtmlTags(params.html);
  const validatedRecords: ConnectorValidatedRecord<GujaratInfraObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  const seenKeys = new Set<string>();
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  // NHSRCL /all-stations.aspx renders numbered station links: `1 Sabarmati 2 Amdavad ... 12 Mumbai`
  const stationRx = /\b(\d{1,2})\s+(Sabarmati|Amdavad|Ahmedabad|Anand-Nadiad|Vadodara|Bharuch|Surat|Bilimora|Vapi|Boisar|Virar|Thane|Mumbai)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = stationRx.exec(text)) !== null) {
    const stationName = m[2].trim();
    const isGujarat = GUJARAT_HSR_STATIONS.has(stationName.toLowerCase());
    if (onlyGujarat && !isGujarat) continue;
    parsedCount++;

    const displayCity = stationName === 'Amdavad' ? 'Ahmedabad' : stationName;
    const obs: GujaratInfraObservation = {
      datasetClass: 'OFFICIAL_INFRASTRUCTURE_RECORD',
      authority: 'NHSRCL',
      corridorOrProjectName: 'Mumbai–Ahmedabad High Speed Rail Corridor (MAHSR / Bullet Train)',
      milestoneOrAssetName: `${displayCity} High-Speed Rail Station (HSR Corridor)`,
      city: isGujarat ? `${displayCity}, Gujarat` : `${displayCity}, Maharashtra`,
      status: 'UNDER_CONSTRUCTION',
      maySupportConfirmedConnectivityClaim: false,
      provesInstalledQuality: false,
      publicationOrMilestoneDateIso: null,
      sourceDocumentUrl: params.sourceDocumentUrl,
      documentSha256: params.documentSha256,
    };

    const check = gujaratInfraObservationSchema.safeParse(obs);
    if (!check.success) {
      rejectedRecords.push({
        rawSnippet: m[0],
        errors: check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
      continue;
    }

    const dedupeKey = computeSha256(`NHSRCL|MAHSR|${displayCity.toLowerCase()}`).slice(0, 24);
    if (seenKeys.has(dedupeKey)) {
      duplicatesCollapsed++;
      continue;
    }
    seenKeys.add(dedupeKey);

    validatedRecords.push({
      externalReferenceId: `nhsrcl-station-${displayCity.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${dedupeKey.slice(0, 6)}`,
      dedupeKey,
      displayTitle: `[NHSRCL UNDER_CONSTRUCTION] ${displayCity} High-Speed Rail Station`,
      localityOrRegion: displayCity,
      districtOrState: 'Gujarat',
      validationStatus: 'VALIDATED',
      validationErrors: [],
      payload: check.data,
    });
  }

  return { parsedCount, validatedRecords, rejectedRecords, duplicatesCollapsed };
}

export function discoverGujaratPublicPdfs(
  html: string,
  baseUrl: string,
  allowedSuffixes: string[]
): Array<{ url: string; label: string }> {
  const out: Array<{ url: string; label: string }> = [];
  const seen = new Set<string>();
  const rx = /<a\b[^>]*href=["']([^"']*\.pdf(?:\?[^"']*)?)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;

  while ((m = rx.exec(html)) !== null) {
    const cleanHref = m[1].trim().replace(/\\/g, '/').replace(/ /g, '%20');
    const label = stripHtmlTags(m[2]).slice(0, 140);
    let abs: string;
    try {
      const parsed = new URL(cleanHref, baseUrl);
      parsed.protocol = 'https:';
      abs = parsed.toString();
      const host = parsed.hostname.toLowerCase();
      if (!allowedSuffixes.some((s) => host === s || host.endsWith(`.${s}`))) continue;
    } catch {
      continue;
    }
    if (seen.has(abs)) continue;
    seen.add(abs);
    out.push({ url: abs, label: label || abs.split('/').pop() || 'Official Publication' });
  }
  return out;
}

export async function runGujaratInfraLiveConnector(options?: {
  fetchImpl?: typeof fetch;
}): Promise<ConnectorExecutionReport<GujaratInfraObservation>> {
  const startedAtIso = new Date().toISOString();
  const discoveredUrls = [...STAGE4E_CONNECTORS.GUJARAT_INFRA.seedUrls];
  const retrievedDocuments: ConnectorExtractedDocument[] = [];
  const deadLetters: ConnectorDeadLetterItem[] = [];
  const validatedRecords: ConnectorValidatedRecord<GujaratInfraObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  let parsedCount = 0;
  let duplicatesCollapsed = 0;
  const blockerNotes: string[] = [];

  // 1. NHSRCL Bullet Train Gujarat Stations
  const nhsrclUrl = 'https://www.nhsrcl.in/all-stations.aspx';
  const nhsrclRes = await safeFetchDocument({
    connectorId: 'GUJARAT_INFRA',
    url: nhsrclUrl,
    fetchImpl: options?.fetchImpl,
  });
  if (nhsrclRes.ok) {
    retrievedDocuments.push({
      url: nhsrclUrl,
      finalUrl: nhsrclRes.finalUrl,
      httpStatus: nhsrclRes.httpStatus,
      contentType: nhsrclRes.contentType,
      byteLength: nhsrclRes.byteLength,
      sha256: nhsrclRes.sha256,
      retrievedAtIso: nhsrclRes.retrievedAtIso,
      title: 'NHSRCL Mumbai–Ahmedabad HSR Corridor Stations',
    });
    const parsedNhsrcl = parseNhsrclStationsHtml({
      html: nhsrclRes.buffer.toString('utf8'),
      sourceDocumentUrl: nhsrclRes.finalUrl,
      documentSha256: nhsrclRes.sha256,
      onlyGujarat: true,
    });
    parsedCount += parsedNhsrcl.parsedCount;
    duplicatesCollapsed += parsedNhsrcl.duplicatesCollapsed;
    validatedRecords.push(...parsedNhsrcl.validatedRecords);
    rejectedRecords.push(...parsedNhsrcl.rejectedRecords);
  } else {
    deadLetters.push({
      url: nhsrclUrl,
      errorCode: nhsrclRes.errorCode,
      errorMessage: nhsrclRes.errorMessage,
      attemptsUsed: nhsrclRes.attemptsUsed,
      timestampIso: nhsrclRes.retrievedAtIso,
    });
  }

  // 2. GIFT City Public Statutory Brochures (while explicitly noting CAPTCHA gate on /occupancy-details)
  blockerNotes.push(
    'GIFT City /occupancy-details requires CAPTCHA verification; automated bypass skipped; collecting permitted public api.giftgujarat.in brochures only.'
  );
  const giftUrl = 'https://www.giftgujarat.in/';
  const giftRes = await safeFetchDocument({
    connectorId: 'GUJARAT_INFRA',
    url: giftUrl,
    fetchImpl: options?.fetchImpl,
  });
  if (giftRes.ok) {
    retrievedDocuments.push({
      url: giftUrl,
      finalUrl: giftRes.finalUrl,
      httpStatus: giftRes.httpStatus,
      contentType: giftRes.contentType,
      byteLength: giftRes.byteLength,
      sha256: giftRes.sha256,
      retrievedAtIso: giftRes.retrievedAtIso,
      title: 'GIFT City Official Portal',
    });
    const giftPdfs = discoverGujaratPublicPdfs(giftRes.buffer.toString('utf8'), giftUrl, ['giftgujarat.in']).filter(
      (p) => /GiftCityBrochure|RTI_Manual|DoingBusiness/i.test(p.url)
    );
    for (const pdf of giftPdfs.slice(0, 2)) {
      discoveredUrls.push(pdf.url);
      const pRes = await safeFetchDocument({
        connectorId: 'GUJARAT_INFRA',
        url: pdf.url,
        fetchImpl: options?.fetchImpl,
      });
      if (!pRes.ok) {
        deadLetters.push({
          url: pdf.url,
          errorCode: pRes.errorCode,
          errorMessage: pRes.errorMessage,
          attemptsUsed: pRes.attemptsUsed,
          timestampIso: pRes.retrievedAtIso,
        });
        continue;
      }
      retrievedDocuments.push({
        url: pdf.url,
        finalUrl: pRes.finalUrl,
        httpStatus: pRes.httpStatus,
        contentType: pRes.contentType,
        byteLength: pRes.byteLength,
        sha256: pRes.sha256,
        retrievedAtIso: pRes.retrievedAtIso,
        title: `GIFT City Publication: ${pdf.label}`,
      });
      parsedCount++;
      const obs: GujaratInfraObservation = {
        datasetClass: 'OFFICIAL_INFRASTRUCTURE_RECORD',
        authority: 'GIFT_CITY',
        corridorOrProjectName: 'GIFT City (Gujarat International Finance Tec-City) Special Economic & DTA Zone',
        milestoneOrAssetName: `GIFT City Operational IFSC / SEZ Urban District (${pdf.label.slice(0, 80)})`,
        city: 'Gandhinagar',
        status: 'OPERATIONAL',
        maySupportConfirmedConnectivityClaim: true,
        provesInstalledQuality: false,
        publicationOrMilestoneDateIso: pdf.url.includes('06_05_26') ? normalizeIndianDateToIso('06/05/2026') : null,
        sourceDocumentUrl: pRes.finalUrl,
        documentSha256: pRes.sha256,
      };
      const check = gujaratInfraObservationSchema.safeParse(obs);
      if (check.success) {
        const dedupeKey = computeSha256(`GIFT|${pRes.finalUrl}|${pRes.sha256}`).slice(0, 24);
        validatedRecords.push({
          externalReferenceId: `gift-pub-${dedupeKey.slice(0, 8)}`,
          dedupeKey,
          displayTitle: `[GIFT_CITY OPERATIONAL] ${pdf.label.slice(0, 90)}`,
          localityOrRegion: 'GIFT City SEZ / DTA',
          districtOrState: 'Gandhinagar',
          validationStatus: 'VALIDATED',
          validationErrors: [],
          payload: check.data,
        });
      }
    }
  }

  // 3. Gujarat R&B Official Building & Bridge Technical Publications
  const rnbUrl = 'https://rnb.gujarat.gov.in/Pages/Contents/Publication';
  const rnbRes = await safeFetchDocument({
    connectorId: 'GUJARAT_INFRA',
    url: rnbUrl,
    fetchImpl: options?.fetchImpl,
  });
  if (rnbRes.ok) {
    retrievedDocuments.push({
      url: rnbUrl,
      finalUrl: rnbRes.finalUrl,
      httpStatus: rnbRes.httpStatus,
      contentType: rnbRes.contentType,
      byteLength: rnbRes.byteLength,
      sha256: rnbRes.sha256,
      retrievedAtIso: rnbRes.retrievedAtIso,
      title: 'Gujarat Roads & Buildings Publications Directory',
    });
    const rnbPdfs = discoverGujaratPublicPdfs(rnbRes.buffer.toString('utf8'), 'https://rnb.gujarat.gov.in/', [
      'rnb.gujarat.gov.in',
    ]).filter((p) => /BHMS|BRIDGE|Buildings|Compliance|SOP/i.test(p.url));

    for (const pdf of rnbPdfs.slice(0, 2)) {
      discoveredUrls.push(pdf.url);
      const pRes = await safeFetchDocument({
        connectorId: 'GUJARAT_INFRA',
        url: pdf.url,
        fetchImpl: options?.fetchImpl,
      });
      if (!pRes.ok) {
        deadLetters.push({
          url: pdf.url,
          errorCode: pRes.errorCode,
          errorMessage: pRes.errorMessage,
          attemptsUsed: pRes.attemptsUsed,
          timestampIso: pRes.retrievedAtIso,
        });
        continue;
      }
      const txtSample = extractPdfTextDeterministic(pRes.buffer, 10_000);
      retrievedDocuments.push({
        url: pdf.url,
        finalUrl: pRes.finalUrl,
        httpStatus: pRes.httpStatus,
        contentType: pRes.contentType,
        byteLength: pRes.byteLength,
        sha256: pRes.sha256,
        retrievedAtIso: pRes.retrievedAtIso,
        title: `Gujarat R&B Technical Guideline: ${pdf.label.slice(0, 90)}`,
      });
      parsedCount++;
      const obs: GujaratInfraObservation = {
        datasetClass: 'PROJECT_SPECIFICATION',
        authority: 'GUJARAT_RNB',
        corridorOrProjectName: 'Gujarat Roads & Buildings Department Engineering Guidelines',
        milestoneOrAssetName: `${pdf.label.slice(0, 120)} (ExtractedChars=${txtSample.length})`,
        city: 'Gujarat',
        status: 'SPECIFICATION_GUIDELINE',
        maySupportConfirmedConnectivityClaim: false,
        provesInstalledQuality: false,
        publicationOrMilestoneDateIso: pdf.url.includes('29_09_2026')
          ? normalizeIndianDateToIso('29/09/2026')
          : pdf.url.includes('2026_09_29')
            ? normalizeIndianDateToIso('29/09/2026')
            : null,
        sourceDocumentUrl: pRes.finalUrl,
        documentSha256: pRes.sha256,
      };
      const check = gujaratInfraObservationSchema.safeParse(obs);
      if (check.success) {
        const dedupeKey = computeSha256(`RNB|SPEC|${pRes.finalUrl}|${pRes.sha256}`).slice(0, 24);
        validatedRecords.push({
          externalReferenceId: `rnb-spec-${dedupeKey.slice(0, 8)}`,
          dedupeKey,
          displayTitle: `[GUJARAT R&B SPEC] ${pdf.label.slice(0, 95)}`,
          localityOrRegion: 'Gujarat Statewide Engineering Standard',
          districtOrState: 'Gujarat',
          validationStatus: 'VALIDATED',
          validationErrors: [],
          payload: check.data,
        });
      }
    }
  } else {
    deadLetters.push({
      url: rnbUrl,
      errorCode: rnbRes.errorCode,
      errorMessage: rnbRes.errorMessage,
      attemptsUsed: rnbRes.attemptsUsed,
      timestampIso: rnbRes.retrievedAtIso,
    });
  }

  return {
    connectorId: 'GUJARAT_INFRA',
    sourceCode: STAGE4E_CONNECTORS.GUJARAT_INFRA.sourceCode,
    runMode: 'LIVE_NETWORK',
    status: validatedRecords.length > 0 ? (deadLetters.length > 0 ? 'PARTIAL_WITH_ERRORS' : 'EXTRACTED') : 'FAILED',
    blockerReason: blockerNotes.join(' '),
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

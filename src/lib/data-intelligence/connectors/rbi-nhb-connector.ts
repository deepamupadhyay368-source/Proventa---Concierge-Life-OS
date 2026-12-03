/**
 * PROVENTA — Stage 4E Connector B: RBI House Price Index (HPI) & NHB RESIDEX
 *
 * Retrieves published official NHB RESIDEX quarterly press release PDFs from residex.nhbonline.org.in
 * and RBI HPI press releases from rbi.org.in.
 * Enforces:
 *  - Geographic separation: NATIONAL_COMPOSITE vs STATE vs CITY strictly preserved.
 *  - treatedAsIndividualTransaction: false (NEVER enters transaction comparable set).
 *  - Zero invented API endpoints; null preserved for unprovided fields.
 */

import {
  STAGE4E_CONNECTORS,
  computeSha256,
  extractPdfTextDeterministic,
  macroMarketIndicatorSchema,
  normalizeIndianDateToIso,
  safeFetchDocument,
  type ConnectorDeadLetterItem,
  type ConnectorExecutionReport,
  type ConnectorExtractedDocument,
  type ConnectorValidatedRecord,
  type MacroMarketIndicatorObservation,
} from './connector-framework';

export interface DiscoveredNhbRelease {
  url: string;
  quarterLabel: string;
}

export function discoverNhbResidexReleasePdfs(html: string, baseUrl = 'https://residex.nhbonline.org.in/'): DiscoveredNhbRelease[] {
  const results: DiscoveredNhbRelease[] = [];
  const seen = new Set<string>();
  const rx = /<a\b[^>]*href=["']([^"']*PressRelease_English[^"']*\.pdf(?:\?[^"']*)?)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;

  while ((m = rx.exec(html)) !== null) {
    const rawHref = m[1].trim().replace(/ /g, '%20');
    const label = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    let resolved: string;
    try {
      resolved = new URL(rawHref, baseUrl).toString();
    } catch {
      continue;
    }
    if (seen.has(resolved)) continue;
    seen.add(resolved);
    results.push({ url: resolved, quarterLabel: label || rawHref.split('/').pop() || 'NHB RESIDEX Release' });
  }
  return results;
}

export interface ParsedMacroResult {
  parsedCount: number;
  validatedRecords: ConnectorValidatedRecord<MacroMarketIndicatorObservation>[];
  rejectedRecords: Array<{ rawSnippet: string; errors: string[] }>;
  duplicatesCollapsed: number;
}

/**
 * Pure deterministic parser for official NHB RESIDEX quarterly press release PDF text.
 * Extracts:
 *  - 50-city composite HPI @ Assessment Prices YoY & QoQ percentages (NATIONAL_COMPOSITE)
 *  - City-wise YoY & QoQ percentages (CITY — incl. Ahmedabad, Bengaluru, Chennai, Hyderabad, Kolkata, Mumbai, Pune, etc.)
 */
export function parseNhbResidexReleaseText(params: {
  text: string;
  quarterLabelHint: string;
  sourceDocumentUrl: string;
  documentSha256: string;
}): ParsedMacroResult {
  const validatedRecords: ConnectorValidatedRecord<MacroMarketIndicatorObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  const seenKeys = new Set<string>();
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  // Collapse PDF line breaks caused by kerning splits (e.g. "Q\n1\nFY\n202\n6\n-\n2\n7")
  const flat = params.text
    .replace(/\r?\n/g, ' ')
    .replace(/\bQ\s+(\d)\s+FY\s*202\s*(\d)\s*-\s*2\s*(\d)/gi, 'Q$1 FY 202$2-2$3')
    .replace(/\bQ\s+(\d)\s+FY\s*2\s*(\d)\b/gi, 'Q$1 FY2$2')
    .replace(/(\d+)\s*\.\s*(\d+)\s*%/g, '$1.$2%')
    .replace(/Y\s*-\s*o\s*-\s*Y/gi, 'Y-o-Y')
    .replace(/Q\s*-\s*o\s*-\s*Q/gi, 'Q-o-Q')
    .replace(/Apr\s*-\s*Jun\s*202\s*(\d)/gi, 'Apr-Jun 202$1')
    .replace(/Jan\s*-\s*Mar\s*202\s*(\d)/gi, 'Jan-Mar 202$1')
    .replace(/Jul\s*-\s*Sep\s*202\s*(\d)/gi, 'Jul-Sep 202$1')
    .replace(/Oct\s*-\s*Dec\s*202\s*(\d)/gi, 'Oct-Dec 202$1')
    .replace(/\s+/g, ' ')
    .trim();

  const periodMatch =
    flat.match(/\b(Q[1-4]\s*FY\s*20\d{2}-\d{2})\b/i) ||
    flat.match(/\b((?:Apr-Jun|Jan-Mar|Jul-Sep|Oct-Dec)\s*20\d{2})\b/i);
  const period = periodMatch ? periodMatch[1].replace(/\s+/g, ' ').trim() : params.quarterLabelHint;

  const baseYearMatch = flat.match(/base\s*year\s*(?:FY\s*)?(\d{4}-\d{2,4})/i);
  const baseYear = baseYearMatch ? `FY ${baseYearMatch[1]}` : null;

  const releaseDateMatch = flat.match(/\b(\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+20\d{2}|\d{2}[./-]\d{2}[./-]20\d{2})\b/i);
  const releaseDateIso = releaseDateMatch ? normalizeIndianDateToIso(releaseDateMatch[1]) : null;

  const pushRecord = (obs: MacroMarketIndicatorObservation, rawSnippet: string) => {
    parsedCount++;
    const check = macroMarketIndicatorSchema.safeParse(obs);
    if (!check.success) {
      rejectedRecords.push({
        rawSnippet: rawSnippet.slice(0, 180),
        errors: check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
      return;
    }
    const dedupeKey = computeSha256(
      `NHB_RESIDEX|${check.data.geographicLevel}|${check.data.regionName.toLowerCase()}|${check.data.period}|${check.data.yoyChangePct}|${check.data.qoqChangePct}`
    ).slice(0, 24);
    if (seenKeys.has(dedupeKey)) {
      duplicatesCollapsed++;
      return;
    }
    seenKeys.add(dedupeKey);
    validatedRecords.push({
      externalReferenceId: `nhb-residex-${check.data.regionName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${dedupeKey.slice(0, 8)}`,
      dedupeKey,
      displayTitle: `[NHB RESIDEX ${check.data.period}] ${check.data.regionName} (${check.data.geographicLevel}) YoY=${check.data.yoyChangePct ?? 'null'}% QoQ=${check.data.qoqChangePct ?? 'null'}%`,
      localityOrRegion: check.data.regionName,
      districtOrState: check.data.geographicLevel === 'NATIONAL_COMPOSITE' ? 'All-India (50-City Composite)' : check.data.regionName,
      validationStatus: 'VALIDATED',
      validationErrors: [],
      payload: check.data,
    });
  };

  // 1. 50-City Composite HPI (National Composite) YoY & QoQ
  const compositeYoyMatch = flat.match(/50[\s-]*city[^.]{0,160}?(?:increased|increase|growth|expanded|recorded)[^.]{0,80}?(\d+(?:\.\d+)?)\s*%/i);
  const compositeQoqMatch = flat.match(/sequential\s*\(Q-o-Q\)[^.]{0,120}?50[\s-]*city[^.]{0,80}?(?:expansion|increase|growth|change)\s+of\s+(-?\d+(?:\.\d+)?)\s*%/i);
  if (compositeYoyMatch || compositeQoqMatch) {
    pushRecord(
      {
        datasetClass: 'MACRO_MARKET_INDICATOR',
        treatedAsIndividualTransaction: false,
        sourceAuthority: 'NHB_RESIDEX',
        indexName: 'NHB RESIDEX 50-City Composite HPI @ Assessment Prices',
        geographicLevel: 'NATIONAL_COMPOSITE',
        regionName: '50-City Composite (India)',
        period,
        baseYear,
        indexValue: null,
        yoyChangePct: compositeYoyMatch ? Number(compositeYoyMatch[1]) : null,
        qoqChangePct: compositeQoqMatch ? Number(compositeQoqMatch[1]) : null,
        releaseDateIso,
        sourceDocumentUrl: params.sourceDocumentUrl,
        documentSha256: params.documentSha256,
      },
      compositeYoyMatch?.[0] || compositeQoqMatch?.[0] || '50-city composite'
    );
  }

  // 2. Major City Annual (YoY) list e.g. "Ahmedabad (7.9%), Bengaluru (21.5%), Chennai (10.8%), ..."
  const knownCities = [
    'Ahmedabad', 'Bengaluru', 'Chennai', 'Hyderabad', 'Kolkata', 'Mumbai', 'Pune', 'Delhi',
    'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar', 'Faridabad', 'Gurugram', 'Noida', 'Jaipur', 'Lucknow', 'Kochi',
  ];

  // Separate sequential sentence vs annual section so QoQ values are NEVER misclassified as YoY
  const seqIdx = flat.search(/On a sequential\s*\(Q-o-Q\)/i);
  const annualSection = seqIdx > 0 ? flat.slice(0, seqIdx) : flat;
  const sequentialSection = seqIdx > 0 ? flat.slice(seqIdx) : '';

  for (const city of knownCities) {
    const cityRx = new RegExp(`\\b${city}\\s*\\(\\s*(-?\\d+(?:\\.\\d+)?)\\s*%\\s*\\)`, 'i');
    const yoyM = annualSection.match(cityRx);
    const qoqM = sequentialSection.match(cityRx);

    // Also handle prose like "Faridabad registered a significant annual increase of 24.4% on Y-o-Y basis"
    const proseYoyRx = new RegExp(
      `\\b${city}\\s+registered[^.]{0,60}?(increase|decline)\\s+of\\s+(\\d+(?:\\.\\d+)?)\\s*%`,
      'i'
    );
    const proseYoyM = !yoyM ? annualSection.match(proseYoyRx) : null;

    let yoyVal: number | null = yoyM ? Number(yoyM[1]) : null;
    if (yoyVal === null && proseYoyM) {
      const num = Number(proseYoyM[2]);
      yoyVal = /decline/i.test(proseYoyM[1]) ? -Math.abs(num) : num;
    }
    const qoqVal: number | null = qoqM ? Number(qoqM[1]) : null;

    if (yoyVal !== null || qoqVal !== null) {
      pushRecord(
        {
          datasetClass: 'MACRO_MARKET_INDICATOR',
          treatedAsIndividualTransaction: false,
          sourceAuthority: 'NHB_RESIDEX',
          indexName: 'NHB RESIDEX City HPI @ Assessment Prices',
          geographicLevel: 'CITY',
          regionName: city,
          period,
          baseYear,
          indexValue: null,
          yoyChangePct: yoyVal,
          qoqChangePct: qoqVal,
          releaseDateIso,
          sourceDocumentUrl: params.sourceDocumentUrl,
          documentSha256: params.documentSha256,
        },
        yoyM?.[0] || proseYoyM?.[0] || qoqM?.[0] || city
      );
    }
  }

  return { parsedCount, validatedRecords, rejectedRecords, duplicatesCollapsed };
}

/**
 * Pure deterministic parser for official RBI Quarterly All-India House Price Index (HPI) press releases.
 * Supports both HTML press release text and PDF press release text.
 */
export function parseRbiHpiReleaseText(params: {
  text: string;
  sourceDocumentUrl: string;
  documentSha256: string;
}): ParsedMacroResult {
  const validatedRecords: ConnectorValidatedRecord<MacroMarketIndicatorObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  const seenKeys = new Set<string>();
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  const flat = params.text.replace(/\s+/g, ' ').trim();
  const periodMatch = flat.match(/\b(Q[1-4]\s*:\s*20\d{2}-\d{2}|Q[1-4]\s*FY\s*20\d{2}-\d{2})\b/i);
  const period = periodMatch ? periodMatch[1].replace(/\s+/g, '') : 'UNKNOWN_PERIOD';
  const baseMatch = flat.match(/base\s*(?:year)?\s*[:=]?\s*(20\d{2}-\d{2})/i);
  const baseYear = baseMatch ? baseMatch[1] : null;
  const dateMatch = flat.match(/\b((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+20\d{2}|\d{1,2}[./-]\d{1,2}[./-]20\d{2})\b/i);
  const releaseDateIso = dateMatch ? normalizeIndianDateToIso(dateMatch[1]) : null;

  const indexValMatch = flat.match(
    /(?:All-India\s+(?:House\s+Price\s+Index\s*(?:\(HPI\))?|HPI))[^.]{0,140}?(?:stood\s+at|reached|to)\s+(\d{2,3}(?:\.\d+)?)/i
  );
  const yoyMatch = flat.match(/(?:y-o-y|annual)\s+(?:growth|increase|change)[^.]{0,60}?(-?\d+(?:\.\d+)?)\s*(?:per\s*cent|%)/i);
  const qoqMatch = flat.match(/(?:q-o-q|sequential)\s+(?:growth|increase|change|basis)[^.]{0,60}?(-?\d+(?:\.\d+)?)\s*(?:per\s*cent|%)/i);

  if (indexValMatch || yoyMatch || qoqMatch) {
    parsedCount++;
    const obs: MacroMarketIndicatorObservation = {
      datasetClass: 'MACRO_MARKET_INDICATOR',
      treatedAsIndividualTransaction: false,
      sourceAuthority: 'RBI_HPI',
      indexName: 'RBI All-India House Price Index (HPI)',
      geographicLevel: 'NATIONAL_COMPOSITE',
      regionName: 'All-India (18-City HPI)',
      period,
      baseYear,
      indexValue: indexValMatch ? Number(indexValMatch[1]) : null,
      yoyChangePct: yoyMatch ? Number(yoyMatch[1]) : null,
      qoqChangePct: qoqMatch ? Number(qoqMatch[1]) : null,
      releaseDateIso,
      sourceDocumentUrl: params.sourceDocumentUrl,
      documentSha256: params.documentSha256,
    };

    const check = macroMarketIndicatorSchema.safeParse(obs);
    if (check.success) {
      const dedupeKey = computeSha256(`RBI_HPI|NATIONAL|${period}|${obs.indexValue}|${obs.yoyChangePct}`).slice(0, 24);
      if (!seenKeys.has(dedupeKey)) {
        seenKeys.add(dedupeKey);
        validatedRecords.push({
          externalReferenceId: `rbi-hpi-all-india-${dedupeKey.slice(0, 8)}`,
          dedupeKey,
          displayTitle: `[RBI HPI ${period}] All-India Index=${obs.indexValue ?? 'null'} YoY=${obs.yoyChangePct ?? 'null'}% QoQ=${obs.qoqChangePct ?? 'null'}%`,
          localityOrRegion: 'All-India (18-City HPI)',
          districtOrState: 'National',
          validationStatus: 'VALIDATED',
          validationErrors: [],
          payload: check.data,
        });
      } else {
        duplicatesCollapsed++;
      }
    } else {
      rejectedRecords.push({
        rawSnippet: flat.slice(0, 180),
        errors: check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }
  }

  return { parsedCount, validatedRecords, rejectedRecords, duplicatesCollapsed };
}

export async function runRbiNhbLiveConnector(options?: {
  maxPdfDownloads?: number;
  maxRbiReleases?: number;
  fetchImpl?: typeof fetch;
}): Promise<ConnectorExecutionReport<MacroMarketIndicatorObservation>> {
  const startedAtIso = new Date().toISOString();
  const maxPdfDownloads = options?.maxPdfDownloads ?? 6;
  const maxRbiReleases = options?.maxRbiReleases ?? 4;
  const discoveredUrls: string[] = [];
  const retrievedDocuments: ConnectorExtractedDocument[] = [];
  const deadLetters: ConnectorDeadLetterItem[] = [];
  const validatedRecords: ConnectorValidatedRecord<MacroMarketIndicatorObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  // 1. Live NHB RESIDEX Portal Discovery & Press Release PDF Extraction
  const nhbSeed = 'https://residex.nhbonline.org.in/';
  discoveredUrls.push(nhbSeed);
  const nhbIndexRes = await safeFetchDocument({
    connectorId: 'RBI_NHB',
    url: nhbSeed,
    fetchImpl: options?.fetchImpl,
  });

  if (nhbIndexRes.ok) {
    retrievedDocuments.push({
      url: nhbSeed,
      finalUrl: nhbIndexRes.finalUrl,
      httpStatus: nhbIndexRes.httpStatus,
      contentType: nhbIndexRes.contentType,
      byteLength: nhbIndexRes.byteLength,
      sha256: nhbIndexRes.sha256,
      retrievedAtIso: nhbIndexRes.retrievedAtIso,
      title: 'NHB RESIDEX Official Portal',
    });

    const nhbHtml = nhbIndexRes.buffer.toString('utf8');
    const pdfReleases = discoverNhbResidexReleasePdfs(nhbHtml);
    for (const r of pdfReleases.slice(0, 6)) discoveredUrls.push(r.url);

    for (const release of pdfReleases.slice(0, maxPdfDownloads)) {
      const pdfRes = await safeFetchDocument({
        connectorId: 'RBI_NHB',
        url: release.url,
        fetchImpl: options?.fetchImpl,
      });
      if (!pdfRes.ok) {
        deadLetters.push({
          url: release.url,
          errorCode: pdfRes.errorCode,
          errorMessage: pdfRes.errorMessage,
          attemptsUsed: pdfRes.attemptsUsed,
          timestampIso: pdfRes.retrievedAtIso,
        });
        continue;
      }

      retrievedDocuments.push({
        url: release.url,
        finalUrl: pdfRes.finalUrl,
        httpStatus: pdfRes.httpStatus,
        contentType: pdfRes.contentType,
        byteLength: pdfRes.byteLength,
        sha256: pdfRes.sha256,
        retrievedAtIso: pdfRes.retrievedAtIso,
        title: `NHB RESIDEX Press Release (${release.quarterLabel})`,
      });

      const pdfText = extractPdfTextDeterministic(pdfRes.buffer, 50_000);
      const parsed = parseNhbResidexReleaseText({
        text: pdfText,
        quarterLabelHint: release.quarterLabel,
        sourceDocumentUrl: pdfRes.finalUrl,
        documentSha256: pdfRes.sha256,
      });
      parsedCount += parsed.parsedCount;
      duplicatesCollapsed += parsed.duplicatesCollapsed;
      validatedRecords.push(...parsed.validatedRecords);
      rejectedRecords.push(...parsed.rejectedRecords);
    }
  } else {
    deadLetters.push({
      url: nhbSeed,
      errorCode: nhbIndexRes.errorCode,
      errorMessage: nhbIndexRes.errorMessage,
      attemptsUsed: nhbIndexRes.attemptsUsed,
      timestampIso: nhbIndexRes.retrievedAtIso,
    });
  }

  // 2. Live RBI Press Releases Index Check for All-India HPI Press Releases
  const rbiSeed = 'https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx';
  discoveredUrls.push(rbiSeed);
  const rbiIndexRes = await safeFetchDocument({
    connectorId: 'RBI_NHB',
    url: rbiSeed,
    fetchImpl: options?.fetchImpl,
  });

  if (rbiIndexRes.ok) {
    retrievedDocuments.push({
      url: rbiSeed,
      finalUrl: rbiIndexRes.finalUrl,
      httpStatus: rbiIndexRes.httpStatus,
      contentType: rbiIndexRes.contentType,
      byteLength: rbiIndexRes.byteLength,
      sha256: rbiIndexRes.sha256,
      retrievedAtIso: rbiIndexRes.retrievedAtIso,
      title: 'RBI Official Press Releases Directory',
    });

    const rbiHtml = rbiIndexRes.buffer.toString('utf8');
    const hpiLinkRx = /<a\b[^>]*href=["']([^"']*BS_PressReleaseDisplay\.aspx\?prid=\d+[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let hm: RegExpExecArray | null;
    let rbiExtractedCount = 0;
    while ((hm = hpiLinkRx.exec(rbiHtml)) !== null && rbiExtractedCount < maxRbiReleases) {
      const label = hm[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!/house price index/i.test(label)) continue;
      const prUrl = new URL(hm[1], 'https://www.rbi.org.in/Scripts/').toString();
      discoveredUrls.push(prUrl);
      const prRes = await safeFetchDocument({
        connectorId: 'RBI_NHB',
        url: prUrl,
        fetchImpl: options?.fetchImpl,
      });
      if (prRes.ok) {
        rbiExtractedCount++;
        retrievedDocuments.push({
          url: prUrl,
          finalUrl: prRes.finalUrl,
          httpStatus: prRes.httpStatus,
          contentType: prRes.contentType,
          byteLength: prRes.byteLength,
          sha256: prRes.sha256,
          retrievedAtIso: prRes.retrievedAtIso,
          title: label.slice(0, 140),
        });
        const text = prRes.buffer.toString('utf8').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
        const parsedRbi = parseRbiHpiReleaseText({
          text,
          sourceDocumentUrl: prRes.finalUrl,
          documentSha256: prRes.sha256,
        });
        parsedCount += parsedRbi.parsedCount;
        duplicatesCollapsed += parsedRbi.duplicatesCollapsed;
        validatedRecords.push(...parsedRbi.validatedRecords);
        rejectedRecords.push(...parsedRbi.rejectedRecords);
      }
    }
  } else {
    deadLetters.push({
      url: rbiSeed,
      errorCode: rbiIndexRes.errorCode,
      errorMessage: rbiIndexRes.errorMessage,
      attemptsUsed: rbiIndexRes.attemptsUsed,
      timestampIso: rbiIndexRes.retrievedAtIso,
    });
  }

  return {
    connectorId: 'RBI_NHB',
    sourceCode: STAGE4E_CONNECTORS.RBI_NHB.sourceCode,
    runMode: 'LIVE_NETWORK',
    status: validatedRecords.length > 0 ? (deadLetters.length > 0 ? 'PARTIAL_WITH_ERRORS' : 'EXTRACTED') : 'FAILED',
    blockerReason: validatedRecords.length === 0 ? 'No valid RBI HPI or NHB RESIDEX indicators extracted.' : null,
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

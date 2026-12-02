/**
 * PROVENTA — Connector F: Gujarat IGR / gARVI Statutory Directory,
 * Registration Performance Metrics & Official Jantri Notifications.
 *
 * Lawfully retrieves ONLY CAPTCHA-free, OTP-free public resources on garvi.gujarat.gov.in:
 *  - FrmDailyData_New.aspx: Aggregate registration counts & processing metrics (NOT individual sales).
 *  - Download/HelpFile/gARVI_SRO_Office_list.xlsx: Official Sub-Registrar Office registry (OOXML).
 *  - PDF/GR_Jantry_2023.PDF & Download/HelpFile/Jantri2024%20Vandha%20Suchan%20GR%2020.11.2024.pdf:
 *    Official Jantri Government Resolution provenance (strictly guarded against scanned/OCR guessing).
 *
 * Explicitly verifies & reports CAPTCHA + OTP blocking on frmIndex2_New.aspx without bypass.
 */

import {
  STAGE4E_CONNECTORS,
  computeSha256,
  extractHtmlTables,
  extractPdfTextDeterministic,
  extractXlsxRowsDeterministic,
  garviStatutoryObservationSchema,
  normalizeIndianDateToIso,
  parseStrictNumber,
  safeFetchDocument,
  type ConnectorDeadLetterItem,
  type ConnectorExecutionReport,
  type ConnectorExtractedDocument,
  type ConnectorValidatedRecord,
  type GarviStatutoryObservation,
} from './connector-framework';

export interface GarviGateCheck {
  blocked: boolean;
  reason: string | null;
}

export function detectGarviIndex2Blocker(html: string): GarviGateCheck {
  const hasOtpButton = /BtnSendOTP|Send\s*OTP|txtmbNo|txtmobNo/i.test(html);
  const hasCaptchaControl = /ImageButton1|captcha|g-recaptcha|turnstile/i.test(html);
  if (hasOtpButton || hasCaptchaControl) {
    return {
      blocked: true,
      reason:
        'BLOCKED_REQUIRES_HUMAN_OR_PERMISSION: garvi.gujarat.gov.in Index-2 & Property Search require graphical CAPTCHA verification and citizen mobile OTP (BtnSendOTP / txtmbNo). Automated bypass is strictly prohibited; registered sale-deed count stays 0.',
    };
  }
  return { blocked: false, reason: null };
}

export interface ParsedGarviResult {
  parsedCount: number;
  validatedRecords: ConnectorValidatedRecord<GarviStatutoryObservation>[];
  rejectedRecords: Array<{ rawSnippet: string; errors: string[] }>;
  duplicatesCollapsed: number;
}

export function parseGarviDailyRegistrationStatsHtml(params: {
  html: string;
  sourceDocumentUrl: string;
  documentSha256: string;
  asOfDateIso?: string | null;
}): ParsedGarviResult {
  const tables = extractHtmlTables(params.html);
  const validatedRecords: ConnectorValidatedRecord<GarviStatutoryObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  const seenKeys = new Set<string>();
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  for (const table of tables) {
    const hdrJoined = table.headers.join(' ').toLowerCase();
    if (!/applications|property type|processed/i.test(hdrJoined)) continue;

    for (const row of table.rows) {
      if (row.length < 4) continue;
      const propertyType = (row[1]?.text || '').trim();
      if (!propertyType || /total|property type/i.test(propertyType)) continue;
      parsedCount++;

      const received = parseStrictNumber(row[2]?.text);
      const processed = parseStrictNumber(row[3]?.text);
      const maleOwnership = parseStrictNumber(row[9]?.text);
      const femaleOwnership = parseStrictNumber(row[10]?.text);
      const otherOwnership = parseStrictNumber(row[11]?.text);

      const obs: GarviStatutoryObservation = {
        datasetClass: 'OFFICIAL_MACRO_INDICATOR',
        treatedAsIndividualTransaction: false,
        authority: 'IGR_GUJARAT_GARVI',
        recordSubtype: 'REGISTRATION_PERFORMANCE_STATS',
        title: `Gujarat IGR Cumulative Public Metric: ${propertyType}`,
        district: 'Gujarat (Statewide Aggregate)',
        localityOrJurisdiction: 'All Gujarat Sub-Registrar Offices',
        officeAddress: null,
        statutoryStatus: 'AGGREGATE_PUBLIC_METRIC',
        publicationOrAsOfDateIso: params.asOfDateIso ?? null,
        metricsJson: {
          propertyType,
          applicationsReceived: received,
          applicationsProcessed: processed,
          avgApprovalTimeRaw: row[4]?.text || null,
          medianApprovalTimeRaw: row[5]?.text || null,
          maleOwnershipCount: maleOwnership,
          femaleOwnershipCount: femaleOwnership,
          otherOwnershipCount: otherOwnership,
        },
        extractionLimitationNote:
          'Statewide cumulative EODB/registration process telemetry only; contains zero individual sale considerations or property identifiers.',
        sourceDocumentUrl: params.sourceDocumentUrl,
        documentSha256: params.documentSha256,
      };

      const check = garviStatutoryObservationSchema.safeParse(obs);
      if (!check.success) {
        rejectedRecords.push({
          rawSnippet: row.map((c) => c.text).join(' | ').slice(0, 180),
          errors: check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
        });
        continue;
      }

      const dedupeKey = computeSha256(
        `GARVI|DAILY|${propertyType}|${received ?? ''}|${processed ?? ''}`
      ).slice(0, 24);
      if (seenKeys.has(dedupeKey)) {
        duplicatesCollapsed++;
        continue;
      }
      seenKeys.add(dedupeKey);

      validatedRecords.push({
        externalReferenceId: `garvi-daily-${dedupeKey.slice(0, 10)}`,
        dedupeKey,
        displayTitle: `[GARVI AGGREGATE METRIC] ${propertyType} (Received=${received ?? 'null'}, Processed=${processed ?? 'null'})`,
        localityOrRegion: 'Gujarat Statewide',
        districtOrState: 'Gujarat',
        validationStatus: 'VALIDATED',
        validationErrors: [],
        payload: check.data,
      });
    }
  }

  return { parsedCount, validatedRecords, rejectedRecords, duplicatesCollapsed };
}

export function parseGarviSroDirectoryXlsx(params: {
  buffer: Buffer;
  sourceDocumentUrl: string;
  documentSha256: string;
  priorityDistricts?: string[];
  maxRecords?: number;
}): ParsedGarviResult {
  const maxRecords = params.maxRecords ?? 25;
  const priorityDistricts = (params.priorityDistricts ?? ['ahmedabad', 'gandhinagar', 'અમદાવાદ', 'ગાંધીનગર']).map(
    (d) => d.toLowerCase()
  );
  const rows = extractXlsxRowsDeterministic(params.buffer, 25_000);
  const validatedRecords: ConnectorValidatedRecord<GarviStatutoryObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  const seenKeys = new Set<string>();
  let parsedCount = 0;
  let duplicatesCollapsed = 0;

  for (const row of rows) {
    if (validatedRecords.length >= maxRecords) break;
    const joined = row.join(' ').trim();
    if (!joined || /^sr\.?\s*no/i.test(row[0] || '')) continue;

    const lower = joined.toLowerCase();
    const matchesPriorityDistrict = priorityDistricts.some((d) => lower.includes(d));
    const looksLikeSroOffice = /(s\.?r\.?o|sub\s*registrar|registrar office|mamlatdar|seva\s*sadan|bahumali|lal\s*darwaja|apna\s*bazar|vastrapur|memnagar|odhav|paldi|sector-11|કચેરી)/i.test(
      joined
    );
    if (!matchesPriorityDistrict || !looksLikeSroOffice) continue;

    parsedCount++;
    const district =
      lower.includes('gandhinagar') || joined.includes('ગાંધીનગર')
        ? 'Gandhinagar'
        : lower.includes('ahmedabad') || joined.includes('અમદાવાદ')
          ? 'Ahmedabad'
          : 'Gujarat';

    // Identify cleanest office name & address fields from row cells
    const nonNumericCells = row.filter((c) => c.length > 2 && !/^\d{1,4}$/.test(c));
    const officeCell =
      nonNumericCells.find((c) => /s\.?r\.?o|sub\s*registrar|kalol|dahegam|ahmedabad|gandhinagar/i.test(c)) ||
      nonNumericCells[0] ||
      'Gujarat SRO';
    const addressCell =
      nonNumericCells.find((c) => c !== officeCell && c.length > 15) || officeCell;
    const jurisdictionHint = nonNumericCells
      .filter((c) => c !== officeCell && c !== addressCell)
      .slice(0, 3)
      .join(', ');

    const cleanOfficeTitle = officeCell.replace(/\s+/g, ' ').trim().slice(0, 140);
    const obs: GarviStatutoryObservation = {
      datasetClass: 'OFFICIAL_GUIDANCE_VALUE',
      treatedAsIndividualTransaction: false,
      authority: 'IGR_GUJARAT_GARVI',
      recordSubtype: 'SRO_OFFICE_DIRECTORY',
      title: `Official SRO Jurisdiction: ${cleanOfficeTitle}`,
      district,
      localityOrJurisdiction: jurisdictionHint ? jurisdictionHint.slice(0, 220) : `${district} Registration District`,
      officeAddress: addressCell.slice(0, 360),
      statutoryStatus: 'APPROVED_EFFECTIVE',
      publicationOrAsOfDateIso: null,
      metricsJson: {
        district,
        sroLabel: cleanOfficeTitle,
      },
      extractionLimitationNote:
        'Official Sub-Registrar Office registry metadata only; does not contain sale-deed consideration rows.',
      sourceDocumentUrl: params.sourceDocumentUrl,
      documentSha256: params.documentSha256,
    };

    const check = garviStatutoryObservationSchema.safeParse(obs);
    if (!check.success) {
      rejectedRecords.push({
        rawSnippet: joined.slice(0, 180),
        errors: check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
      continue;
    }

    const dedupeKey = computeSha256(`GARVI|SRO|${district}|${cleanOfficeTitle.toLowerCase()}`).slice(0, 24);
    if (seenKeys.has(dedupeKey)) {
      duplicatesCollapsed++;
      continue;
    }
    seenKeys.add(dedupeKey);

    validatedRecords.push({
      externalReferenceId: `garvi-sro-${district.toLowerCase()}-${dedupeKey.slice(0, 8)}`,
      dedupeKey,
      displayTitle: `[GARVI SRO] ${district}: ${cleanOfficeTitle.slice(0, 95)}`,
      localityOrRegion: cleanOfficeTitle.slice(0, 100),
      districtOrState: district,
      validationStatus: 'VALIDATED',
      validationErrors: [],
      payload: check.data,
    });
  }

  return { parsedCount, validatedRecords, rejectedRecords, duplicatesCollapsed };
}

export async function runGarviStatutoryLiveConnector(options?: {
  fetchImpl?: typeof fetch;
}): Promise<ConnectorExecutionReport<GarviStatutoryObservation>> {
  const startedAtIso = new Date().toISOString();
  const discoveredUrls = [...STAGE4E_CONNECTORS.GARVI_STATUTORY.seedUrls];
  const retrievedDocuments: ConnectorExtractedDocument[] = [];
  const deadLetters: ConnectorDeadLetterItem[] = [];
  const validatedRecords: ConnectorValidatedRecord<GarviStatutoryObservation>[] = [];
  const rejectedRecords: Array<{ rawSnippet: string; errors: string[] }> = [];
  let parsedCount = 0;
  let duplicatesCollapsed = 0;
  let blockerReason: string | null = null;

  // 1. Passively verify CAPTCHA / OTP gate on frmIndex2_New.aspx (never bypass)
  const index2Url = 'https://garvi.gujarat.gov.in/frmIndex2_New.aspx';
  const index2Res = await safeFetchDocument({
    connectorId: 'GARVI_STATUTORY',
    url: index2Url,
    fetchImpl: options?.fetchImpl,
  });
  if (index2Res.ok) {
    const gate = detectGarviIndex2Blocker(index2Res.buffer.toString('utf8'));
    if (gate.blocked) blockerReason = gate.reason;
  }

  // 2. Public Aggregate Registration Performance Statistics (FrmDailyData_New.aspx)
  const dailyUrl = 'https://garvi.gujarat.gov.in/FrmDailyData_New.aspx';
  const dailyRes = await safeFetchDocument({
    connectorId: 'GARVI_STATUTORY',
    url: dailyUrl,
    fetchImpl: options?.fetchImpl,
  });
  if (dailyRes.ok) {
    retrievedDocuments.push({
      url: dailyUrl,
      finalUrl: dailyRes.finalUrl,
      httpStatus: dailyRes.httpStatus,
      contentType: dailyRes.contentType,
      byteLength: dailyRes.byteLength,
      sha256: dailyRes.sha256,
      retrievedAtIso: dailyRes.retrievedAtIso,
      title: 'gARVI Daily Registration Performance Metrics',
    });
    const parsedDaily = parseGarviDailyRegistrationStatsHtml({
      html: dailyRes.buffer.toString('utf8'),
      sourceDocumentUrl: dailyRes.finalUrl,
      documentSha256: dailyRes.sha256,
      asOfDateIso: dailyRes.retrievedAtIso.slice(0, 10),
    });
    parsedCount += parsedDaily.parsedCount;
    duplicatesCollapsed += parsedDaily.duplicatesCollapsed;
    validatedRecords.push(...parsedDaily.validatedRecords);
    rejectedRecords.push(...parsedDaily.rejectedRecords);
  } else {
    deadLetters.push({
      url: dailyUrl,
      errorCode: dailyRes.errorCode,
      errorMessage: dailyRes.errorMessage,
      attemptsUsed: dailyRes.attemptsUsed,
      timestampIso: dailyRes.retrievedAtIso,
    });
  }

  // 3. Official SRO Directory XLSX (Ahmedabad & Gandhinagar SRO jurisdictions)
  const sroUrl = 'https://garvi.gujarat.gov.in/Download/HelpFile/gARVI_SRO_Office_list.xlsx';
  const sroRes = await safeFetchDocument({
    connectorId: 'GARVI_STATUTORY',
    url: sroUrl,
    fetchImpl: options?.fetchImpl,
  });
  if (sroRes.ok) {
    retrievedDocuments.push({
      url: sroUrl,
      finalUrl: sroRes.finalUrl,
      httpStatus: sroRes.httpStatus,
      contentType: sroRes.contentType,
      byteLength: sroRes.byteLength,
      sha256: sroRes.sha256,
      retrievedAtIso: sroRes.retrievedAtIso,
      title: 'Gujarat Sub-Registrar Office Directory (XLSX)',
    });
    const parsedSro = parseGarviSroDirectoryXlsx({
      buffer: sroRes.buffer,
      sourceDocumentUrl: sroRes.finalUrl,
      documentSha256: sroRes.sha256,
    });
    parsedCount += parsedSro.parsedCount;
    duplicatesCollapsed += parsedSro.duplicatesCollapsed;
    validatedRecords.push(...parsedSro.validatedRecords);
    rejectedRecords.push(...parsedSro.rejectedRecords);
  } else {
    deadLetters.push({
      url: sroUrl,
      errorCode: sroRes.errorCode,
      errorMessage: sroRes.errorMessage,
      attemptsUsed: sroRes.attemptsUsed,
      timestampIso: sroRes.retrievedAtIso,
    });
  }

  // 4. Official Jantri 2023 & Proposed Jantri 2024 Government Resolutions (document provenance + OCR notice)
  const jantriDocs: Array<{
    url: string;
    title: string;
    statutoryStatus: GarviStatutoryObservation['statutoryStatus'];
    dateIso: string | null;
  }> = [
    {
      url: 'https://garvi.gujarat.gov.in/PDF/GR_Jantry_2023.PDF',
      title: 'Gujarat Revenue Dept Jantri 2023 Government Resolution (GR_Jantry_2023.PDF)',
      statutoryStatus: 'APPROVED_EFFECTIVE',
      dateIso: normalizeIndianDateToIso('2023-04-15'),
    },
    {
      url: 'https://garvi.gujarat.gov.in/Download/HelpFile/Jantri2024%20Vandha%20Suchan%20GR%2020.11.2024.pdf',
      title: 'Gujarat Draft Jantri 2024 Objection Invitation GR (20-11-2024)',
      statutoryStatus: 'PROPOSED_OBJECTION_DRAFT',
      dateIso: normalizeIndianDateToIso('20/11/2024'),
    },
  ];

  for (const docMeta of jantriDocs) {
    const pdfRes = await safeFetchDocument({
      connectorId: 'GARVI_STATUTORY',
      url: docMeta.url,
      fetchImpl: options?.fetchImpl,
    });
    if (!pdfRes.ok) {
      deadLetters.push({
        url: docMeta.url,
        errorCode: pdfRes.errorCode,
        errorMessage: pdfRes.errorMessage,
        attemptsUsed: pdfRes.attemptsUsed,
        timestampIso: pdfRes.retrievedAtIso,
      });
      continue;
    }
    retrievedDocuments.push({
      url: docMeta.url,
      finalUrl: pdfRes.finalUrl,
      httpStatus: pdfRes.httpStatus,
      contentType: pdfRes.contentType,
      byteLength: pdfRes.byteLength,
      sha256: pdfRes.sha256,
      retrievedAtIso: pdfRes.retrievedAtIso,
      title: docMeta.title,
    });
    const extractedTxt = extractPdfTextDeterministic(pdfRes.buffer, 20_000);
    parsedCount++;
    const obs: GarviStatutoryObservation = {
      datasetClass: 'OFFICIAL_GUIDANCE_VALUE',
      treatedAsIndividualTransaction: false,
      authority: 'IGR_GUJARAT_GARVI',
      recordSubtype: 'JANTRI_GR_NOTIFICATION',
      title: docMeta.title,
      district: 'Gujarat Statewide',
      localityOrJurisdiction: 'Gujarat Jantri Statutory Schedule Framework',
      officeAddress: null,
      statutoryStatus: docMeta.statutoryStatus,
      publicationOrAsOfDateIso: docMeta.dateIso,
      metricsJson: {
        byteLength: pdfRes.byteLength,
        deterministicAsciiTextLength: extractedTxt.length,
        requiresManualOrGujaratiOcr: extractedTxt.length < 100,
      },
      extractionLimitationNote:
        extractedTxt.length < 100
          ? 'Document retrieved & SHA-256 verified, but uses Gujarati Type0/scanned encoding; rate extraction requires verified Gujarati OCR/human review rather than guessing.'
          : null,
      sourceDocumentUrl: pdfRes.finalUrl,
      documentSha256: pdfRes.sha256,
    };
    const check = garviStatutoryObservationSchema.safeParse(obs);
    if (check.success) {
      const dedupeKey = computeSha256(`GARVI|GR|${docMeta.url}|${pdfRes.sha256}`).slice(0, 24);
      validatedRecords.push({
        externalReferenceId: `garvi-gr-${dedupeKey.slice(0, 10)}`,
        dedupeKey,
        displayTitle: `[GARVI ${docMeta.statutoryStatus}] ${docMeta.title}`,
        localityOrRegion: 'Gujarat Jantri Statutory Framework',
        districtOrState: 'Gujarat',
        validationStatus: 'VALIDATED',
        validationErrors: [],
        payload: check.data,
      });
    }
  }

  return {
    connectorId: 'GARVI_STATUTORY',
    sourceCode: STAGE4E_CONNECTORS.GARVI_STATUTORY.sourceCode,
    runMode: 'LIVE_NETWORK',
    status: validatedRecords.length > 0 ? (deadLetters.length > 0 ? 'PARTIAL_WITH_ERRORS' : 'EXTRACTED') : 'FAILED',
    blockerReason,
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

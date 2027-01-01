/**
 * PROVENTA — Stage E.1: Zero-Dependency Safe CSV / JSON Parser for GujRERA Imports
 *
 * Strictly preserves null for missing fields (never invents dates, areas, or statuses)
 * and emits per-field provenance (SOURCE_SUPPLIED | MISSING_NOT_DISCLOSED).
 */

import { z } from 'zod';

export const gujReraImportRecordSchema = z.object({
  reraNumber: z.string().trim().min(1).max(100),
  projectName: z.string().trim().min(2).max(200),
  registeredName: z.string().trim().max(200).optional().nullable(),
  promoterName: z.string().trim().max(200).optional().nullable(),
  promoterType: z.string().trim().max(60).optional().nullable(),
  publicContactInfo: z.string().trim().max(300).optional().nullable(),
  projectCategory: z.string().trim().max(80).optional().nullable(),
  projectPhase: z.string().trim().max(60).optional().nullable(),
  registeredAddress: z.string().trim().max(400).optional().nullable(),
  district: z.string().trim().max(80).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  taluka: z.string().trim().max(80).optional().nullable(),
  locality: z.string().trim().max(120).optional().nullable(),
  pinCode: z.string().trim().max(12).optional().nullable(),
  surveyOrPlotRef: z.string().trim().max(160).optional().nullable(),
  registrationDate: z.string().trim().optional().nullable(),
  proposedCompletionDate: z.string().trim().optional().nullable(),
  actualCompletionDate: z.string().trim().optional().nullable(),
  possessionStatus: z.string().trim().max(80).optional().nullable(),
  totalUnits: z.coerce.number().int().nonnegative().max(100_000).optional().nullable(),
  totalTowers: z.coerce.number().int().nonnegative().max(1_000).optional().nullable(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  sourceDocumentUrl: z.string().trim().url().optional().nullable(),
  sourceDocumentTitle: z.string().trim().max(240).optional().nullable(),
  sourceDocumentSha256: z.string().trim().regex(/^[a-fA-F0-9]{64}$/).optional().nullable(),
  disclosedProgressPct: z.coerce.number().min(0).max(100).optional().nullable(),
  reportingPeriod: z.string().trim().max(40).optional().nullable(),
  disclosureType: z
    .enum([
      'QPR', 'FORM_1_ARCHITECT', 'FORM_2_ENGINEER', 'FORM_3_CA', 'FORM_5_AUDIT',
      'EXTENSION_APPLICATION', 'EXTENSION_DECISION', 'AMENDMENT', 'APPROVED_PLAN', 'COMPLETION_CERT',
    ])
    .optional()
    .nullable(),
  certifyingPartyName: z.string().trim().max(160).optional().nullable(),
  certifyingPartyRegNo: z.string().trim().max(80).optional().nullable(),
});

export type GujReraImportRecord = z.infer<typeof gujReraImportRecordSchema>;

export function buildFieldProvenance(
  record: Record<string, unknown>,
  sourceCode: string
): Record<string, { status: 'SOURCE_SUPPLIED' | 'MISSING_NOT_DISCLOSED'; sourceCode: string }> {
  const out: Record<string, { status: 'SOURCE_SUPPLIED' | 'MISSING_NOT_DISCLOSED'; sourceCode: string }> = {};
  for (const [k, v] of Object.entries(record)) {
    const present = v !== null && v !== undefined && String(v).trim() !== '';
    out[k] = {
      status: present ? 'SOURCE_SUPPLIED' : 'MISSING_NOT_DISCLOSED',
      sourceCode,
    };
  }
  return out;
}

/**
 * Safe RFC-4180 CSV parser (handles quoted fields, escaped quotes, CRLF/LF).
 */
export function parseCsvRows(csvText: string): Array<Record<string, string | null>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"' && csvText[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csvText[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  if (rows.length < 2) return [];

  const headerMap: Record<string, string> = {
    reranumber: 'reraNumber',
    rera_number: 'reraNumber',
    rerano: 'reraNumber',
    registration_no: 'reraNumber',
    projectname: 'projectName',
    project_name: 'projectName',
    registeredname: 'registeredName',
    registered_name: 'registeredName',
    promotername: 'promoterName',
    promoter_name: 'promoterName',
    developer: 'promoterName',
    promotertype: 'promoterType',
    promoter_type: 'promoterType',
    publiccontactinfo: 'publicContactInfo',
    public_contact_info: 'publicContactInfo',
    projectcategory: 'projectCategory',
    project_category: 'projectCategory',
    projectphase: 'projectPhase',
    project_phase: 'projectPhase',
    registeredaddress: 'registeredAddress',
    registered_address: 'registeredAddress',
    district: 'district',
    city: 'city',
    taluka: 'taluka',
    locality: 'locality',
    pincode: 'pinCode',
    pin_code: 'pinCode',
    surveyorplotref: 'surveyOrPlotRef',
    survey_or_plot_ref: 'surveyOrPlotRef',
    registrationdate: 'registrationDate',
    registration_date: 'registrationDate',
    proposedcompletiondate: 'proposedCompletionDate',
    proposed_completion_date: 'proposedCompletionDate',
    actualcompletiondate: 'actualCompletionDate',
    actual_completion_date: 'actualCompletionDate',
    possessionstatus: 'possessionStatus',
    possession_status: 'possessionStatus',
    totalunits: 'totalUnits',
    total_units: 'totalUnits',
    totaltowers: 'totalTowers',
    total_towers: 'totalTowers',
    latitude: 'latitude',
    longitude: 'longitude',
    sourcedocumenturl: 'sourceDocumentUrl',
    source_document_url: 'sourceDocumentUrl',
    sourcedocumenttitle: 'sourceDocumentTitle',
    source_document_title: 'sourceDocumentTitle',
    sourcedocumentsha256: 'sourceDocumentSha256',
    source_document_sha256: 'sourceDocumentSha256',
    disclosedprogresspct: 'disclosedProgressPct',
    disclosed_progress_pct: 'disclosedProgressPct',
    reportingperiod: 'reportingPeriod',
    reporting_period: 'reportingPeriod',
    disclosuretype: 'disclosureType',
    disclosure_type: 'disclosureType',
    certifyingpartyname: 'certifyingPartyName',
    certifying_party_name: 'certifyingPartyName',
    certifyingpartyregno: 'certifyingPartyRegNo',
    certifying_party_reg_no: 'certifyingPartyRegNo',
  };

  const headers = rows[0].map((h) => {
    const key = h.toLowerCase().replace(/[^a-z0-9_]/g, '');
    return headerMap[key] ?? h;
  });

  return rows.slice(1).map((r) => {
    const obj: Record<string, string | null> = {};
    for (let i = 0; i < headers.length; i++) {
      const val = r[i] ?? '';
      obj[headers[i]] = val === '' ? null : val;
    }
    return obj;
  });
}

export function parseSafeIsoDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(s);
  if (dmy) {
    const dt = new Date(Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(s);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

import type { GeneratedRiskFinding } from '../types';

export interface TitleRecordInput {
  id?: string;
  surveyNumber?: string | null;
  blockNumber?: string | null;
  citySurveyNumber?: string | null;
  tpNumber?: string | null;
  fpNumber?: string | null;
  plotNumber?: string | null;
  villageOrWard?: string | null;
  district?: string | null;
  areaSqM?: number | null;
  recordedOwners: string[];
  encumbranceType?: string | null; // MORTGAGE, CHARGE, LIEN, ACQUISITION, RESERVATION, NONE_FOUND_ONLINE
  encumbranceDetails?: string | null;
  recordDate?: string | Date | null;
  sourceDocumentId?: string | null;
  pageNumber?: number | null;
}

export interface TitleEngineInput {
  subjectName: string;
  expectedSurveyNumbers: string[];
  records: TitleRecordInput[];
  uploadedDocumentCategories: string[];
}

export interface TitleEngineOutput {
  findings: GeneratedRiskFinding[];
  missingDocuments: string[];
  titleClearanceDisclaimer: string;
}

const REQUIRED_TITLE_DOCUMENTS: Array<{ category: string; label: string }> = [
  { category: 'VF_7_12', label: 'Certified Village Form 7/12 (or City Survey Property Card)' },
  { category: 'INDEX_II', label: 'Certified Index-II / Sub-Registrar Search (30-Year Chain)' },
  { category: 'EC', label: 'Non-Encumbrance Certificate (GARVI 2.0 / Sub-Registrar)' },
  { category: 'TITLE_DEED', label: 'Registered Title / Sale Deed & Conveyance Chain' },
];

function normalizeIdentifier(val?: string | null): string {
  return (val || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

function normalizeOwnerName(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ');
}

/**
 * ENGINE A — TITLE & LAND INTELLIGENCE
 * Never declares "clear title" solely from absence of online adverse records.
 */
export function runTitleAndLandEngine(input: TitleEngineInput): TitleEngineOutput {
  const findings: GeneratedRiskFinding[] = [];
  const uploadedSet = new Set(input.uploadedDocumentCategories.map((c) => c.toUpperCase()));

  const missingDocuments: string[] = [];
  for (const req of REQUIRED_TITLE_DOCUMENTS) {
    const satisfied =
      uploadedSet.has(req.category) ||
      (req.category === 'VF_7_12' && uploadedSet.has('PROPERTY_CARD')) ||
      (req.category === 'TITLE_DEED' && uploadedSet.has('SALE_DEED'));
    if (!satisfied) {
      missingDocuments.push(req.label);
    }
  }

  // 1. No title records available -> Explicit INSUFFICIENT_INFORMATION (never clear title)
  if (input.records.length === 0) {
    findings.push({
      engine: 'TITLE',
      classification: 'INSUFFICIENT_INFORMATION',
      severity: 'MODERATE',
      isCriticalOverride: false,
      title: 'Title & Land Records Incomplete — Certified Search Required',
      description:
        'No verified 7/12, Property Card, Index-II, or title deed records have been ingested for this investigation. AnyRoR and GARVI 2.0 are CAPTCHA/OTP-gated; absence of online data does not indicate clear or marketable title.',
      confidence: 'HIGH',
      requiredVerification:
        'Upload certified Village Form 7/12 (or City Survey Property Card), 30-year Index-II / Encumbrance Certificate from GARVI 2.0, and registered conveyance deeds for independent advocate title verification.',
    });

    return {
      findings,
      missingDocuments,
      titleClearanceDisclaimer:
        'INCOMPLETE TITLE INVESTIGATION: No clear title determination can be made without certified 30-year sub-registrar searches and an advocate title opinion.',
    };
  }

  // 2. Survey / Block / FP identifier cross-check against expected investigation identifiers
  const observedSurveys = new Set(
    input.records
      .map((r) => normalizeIdentifier(r.surveyNumber || r.citySurveyNumber || r.fpNumber))
      .filter(Boolean)
  );
  const expectedSurveys = input.expectedSurveyNumbers.map(normalizeIdentifier).filter(Boolean);
  for (const exp of expectedSurveys) {
    if (observedSurveys.size > 0 && !observedSurveys.has(exp)) {
      findings.push({
        engine: 'TITLE',
        classification: 'DOCUMENTARY_INCONSISTENCY',
        severity: 'HIGH',
        isCriticalOverride: false,
        title: `Property Identifier Mismatch: Survey/Parcel ${exp} Not Found in Submitted Records`,
        description: `Expected parcel identifier "${exp}" does not match the identifiers extracted from submitted title records (${Array.from(observedSurveys).join(', ')}).`,
        confidence: 'HIGH',
        requiredVerification:
          'Reconcile Survey/Block/FP/City Survey numbers across NA order, sanctioned plan, RERA registration, and registered sale deed.',
      });
    }
  }

  // 3. Area discrepancy check (> 3% variance across submitted records for the same parcel)
  const areas = input.records
    .filter((r) => typeof r.areaSqM === 'number' && r.areaSqM > 0)
    .map((r) => ({ area: r.areaSqM as number, docId: r.sourceDocumentId, page: r.pageNumber }));
  if (areas.length >= 2) {
    const minArea = Math.min(...areas.map((a) => a.area));
    const maxArea = Math.max(...areas.map((a) => a.area));
    const diffPct = ((maxArea - minArea) / minArea) * 100;
    if (diffPct > 3) {
      findings.push({
        engine: 'TITLE',
        classification: 'DOCUMENTARY_INCONSISTENCY',
        severity: diffPct > 10 ? 'HIGH' : 'MODERATE',
        isCriticalOverride: false,
        title: `Land Area Discrepancy Across Title Documents (${diffPct.toFixed(1)}% Variance)`,
        description: `Submitted title records disclose conflicting land areas ranging from ${minArea.toFixed(2)} sq.m to ${maxArea.toFixed(2)} sq.m.`,
        calculation: {
          originalFigure: `${minArea.toFixed(2)} sq.m`,
          comparisonFigure: `${maxArea.toFixed(2)} sq.m`,
          formula: '(maxArea - minArea) / minArea × 100',
          difference: `${(maxArea - minArea).toFixed(2)} sq.m (${diffPct.toFixed(1)}%)`,
        },
        evidenceDocumentId: areas[0].docId,
        evidencePageNumber: areas[0].page,
        confidence: 'HIGH',
        requiredVerification:
          'Verify DILR measurement sheet, TP scheme redistribution statement (Form F), and latest 7/12 / Property Card area.',
      });
    }
  }

  // 4. Owner name continuity / title-chain gap detection across chronological records
  const datedRecords = [...input.records]
    .filter((r) => r.recordedOwners.length > 0)
    .sort((a, b) => {
      const ta = a.recordDate ? new Date(a.recordDate).getTime() : 0;
      const tb = b.recordDate ? new Date(b.recordDate).getTime() : 0;
      return ta - tb;
    });

  if (datedRecords.length >= 2) {
    for (let i = 1; i < datedRecords.length; i++) {
      const prevOwners = new Set(datedRecords[i - 1].recordedOwners.map(normalizeOwnerName));
      const currOwners = datedRecords[i].recordedOwners.map(normalizeOwnerName);
      const hasOverlap = currOwners.some((o) => prevOwners.has(o));
      if (!hasOverlap) {
        findings.push({
          engine: 'TITLE',
          classification: 'DOCUMENTARY_INCONSISTENCY',
          severity: 'CRITICAL',
          isCriticalOverride: true,
          title: 'Potential Title-Chain Gap Between Consecutive Ownership Records',
          description: `Ownership changed from [${datedRecords[i - 1].recordedOwners.join(', ')}] to [${datedRecords[i].recordedOwners.join(', ')}] without an intermediate link or overlapping grantor/grantee in the submitted record set.`,
          evidenceDocumentId: datedRecords[i].sourceDocumentId,
          evidencePageNumber: datedRecords[i].pageNumber,
          confidence: 'MEDIUM',
          requiredVerification:
            'Obtain certified intervening sale deed, succession/heirship entry (VF-6 mutation), or amalgamation deed to establish unbroken 30-year chain of title.',
        });
      }
    }
  }

  // 5. Encumbrances, Mortgages, Acquisitions & Reservations
  for (const rec of input.records) {
    const enc = (rec.encumbranceType || '').toUpperCase();
    if (!enc || enc === 'NONE_FOUND_ONLINE') continue;

    if (enc === 'ACQUISITION' || enc === 'RESERVATION') {
      findings.push({
        engine: 'TITLE',
        classification: 'POTENTIAL_RISK_INDICATOR',
        severity: 'CRITICAL',
        isCriticalOverride: true,
        title: `Land ${enc === 'ACQUISITION' ? 'Acquisition' : 'Statutory Reservation'} Indicator Recorded`,
        description:
          rec.encumbranceDetails ||
          `Record for parcel ${rec.surveyNumber || rec.fpNumber || 'subject land'} indicates an active ${enc.toLowerCase()} restriction.`,
        evidenceDocumentId: rec.sourceDocumentId,
        evidencePageNumber: rec.pageNumber,
        confidence: 'HIGH',
        requiredVerification:
          'Verify AUDA/GUDA/Revenue gazette notification and confirm release/de-reservation order before proceeding.',
      });
    } else if (enc === 'MORTGAGE' || enc === 'CHARGE' || enc === 'LIEN') {
      findings.push({
        engine: 'TITLE',
        classification: 'POTENTIAL_RISK_INDICATOR',
        severity: 'HIGH',
        isCriticalOverride: false,
        title: `Registered ${enc} / Encumbrance Identified`,
        description:
          rec.encumbranceDetails ||
          `Submitted record indicates an active ${enc.toLowerCase()} against parcel ${rec.surveyNumber || rec.fpNumber || 'subject land'}.`,
        evidenceDocumentId: rec.sourceDocumentId,
        evidencePageNumber: rec.pageNumber,
        confidence: 'HIGH',
        requiredVerification:
          'Obtain lender No-Objection Certificate (NOC), mortgage release deed / satisfaction of charge (MCA CHG-4), and updated Index-II.',
      });
    }
  }

  // 6. Missing document alert
  if (missingDocuments.length > 0) {
    findings.push({
      engine: 'TITLE',
      classification: 'INSUFFICIENT_INFORMATION',
      severity: 'MODERATE',
      isCriticalOverride: false,
      title: `Missing Core Title Documents (${missingDocuments.length})`,
      description: `The following statutory title documents have not yet been supplied: ${missingDocuments.join('; ')}.`,
      confidence: 'HIGH',
      requiredVerification:
        'Upload certified copies of all missing statutory records before relying on preliminary title observations.',
    });
  }

  return {
    findings,
    missingDocuments,
    titleClearanceDisclaimer:
      'IMPORTANT: Absence of adverse online entries does NOT establish clear or marketable title. Independent 30-year sub-registrar search and advocate title opinion remain mandatory.',
  };
}

import type { GeneratedRiskFinding, RiskConfidence } from '../types';

export type LitigationProceduralStatus =
  | 'PENDING'
  | 'DISPOSED'
  | 'STAYED'
  | 'APPEALED'
  | 'FINAL'
  | 'WITHDRAWN';

export type LitigationFindingNature =
  | 'ALLEGATION_UNADJUDICATED'
  | 'INTERIM_ORDER'
  | 'FINAL_JUDICIAL_FINDING'
  | 'REGULATORY_ORDER';

export interface LitigationCaseInput {
  id?: string;
  caseNumber: string;
  courtOrTribunal: string;
  parties: string[];
  filingDate?: string | Date | null;
  category:
    | 'LAND_OWNERSHIP'
    | 'TITLE_DISPUTE'
    | 'POSSESSION'
    | 'CONSTRUCTION'
    | 'RERA_COMPLIANCE'
    | 'INSOLVENCY'
    | 'RECOVERY'
    | 'CONSUMER'
    | 'ENVIRONMENTAL_PLANNING'
    | 'OTHER';
  proceduralStatus: LitigationProceduralStatus;
  findingNature: LitigationFindingNature;
  latestOrderSummary?: string | null;
  nextHearingDate?: string | Date | null;
  entityMatchConfidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'AMBIGUOUS';
  entityMatchEvidence: string;
  sourceUrl?: string | null;
  riskDocumentId?: string | null;
}

export interface EntityMatchEvaluation {
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'AMBIGUOUS';
  basis: string;
  requiresHumanConfirmation: boolean;
}

/**
 * Strict entity resolution helper: NEVER attributes a case with HIGH confidence
 * solely on name similarity without a secondary corroborating identifier (CIN, RERA,
 * Survey No, Registered Address, or verified party match).
 */
export function evaluateLitigationEntityMatch(params: {
  targetName: string;
  casePartyName: string;
  corroboratingIdentifiers: {
    cinMatched?: boolean;
    reraMatched?: boolean;
    surveyNumberMatched?: boolean;
    addressMatched?: boolean;
  };
}): EntityMatchEvaluation {
  const normTarget = params.targetName.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '');
  const normParty = params.casePartyName.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '');
  const exactName = normTarget.length > 0 && normTarget === normParty;
  const partialName =
    normTarget.length >= 4 && (normParty.includes(normTarget) || normTarget.includes(normParty));

  const corr = params.corroboratingIdentifiers;
  const corrList: string[] = [];
  if (corr.cinMatched) corrList.push('CIN');
  if (corr.reraMatched) corrList.push('RERA Registration No');
  if (corr.surveyNumberMatched) corrList.push('Survey/Parcel No');
  if (corr.addressMatched) corrList.push('Registered Address');

  if ((exactName || partialName) && corrList.length > 0) {
    return {
      confidence: 'HIGH',
      basis: `Party name matched with secondary corroboration (${corrList.join(', ')}).`,
      requiresHumanConfirmation: false,
    };
  }

  if (exactName) {
    return {
      confidence: 'AMBIGUOUS',
      basis:
        'Name-only match without secondary identifier (CIN, RERA ID, Survey No, or Address). Must be confirmed by reviewer to avoid homonym misattribution.',
      requiresHumanConfirmation: true,
    };
  }

  if (partialName) {
    return {
      confidence: 'LOW',
      basis:
        'Partial name overlap only; high risk of similarly named unrelated individual or entity. Do not attribute without certified pleading check.',
      requiresHumanConfirmation: true,
    };
  }

  return {
    confidence: 'LOW',
    basis: 'No verified entity match.',
    requiresHumanConfirmation: true,
  };
}

/**
 * ENGINE B — LITIGATION & LEGAL INTELLIGENCE
 * Strictly distinguishes pending allegations from final judicial findings.
 */
export function runLitigationEngine(params: {
  cases: LitigationCaseInput[];
  automatedEcourtsAvailable: boolean;
}): GeneratedRiskFinding[] {
  const findings: GeneratedRiskFinding[] = [];

  if (params.cases.length === 0) {
    findings.push({
      engine: 'LITIGATION',
      classification: 'INSUFFICIENT_INFORMATION',
      severity: 'LOW',
      isCriticalOverride: false,
      title: params.automatedEcourtsAvailable
        ? 'No Litigation Cases Linked — Independent Cause-List Check Advised'
        : 'Automated eCourts / High Court Search Unavailable (CAPTCHA-Gated)',
      description: params.automatedEcourtsAvailable
        ? 'No court or tribunal proceedings are currently attached to this investigation.'
        : 'eCourts District Courts and Gujarat High Court portals are protected by visual CAPTCHAs and cannot be scraped automatically. No court cases have been uploaded for analysis.',
      confidence: 'HIGH',
      requiredVerification:
        'Conduct manual eCourts, Gujarat High Court, GujRERA Adjudicating Officer, and NCLT searches and upload relevant orders/case status PDFs.',
    });
    return findings;
  }

  for (const c of params.cases) {
    // Ambiguous / low-confidence name-only match: NEVER attribute as confirmed risk
    if (c.entityMatchConfidence === 'AMBIGUOUS' || c.entityMatchConfidence === 'LOW') {
      findings.push({
        engine: 'LITIGATION',
        classification: 'INSUFFICIENT_INFORMATION',
        severity: 'LOW',
        isCriticalOverride: false,
        title: `Unconfirmed Name-Similarity Match: ${c.caseNumber} (${c.courtOrTribunal})`,
        description: `Case ${c.caseNumber} has only a ${c.entityMatchConfidence} entity match (${c.entityMatchEvidence}). Not attributed to the subject developer/project pending human confirmation.`,
        sourceUrl: c.sourceUrl,
        evidenceDocumentId: c.riskDocumentId,
        confidence: 'LOW',
        requiredVerification:
          'Verify party PAN/CIN, registered address, or property survey number in the case pleading before attributing this proceeding.',
      });
      continue;
    }

    const isPendingOrActive =
      c.proceduralStatus === 'PENDING' ||
      c.proceduralStatus === 'STAYED' ||
      c.proceduralStatus === 'APPEALED';

    const statusNote =
      c.proceduralStatus === 'PENDING' || c.findingNature === 'ALLEGATION_UNADJUDICATED'
        ? 'Note: Matter is pending adjudication; allegations in pleadings do not constitute an established judicial finding.'
        : `Procedural status: ${c.proceduralStatus} (${c.findingNature}).`;

    // Critical Override 1: Active Insolvency / CIRP (NCLT / IBBI)
    if (c.category === 'INSOLVENCY' && isPendingOrActive) {
      findings.push({
        engine: 'LITIGATION',
        classification:
          c.findingNature === 'FINAL_JUDICIAL_FINDING' || c.findingNature === 'INTERIM_ORDER'
            ? 'CONFIRMED_STATUTORY_NON_COMPLIANCE'
            : 'POTENTIAL_RISK_INDICATOR',
        severity: 'CRITICAL',
        isCriticalOverride: c.findingNature !== 'ALLEGATION_UNADJUDICATED',
        title: `Insolvency / CIRP Proceeding (${c.proceduralStatus}): ${c.caseNumber}`,
        description: `${c.courtOrTribunal} proceeding ${c.caseNumber} involving [${c.parties.join(' vs ')}]. ${c.latestOrderSummary || ''} ${statusNote}`,
        sourceUrl: c.sourceUrl,
        evidenceDocumentId: c.riskDocumentId,
        confidence: c.entityMatchConfidence as RiskConfidence,
        requiredVerification:
          'Obtain latest NCLT admission/moratorium order and IBBI CIRP status immediately.',
      });
      continue;
    }

    // Critical Override 2: Active Stay / Injunction on Title or Land Ownership
    if (
      c.proceduralStatus === 'STAYED' &&
      (c.category === 'TITLE_DISPUTE' || c.category === 'LAND_OWNERSHIP')
    ) {
      findings.push({
        engine: 'LITIGATION',
        classification: 'POTENTIAL_RISK_INDICATOR',
        severity: 'CRITICAL',
        isCriticalOverride: true,
        title: `Active Judicial Stay on ${c.category.replace('_', ' ')}: ${c.caseNumber}`,
        description: `${c.courtOrTribunal} stay order in ${c.caseNumber} (${c.parties.join(' vs ')}). ${c.latestOrderSummary || ''} ${statusNote}`,
        sourceUrl: c.sourceUrl,
        evidenceDocumentId: c.riskDocumentId,
        confidence: c.entityMatchConfidence as RiskConfidence,
        requiredVerification:
          'Obtain certified copy of the interim stay/status-quo order and confirm scope over the subject parcel.',
      });
      continue;
    }

    // Standard classification for active vs disposed matters
    const severity = !isPendingOrActive
      ? 'LOW'
      : c.category === 'TITLE_DISPUTE' || c.category === 'LAND_OWNERSHIP' || c.category === 'RECOVERY'
        ? 'HIGH'
        : c.category === 'RERA_COMPLIANCE' || c.category === 'POSSESSION'
          ? 'ELEVATED'
          : 'MODERATE';

    findings.push({
      engine: 'LITIGATION',
      classification:
        c.findingNature === 'REGULATORY_ORDER'
          ? 'CONFIRMED_STATUTORY_NON_COMPLIANCE'
          : 'POTENTIAL_RISK_INDICATOR',
      severity,
      isCriticalOverride: false,
      title: `${c.category.replace(/_/g, ' ')} Proceeding (${c.proceduralStatus}): ${c.caseNumber}`,
      description: `${c.courtOrTribunal} — ${c.parties.join(' vs ')}. ${c.latestOrderSummary || 'Order summary pending extraction.'} ${statusNote}`,
      sourceUrl: c.sourceUrl,
      evidenceDocumentId: c.riskDocumentId,
      confidence: c.entityMatchConfidence as RiskConfidence,
      requiredVerification: isPendingOrActive
        ? 'Review latest order sheet and monitor next hearing date.'
        : 'Confirm final disposal terms and verify no pending appeal exists.',
    });
  }

  return findings;
}

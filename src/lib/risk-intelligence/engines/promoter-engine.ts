import type { GeneratedRiskFinding } from '../types';

export interface PromoterEntityNode {
  id: string;
  entityType: 'PROMOTER' | 'COMPANY' | 'DIRECTOR' | 'PROJECT' | 'LAND_PARCEL' | 'LITIGATION' | 'REGULATORY_ORDER';
  displayName: string;
  identifierType?: string | null;
  identifierValue?: string | null;
  relationshipType?: string | null;
  parentLinkId?: string | null;
  matchBasis: string;
  matchConfidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'AMBIGUOUS';
}

export interface PromoterIntegrityInput {
  developerName?: string | null;
  promoterName?: string | null;
  companyCin?: string | null;
  mcaStatus?: 'ACTIVE' | 'STRIKE_OFF' | 'UNDER_CIRP' | 'DISSOLVED' | 'UNKNOWN';
  historicalProjectsCount?: number;
  delayedProjectsCount?: number;
  associatedLitigationCount?: number;
  regulatoryPenaltiesCount?: number;
  entityGraph: PromoterEntityNode[];
}

/**
 * ENGINE E — BUILDER & PROMOTER INTEGRITY INTELLIGENCE
 * Connects Promoter -> Company -> Project -> Land -> Litigation -> Regulatory Action
 * while strictly respecting separate corporate legal personality (never automatically
 * imputing liabilities of one entity to another associated entity).
 */
export function runPromoterIntegrityEngine(input: PromoterIntegrityInput): GeneratedRiskFinding[] {
  const findings: GeneratedRiskFinding[] = [];

  if (!input.developerName && !input.promoterName && !input.companyCin) {
    findings.push({
      engine: 'PROMOTER_INTEGRITY',
      classification: 'INSUFFICIENT_INFORMATION',
      severity: 'MODERATE',
      isCriticalOverride: false,
      title: 'Promoter & Corporate Entity Identity Not Supplied',
      description:
        'No developer name, promoter name, or MCA CIN/LLPIN was provided. Corporate registry and director-association analysis cannot be performed.',
      confidence: 'HIGH',
      requiredVerification:
        'Supply legal entity name, MCA CIN/LLPIN, and GujRERA promoter registration details.',
    });
    return findings;
  }

  // 1. Adverse Corporate Status (MCA / IBBI)
  if (input.mcaStatus === 'UNDER_CIRP') {
    findings.push({
      engine: 'PROMOTER_INTEGRITY',
      classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE',
      severity: 'CRITICAL',
      isCriticalOverride: true,
      title: `Promoter Corporate Entity Under Active CIRP / Insolvency (${input.companyCin || input.developerName})`,
      description: `Corporate status for ${input.developerName || input.companyCin} is recorded as UNDER_CIRP. Moratorium under Section 14 of IBC 2016 restricts asset transfers and alters project control.`,
      confidence: 'HIGH',
      requiredVerification: 'Verify IBBI CIRP status and NCLT Resolution Professional orders.',
    });
  } else if (input.mcaStatus === 'STRIKE_OFF' || input.mcaStatus === 'DISSOLVED') {
    findings.push({
      engine: 'PROMOTER_INTEGRITY',
      classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE',
      severity: 'CRITICAL',
      isCriticalOverride: true,
      title: `Promoter Corporate Entity Status: ${input.mcaStatus}`,
      description: `MCA status for ${input.developerName || input.companyCin} is ${input.mcaStatus}. Entity cannot validly execute conveyances unless restored by NCLT.`,
      confidence: 'HIGH',
      requiredVerification: 'Download latest MCA Master Data and RoC strike-off / restoration orders.',
    });
  } else if (!input.companyCin) {
    findings.push({
      engine: 'PROMOTER_INTEGRITY',
      classification: 'INSUFFICIENT_INFORMATION',
      severity: 'LOW',
      isCriticalOverride: false,
      title: 'MCA CIN / LLPIN Not Provided — Corporate Filing Check Incomplete',
      description: `Developer "${input.developerName || input.promoterName}" was provided without a CIN/LLPIN. MCA V3 master data and Index of Charges could not be matched deterministically.`,
      confidence: 'HIGH',
      requiredVerification: 'Verify CIN/LLPIN from RERA Form-B / promoter declaration and upload MCA Master Data & Index of Charges.',
    });
  }

  // 2. Recurring Historical Project Delays
  if (
    typeof input.historicalProjectsCount === 'number' &&
    typeof input.delayedProjectsCount === 'number' &&
    input.historicalProjectsCount > 0 &&
    input.delayedProjectsCount > 0
  ) {
    const delayRate = (input.delayedProjectsCount / input.historicalProjectsCount) * 100;
    if (delayRate >= 40 || input.delayedProjectsCount >= 2) {
      findings.push({
        engine: 'PROMOTER_INTEGRITY',
        classification: 'POTENTIAL_RISK_INDICATOR',
        severity: delayRate >= 60 ? 'HIGH' : 'MODERATE',
        isCriticalOverride: false,
        title: `Historical Delivery Delay Pattern (${input.delayedProjectsCount} of ${input.historicalProjectsCount} Tracked Projects)`,
        description: `${delayRate.toFixed(0)}% of tracked projects associated with ${input.developerName || input.promoterName} show completion-date revisions. Historical performance in separate SPVs is an analytical indicator only and does not impute legal liability across separate juristic entities.`,
        calculation: {
          originalFigure: `${input.historicalProjectsCount} tracked projects`,
          comparisonFigure: `${input.delayedProjectsCount} projects with delays`,
          formula: 'delayedProjects / historicalProjects × 100',
          difference: `${delayRate.toFixed(0)}% delay rate`,
        },
        confidence: 'MEDIUM',
        requiredVerification: 'Verify delivery history and RERA extension reasons for each associated SPV independently.',
      });
    }
  }

  // 3. Regulatory Penalties
  if ((input.regulatoryPenaltiesCount ?? 0) > 0) {
    findings.push({
      engine: 'PROMOTER_INTEGRITY',
      classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE',
      severity: (input.regulatoryPenaltiesCount ?? 0) >= 2 ? 'HIGH' : 'ELEVATED',
      isCriticalOverride: false,
      title: `${input.regulatoryPenaltiesCount} Regulatory Penalty Order(s) Recorded`,
      description: `Recorded regulatory penalty orders exist against ${input.developerName || input.promoterName}. Confirm entity identity and compliance status for each order.`,
      confidence: 'HIGH',
      requiredVerification: 'Inspect GujRERA / statutory authority penalty orders and payment proof.',
    });
  }

  // 4. Ambiguous Entity Graph Links Requiring Confirmation
  const ambiguousLinks = input.entityGraph.filter((n) => n.matchConfidence === 'AMBIGUOUS' || n.matchConfidence === 'LOW');
  if (ambiguousLinks.length > 0) {
    findings.push({
      engine: 'PROMOTER_INTEGRITY',
      classification: 'INSUFFICIENT_INFORMATION',
      severity: 'LOW',
      isCriticalOverride: false,
      title: `${ambiguousLinks.length} Associated Entity Link(s) Require Human Confirmation`,
      description: `Potential entity connections (${ambiguousLinks.map((a) => a.displayName).join(', ')}) lack verified DIN/CIN corroboration and are NOT attributed as confirmed liabilities.`,
      confidence: 'LOW',
      requiredVerification: 'Confirm director DIN / shareholding nexus via MCA MGT-7 / DIR-12 filings.',
    });
  }

  return findings;
}

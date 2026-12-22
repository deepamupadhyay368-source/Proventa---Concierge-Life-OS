import { FactorAnalysisResult, ValuationContextInput } from './types';
import { evaluateExistingInfrastructure } from './factor-04-existing-infrastructure';
import { evaluateUpcomingInfrastructure } from './factor-05-upcoming-infrastructure';

/**
 * FACTOR 04 — INFRASTRUCTURE & FUTURE DEVELOPMENT
 * Evaluates operational metro connectivity, highways, arterial roads, commercial hubs,
 * and formally sanctioned upcoming government / urban development infrastructure,
 * strictly separating operational utility from uncommissioned future projects.
 */
export function evaluateInfrastructureAndFutureDevelopment(
  context: ValuationContextInput
): FactorAnalysisResult {
  const existing = evaluateExistingInfrastructure(context);
  const upcoming = evaluateUpcomingInfrastructure(context);

  const findings = [
    ...existing.findings,
    ...upcoming.findings,
  ];
  const riskFlags = Array.from(new Set([...existing.riskFlags, ...upcoming.riskFlags]));
  const limitations = Array.from(
    new Set([
      ...existing.limitations,
      ...upcoming.limitations,
      'Operational transit & arterial access is weighed separately from sanctioned/under-construction infrastructure; proposed projects do not receive speculative markups.',
    ])
  );
  const sources = [...existing.sourceReferences, ...upcoming.sourceReferences];

  return {
    factorId: 'FACTOR_04_INFRASTRUCTURE_FUTURE_DEVELOPMENT',
    factorName: 'Infrastructure & Future Development',
    implementationStatus: 'IMPLEMENTED',
    assessmentStatus: existing.assessmentStatus,
    inputCompleteness: Number(((existing.inputCompleteness + upcoming.inputCompleteness) / 2).toFixed(2)),
    evidenceCount: sources.length,
    verifiedEvidenceCount: sources.filter((s) => s.verified).length,
    sourceReferences: sources,
    lastVerifiedAt: new Date().toISOString(),
    findings,
    riskFlags,
    calculationMethod:
      'Dual-layer infrastructure indexing: (a) operational GMRC Metro, BRTS, and arterial expressways; (b) gazetted TP schemes and sanctioned future corridors.',
    valuationImpactType: existing.valuationImpactType,
    valuationImpact: {
      adjustmentPercent: existing.valuationImpact.adjustmentPercent ?? 0,
      rationale: `${existing.valuationImpact.rationale} Upcoming infrastructure projects are tracked strictly as contextual catalysts without speculative price inflation.`,
    },
    confidenceContribution: Math.round((existing.confidenceContribution + upcoming.confidenceContribution) / 2),
    limitations,
  };
}

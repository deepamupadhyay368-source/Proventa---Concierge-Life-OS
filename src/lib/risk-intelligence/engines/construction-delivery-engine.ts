/**
 * PROVENTA — Construction & Delivery Risk Engine (Workstream B — Dimension 4)
 *
 * Evaluates RERA completion timelines, extension history, quarterly physical
 * progress lag, Building Use (BU) / Occupancy Certificate (OC) status, and
 * structural audit evidence without fabricating unsupported penalties.
 */

import type { GeneratedRiskFinding } from '../types';

export interface ConstructionDeliveryInput {
  projectName: string;
  reraRegistrationNo?: string | null;
  originalCompletionDateIso?: string | null;
  revisedCompletionDateIso?: string | null;
  extensionCount?: number | null;
  reportedPhysicalProgressPct?: number | null;
  expectedScheduleProgressPct?: number | null;
  buOrOcStatus?: 'GRANTED' | 'PARTIAL' | 'PENDING' | 'NOT_APPLICABLE_UNDER_CONSTRUCTION' | 'UNKNOWN';
  structuralAuditStatus?: 'VERIFIED_PASS' | 'REMEDIATION_REQUIRED' | 'UNKNOWN';
  sourceUrl?: string | null;
  retrievedAtIso?: string;
}

export function analyzeConstructionDeliveryRisk(
  input: ConstructionDeliveryInput
): { findings: GeneratedRiskFinding[]; unresolvedQuestions: string[]; hasAnyData: boolean } {
  const findings: GeneratedRiskFinding[] = [];
  const unresolvedQuestions: string[] = [];
  const retrievedAt = input.retrievedAtIso || new Date().toISOString();

  const hasAnyData = Boolean(
    input.originalCompletionDateIso ||
      input.revisedCompletionDateIso ||
      (input.extensionCount !== undefined && input.extensionCount !== null) ||
      (input.reportedPhysicalProgressPct !== undefined && input.reportedPhysicalProgressPct !== null) ||
      (input.buOrOcStatus && input.buOrOcStatus !== 'UNKNOWN')
  );

  if (!hasAnyData) {
    unresolvedQuestions.push(
      'No RERA schedule, quarterly progress, or BU/OC records were supplied; delivery risk cannot be assumed low.'
    );
    return { findings, unresolvedQuestions, hasAnyData: false };
  }

  // 1. Multiple RERA extensions or > 18 months schedule slippage
  if ((input.extensionCount ?? 0) >= 2) {
    findings.push({
      engine: 'RERA_COMPLIANCE',
      classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE',
      severity: 'HIGH',
      isCriticalOverride: false,
      title: `Repeated RERA Completion Extensions (${input.extensionCount} extensions)`,
      description: `Project "${input.projectName}" has recorded ${input.extensionCount} RERA timeline extension(s), indicating sustained execution slippage.`,
      sourceUrl: input.sourceUrl ?? null,
      retrievedAt,
      confidence: 'HIGH',
      requiredVerification: 'Verify GujRERA extension order conditions, Force Majeure / Section 6 basis, and buyer delay-interest exposure.',
    });
  } else if (input.originalCompletionDateIso && input.revisedCompletionDateIso) {
    const orig = Date.parse(input.originalCompletionDateIso);
    const rev = Date.parse(input.revisedCompletionDateIso);
    if (!Number.isNaN(orig) && !Number.isNaN(rev) && rev > orig) {
      const slipMonths = Math.round((rev - orig) / (1000 * 60 * 60 * 24 * 30.4375));
      if (slipMonths >= 12) {
        findings.push({
          engine: 'RERA_COMPLIANCE',
          classification: 'POTENTIAL_RISK_INDICATOR',
          severity: slipMonths >= 24 ? 'HIGH' : 'ELEVATED',
          isCriticalOverride: false,
          title: `Completion Schedule Slippage (${slipMonths} months)`,
          description: `Revised completion date (${input.revisedCompletionDateIso}) slips ${slipMonths} months past original RERA target (${input.originalCompletionDateIso}).`,
          calculation: {
            originalFigure: input.originalCompletionDateIso,
            comparisonFigure: input.revisedCompletionDateIso,
            formula: 'revisedCompletionDate - originalCompletionDate',
            difference: `+${slipMonths} months`,
          },
          sourceUrl: input.sourceUrl ?? null,
          retrievedAt,
          confidence: 'HIGH',
          requiredVerification: 'Verify updated Bar Chart / Form-1 architect certificate and current site workforce activity.',
        });
      }
    }
  }

  // 2. Physical progress lag vs expected schedule
  if (
    input.reportedPhysicalProgressPct !== undefined &&
    input.reportedPhysicalProgressPct !== null &&
    input.expectedScheduleProgressPct !== undefined &&
    input.expectedScheduleProgressPct !== null
  ) {
    const lag = input.expectedScheduleProgressPct - input.reportedPhysicalProgressPct;
    if (lag >= 15) {
      findings.push({
        engine: 'FINANCIAL_ANOMALY',
        classification: 'POTENTIAL_RISK_INDICATOR',
        severity: lag >= 30 ? 'HIGH' : 'MODERATE',
        isCriticalOverride: false,
        title: `Physical Construction Progress Lag (${lag.toFixed(1)}% behind schedule)`,
        description: `Reported physical progress (${input.reportedPhysicalProgressPct}%) trails expected milestone schedule (${input.expectedScheduleProgressPct}%) by ${lag.toFixed(1)} percentage points.`,
        calculation: {
          originalFigure: `${input.reportedPhysicalProgressPct}%`,
          comparisonFigure: `${input.expectedScheduleProgressPct}%`,
          formula: 'expectedScheduleProgressPct - reportedPhysicalProgressPct',
          difference: `-${lag.toFixed(1)}%`,
        },
        sourceUrl: input.sourceUrl ?? null,
        retrievedAt,
        confidence: 'MEDIUM',
        requiredVerification: 'Conduct independent physical site inspection and reconcile against Form-1/Form-2 engineer certificates.',
      });
    }
  } else {
    unresolvedQuestions.push('Quarterly physical progress percentage vs. baseline milestone schedule not provided.');
  }

  // 3. BU / OC & Structural Audit status
  if (input.buOrOcStatus === 'PENDING') {
    findings.push({
      engine: 'RERA_COMPLIANCE',
      classification: 'DOCUMENTARY_INCONSISTENCY',
      severity: 'HIGH',
      isCriticalOverride: false,
      title: 'Building Use (BU) / Occupancy Certificate Pending',
      description: 'Municipal Building Use (BU) / Occupancy Certificate is reported as pending; lawful occupation and bank refinancing may be restricted until granted.',
      sourceUrl: input.sourceUrl ?? null,
      retrievedAt,
      confidence: 'HIGH',
      requiredVerification: 'Verify AMC / AUDA BU permission application number, fire NOC, and structural stability certificate.',
    });
  } else if (!input.buOrOcStatus || input.buOrOcStatus === 'UNKNOWN') {
    unresolvedQuestions.push('Municipal Building Use (BU) / Occupancy Certificate status is unverified.');
  }

  if (input.structuralAuditStatus === 'REMEDIATION_REQUIRED') {
    findings.push({
      engine: 'TITLE',
      classification: 'POTENTIAL_RISK_INDICATOR',
      severity: 'CRITICAL',
      isCriticalOverride: true,
      title: 'Structural Audit Indicates Remediation Required',
      description: 'An engineering / structural audit flagged remediation requirements affecting structural integrity or habitability.',
      sourceUrl: input.sourceUrl ?? null,
      retrievedAt,
      confidence: 'HIGH',
      requiredVerification: 'Obtain certified structural engineer remediation scope, BOQ cost estimate, and municipal compliance sign-off.',
    });
  }

  return { findings, unresolvedQuestions, hasAnyData };
}

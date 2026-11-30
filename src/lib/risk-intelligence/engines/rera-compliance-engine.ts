import type { GeneratedRiskFinding } from '../types';

export interface ReraComplianceInput {
  reraNumber?: string | null;
  registrationValidUntil?: string | Date | null;
  originalCompletionDate?: string | Date | null;
  revisedCompletionDate?: string | Date | null;
  extensionCount?: number;
  expectedQuartersCount?: number;
  submittedQuartersCount?: number;
  sanctionedAreaSqM?: number | null;
  disclosedAreaSqM?: number | null;
  hasCommencementCertificate?: boolean;
  hasCompletionOrOccupancyCertificate?: boolean;
  isMarkedCompleted?: boolean;
  unresolvedRegulatoryOrdersCount?: number;
  sourceUrl?: string | null;
  asOfDate?: Date;
}

/**
 * ENGINE C — GUJARAT RERA COMPLIANCE INTELLIGENCE
 */
export function runReraComplianceEngine(input: ReraComplianceInput): GeneratedRiskFinding[] {
  const findings: GeneratedRiskFinding[] = [];
  const now = input.asOfDate || new Date();

  if (!input.reraNumber) {
    findings.push({
      engine: 'RERA_COMPLIANCE',
      classification: 'INSUFFICIENT_INFORMATION',
      severity: 'ELEVATED',
      isCriticalOverride: false,
      title: 'Gujarat RERA Registration Number Not Provided',
      description:
        'No GujRERA registration number (e.g., PR/GJ/AHMEDABAD/...) was supplied. Projects exceeding 500 sq.m land area or 8 units require statutory registration under Section 3 of RERA 2016.',
      confidence: 'HIGH',
      requiredVerification:
        'Verify whether the project is exempt under Section 3(2) or confirm valid GujRERA registration certificate.',
    });
    return findings;
  }

  // 1. Expired / Lapsed RERA Registration
  if (input.registrationValidUntil) {
    const validUntil = new Date(input.registrationValidUntil);
    if (!Number.isNaN(validUntil.getTime()) && validUntil.getTime() < now.getTime() && !input.hasCompletionOrOccupancyCertificate) {
      findings.push({
        engine: 'RERA_COMPLIANCE',
        classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE',
        severity: 'CRITICAL',
        isCriticalOverride: true,
        title: `GujRERA Registration Expired (${validUntil.toISOString().slice(0, 10)}) Without Completion/OC`,
        description: `Registration ${input.reraNumber} validity ended on ${validUntil.toISOString().slice(0, 10)} with no recorded Completion or Occupancy Certificate or active statutory extension.`,
        sourceUrl: input.sourceUrl,
        confidence: 'HIGH',
        requiredVerification:
          'Verify whether an extension under Section 6 of RERA 2016 has been granted by GujRERA or whether the project is in lapsed status.',
      });
    }
  }

  // 2. Missing Quarterly Progress Reports (QPRs)
  if (
    typeof input.expectedQuartersCount === 'number' &&
    typeof input.submittedQuartersCount === 'number' &&
    input.expectedQuartersCount > input.submittedQuartersCount
  ) {
    const missing = input.expectedQuartersCount - input.submittedQuartersCount;
    findings.push({
      engine: 'RERA_COMPLIANCE',
      classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE',
      severity: missing >= 3 ? 'HIGH' : 'MODERATE',
      isCriticalOverride: false,
      title: `Missing Quarterly Progress Reports (${missing} of ${input.expectedQuartersCount} Quarters)`,
      description: `Only ${input.submittedQuartersCount} of ${input.expectedQuartersCount} expected quarterly disclosures are recorded for ${input.reraNumber}.`,
      calculation: {
        originalFigure: `${input.expectedQuartersCount} expected QPRs`,
        comparisonFigure: `${input.submittedQuartersCount} submitted QPRs`,
        formula: 'expectedQuarters - submittedQuarters',
        difference: `${missing} missing QPRs`,
      },
      sourceUrl: input.sourceUrl,
      confidence: 'HIGH',
      requiredVerification: 'Check latest GujRERA portal QPR filing log and penalty notices.',
    });
  }

  // 3. Repeated Extensions / Completion Date Slippage
  if (input.originalCompletionDate && input.revisedCompletionDate) {
    const orig = new Date(input.originalCompletionDate);
    const rev = new Date(input.revisedCompletionDate);
    const slipMonths = Math.round((rev.getTime() - orig.getTime()) / (1000 * 60 * 60 * 24 * 30.44));
    if (slipMonths > 6) {
      findings.push({
        engine: 'RERA_COMPLIANCE',
        classification: 'POTENTIAL_RISK_INDICATOR',
        severity: slipMonths > 24 || (input.extensionCount ?? 0) >= 2 ? 'HIGH' : 'MODERATE',
        isCriticalOverride: false,
        title: `Project Completion Date Revised by ${slipMonths} Months`,
        description: `Disclosed completion date shifted from ${orig.toISOString().slice(0, 10)} to ${rev.toISOString().slice(0, 10)} (${input.extensionCount ?? 1} extension(s) recorded).`,
        calculation: {
          originalFigure: orig.toISOString().slice(0, 10),
          comparisonFigure: rev.toISOString().slice(0, 10),
          formula: 'revisedCompletionDate - originalCompletionDate',
          difference: `+${slipMonths} months`,
        },
        sourceUrl: input.sourceUrl,
        confidence: 'HIGH',
        requiredVerification:
          'Verify GujRERA extension approval order and assess buyer delay-interest liability under Section 18.',
      });
    }
  }

  // 4. Sanctioned vs Disclosed Area Discrepancy (> 2%)
  if (
    typeof input.sanctionedAreaSqM === 'number' &&
    typeof input.disclosedAreaSqM === 'number' &&
    input.sanctionedAreaSqM > 0
  ) {
    const diff = Math.abs(input.disclosedAreaSqM - input.sanctionedAreaSqM);
    const diffPct = (diff / input.sanctionedAreaSqM) * 100;
    if (diffPct > 2) {
      findings.push({
        engine: 'RERA_COMPLIANCE',
        classification: 'DOCUMENTARY_INCONSISTENCY',
        severity: diffPct > 10 ? 'HIGH' : 'MODERATE',
        isCriticalOverride: false,
        title: `Sanctioned vs RERA-Disclosed Area Discrepancy (${diffPct.toFixed(1)}%)`,
        description: `Sanctioned plan area (${input.sanctionedAreaSqM.toFixed(2)} sq.m) differs from RERA-disclosed area (${input.disclosedAreaSqM.toFixed(2)} sq.m).`,
        calculation: {
          originalFigure: `${input.sanctionedAreaSqM.toFixed(2)} sq.m (Sanctioned)`,
          comparisonFigure: `${input.disclosedAreaSqM.toFixed(2)} sq.m (RERA Disclosed)`,
          formula: '|disclosed - sanctioned| / sanctioned × 100',
          difference: `${diff.toFixed(2)} sq.m (${diffPct.toFixed(1)}%)`,
        },
        sourceUrl: input.sourceUrl,
        confidence: 'HIGH',
        requiredVerification:
          'Verify whether revised building plan sanction and Section 14(2)(ii) 2/3rd allottee consent were obtained.',
      });
    }
  }

  // 5. Missing Certificates
  if (input.hasCommencementCertificate === false) {
    findings.push({
      engine: 'RERA_COMPLIANCE',
      classification: 'DOCUMENTARY_INCONSISTENCY',
      severity: 'HIGH',
      isCriticalOverride: false,
      title: 'Commencement Certificate (Raja Chitthi) Not Attached',
      description: `No Commencement Certificate / Development Permission is recorded for ${input.reraNumber}.`,
      sourceUrl: input.sourceUrl,
      confidence: 'HIGH',
      requiredVerification: 'Obtain certified AUDA/GUDA/AMC Commencement Certificate (Raja Chitthi).',
    });
  }

  if (input.isMarkedCompleted && !input.hasCompletionOrOccupancyCertificate) {
    findings.push({
      engine: 'RERA_COMPLIANCE',
      classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE',
      severity: 'HIGH',
      isCriticalOverride: false,
      title: 'Project Marked Completed Without BU Permission / Occupancy Certificate',
      description: `Project ${input.reraNumber} is marked completed but lacks a verified Building Use (BU) Permission / Occupancy Certificate.`,
      sourceUrl: input.sourceUrl,
      confidence: 'HIGH',
      requiredVerification: 'Verify municipal Building Use (BU) Permission before disbursement or possession.',
    });
  }

  // 6. Unresolved Regulatory Orders
  if ((input.unresolvedRegulatoryOrdersCount ?? 0) > 0) {
    findings.push({
      engine: 'RERA_COMPLIANCE',
      classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE',
      severity: 'HIGH',
      isCriticalOverride: false,
      title: `${input.unresolvedRegulatoryOrdersCount} Unresolved GujRERA Regulatory Order(s)`,
      description: `GujRERA records indicate ${input.unresolvedRegulatoryOrdersCount} unresolved regulatory or complaint order(s) for ${input.reraNumber}.`,
      sourceUrl: input.sourceUrl,
      confidence: 'HIGH',
      requiredVerification: 'Inspect compliance proof, refund/penalty receipts, or appellate stay orders.',
    });
  }

  return findings;
}

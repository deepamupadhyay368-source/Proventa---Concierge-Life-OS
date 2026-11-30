/**
 * PROVENTA — Planning & Regulatory Risk Engine (Workstream B — Dimension 6)
 *
 * Assesses legally accessible land-use, NA (Non-Agricultural) conversion,
 * Town Planning (TP) Scheme / zoning, FSI / setback compliance, sanctioned
 * municipal plans, and land acquisition / reservation notices.
 *
 * Rule: Never claims planning or title is clear solely because no adverse
 * public record was found.
 */

import type { GeneratedRiskFinding } from '../types';

export interface PlanningRegulatoryInput {
  jurisdictionAuthority: string; // e.g. AUDA, AMC, GUDA, GIFTCL
  naOrderStatus?: 'VERIFIED_NA' | 'AGRICULTURAL_PENDING_NA' | 'RESTRICTED_NEW_TENURE' | 'UNKNOWN';
  tpSchemeZoningStatus?: 'CONFORMING_ZONE' | 'MIXED_CONDITIONAL' | 'NON_CONFORMING_OR_GREENBELT' | 'UNKNOWN';
  sanctionedPlanStatus?: 'VERIFIED_MATCH' | 'DEVIATION_REPORTED' | 'UNAVAILABLE';
  landAcquisitionNoticePresent?: boolean;
  acquisitionNoticeReference?: string | null;
  sourceUrl?: string | null;
  retrievedAtIso?: string;
}

export function analyzePlanningRegulatoryRisk(
  input: PlanningRegulatoryInput
): { findings: GeneratedRiskFinding[]; unresolvedQuestions: string[]; hasAnyData: boolean } {
  const findings: GeneratedRiskFinding[] = [];
  const unresolvedQuestions: string[] = [];
  const retrievedAt = input.retrievedAtIso || new Date().toISOString();

  const hasAnyData = Boolean(
    (input.naOrderStatus && input.naOrderStatus !== 'UNKNOWN') ||
      (input.tpSchemeZoningStatus && input.tpSchemeZoningStatus !== 'UNKNOWN') ||
      (input.sanctionedPlanStatus && input.sanctionedPlanStatus !== 'UNAVAILABLE') ||
      input.landAcquisitionNoticePresent === true
  );

  if (!hasAnyData) {
    unresolvedQuestions.push(
      `No NA conversion, TP Scheme zoning, or ${input.jurisdictionAuthority} sanctioned plan records were supplied.`
    );
    return { findings, unresolvedQuestions, hasAnyData: false };
  }

  if (input.naOrderStatus === 'AGRICULTURAL_PENDING_NA' || input.naOrderStatus === 'RESTRICTED_NEW_TENURE') {
    findings.push({
      engine: 'TITLE',
      classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE',
      severity: 'CRITICAL',
      isCriticalOverride: true,
      title:
        input.naOrderStatus === 'RESTRICTED_NEW_TENURE'
          ? 'Restricted / New Tenure (Navi Sharat) Land Constraint'
          : 'Non-Agricultural (NA) Conversion Order Pending',
      description: `Land parcel under ${input.jurisdictionAuthority} is recorded as ${input.naOrderStatus}. Conversion premium and District Collector NA order are mandatory before non-agricultural transfer or development.`,
      sourceUrl: input.sourceUrl ?? null,
      retrievedAt,
      confidence: 'HIGH',
      requiredVerification: 'Verify certified Collector NA Order, 7/12 tenure remark (Old vs New Tenure), and paid conversion premium challan.',
    });
  } else if (!input.naOrderStatus || input.naOrderStatus === 'UNKNOWN') {
    unresolvedQuestions.push('District Collector Non-Agricultural (NA) conversion order and tenure status not verified.');
  }

  if (input.tpSchemeZoningStatus === 'NON_CONFORMING_OR_GREENBELT') {
    findings.push({
      engine: 'TITLE',
      classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE',
      severity: 'CRITICAL',
      isCriticalOverride: true,
      title: 'Non-Conforming Zoning / Greenbelt / Reservation Conflict',
      description: `Parcel falls under non-conforming zoning or public reservation in ${input.jurisdictionAuthority} Development Plan / TP Scheme.`,
      sourceUrl: input.sourceUrl ?? null,
      retrievedAt,
      confidence: 'HIGH',
      requiredVerification: 'Obtain certified Zoning Certificate and F-Form / Part Plan from AUDA/AMC/local planning authority.',
    });
  } else if (input.tpSchemeZoningStatus === 'MIXED_CONDITIONAL') {
    findings.push({
      engine: 'TITLE',
      classification: 'POTENTIAL_RISK_INDICATOR',
      severity: 'MODERATE',
      isCriticalOverride: false,
      title: 'Conditional / Mixed-Use Zoning Restrictions Apply',
      description: `Parcel is subject to conditional zoning or FSI/road-width restrictions under ${input.jurisdictionAuthority} GDCR.`,
      sourceUrl: input.sourceUrl ?? null,
      retrievedAt,
      confidence: 'MEDIUM',
      requiredVerification: 'Verify GDCR permissible use, road width, and paid FSI charges.',
    });
  }

  if (input.sanctionedPlanStatus === 'DEVIATION_REPORTED') {
    findings.push({
      engine: 'RERA_COMPLIANCE',
      classification: 'DOCUMENTARY_INCONSISTENCY',
      severity: 'HIGH',
      isCriticalOverride: false,
      title: 'Reported Deviation from Municipal Sanctioned Building Plan',
      description: 'Documented deviation between as-built construction and sanctioned municipal plan; may impair BU permission or trigger regularisation penalties.',
      sourceUrl: input.sourceUrl ?? null,
      retrievedAt,
      confidence: 'HIGH',
      requiredVerification: 'Reconcile as-built drawings against Raja Chitthi / commencement certificate and GRUDA impact-fee eligibility.',
    });
  }

  if (input.landAcquisitionNoticePresent) {
    findings.push({
      engine: 'LITIGATION',
      classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE',
      severity: 'CRITICAL',
      isCriticalOverride: true,
      title: 'Land Acquisition or Road-Widening Reservation Notice Recorded',
      description: `Official land acquisition or statutory reservation notice recorded (${input.acquisitionNoticeReference || 'reference pending'}).`,
      evidenceExcerpt: input.acquisitionNoticeReference ?? null,
      sourceUrl: input.sourceUrl ?? null,
      retrievedAt,
      confidence: 'HIGH',
      requiredVerification: 'Obtain certified copy of Section 11/19 acquisition gazette notification or TP Scheme deduction order.',
    });
  }

  return { findings, unresolvedQuestions, hasAnyData };
}

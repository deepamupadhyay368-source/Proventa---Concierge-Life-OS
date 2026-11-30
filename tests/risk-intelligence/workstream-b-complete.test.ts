import { describe, expect, it } from 'vitest';
import { analyzeConstructionDeliveryRisk } from '@/lib/risk-intelligence/engines/construction-delivery-engine';
import { analyzePlanningRegulatoryRisk } from '@/lib/risk-intelligence/engines/planning-regulatory-engine';
import {
  buildRiskToValuationPayloadFromSixDimensions,
  computeSixDimensionRiskAssessment,
} from '@/lib/risk-intelligence/six-dimension-scoring';
import {
  detectMonitoringChanges,
  type RiskMonitoringSnapshot,
} from '@/lib/risk-intelligence/monitoring-engine';
import { resolveCanonicalEntity } from '@/lib/shared-intelligence/entity-resolver';
import { evaluateControlledRiskToValuation } from '@/lib/shared-intelligence/risk-valuation-bridge';

describe('Workstream B — 6-Dimension Risk Scoring, Escrow Integrity & New Engines (3A–3D)', () => {
  it('evaluates Construction & Delivery Risk and Planning & Regulatory Risk with critical overrides', () => {
    const cd = analyzeConstructionDeliveryRisk({
      projectName: 'Sabarmati Enclave',
      originalCompletionDateIso: '2024-12-31',
      revisedCompletionDateIso: '2026-12-31',
      extensionCount: 2,
      reportedPhysicalProgressPct: 48,
      expectedScheduleProgressPct: 82,
      buOrOcStatus: 'PENDING',
      structuralAuditStatus: 'REMEDIATION_REQUIRED',
      sourceUrl: 'https://gujrera.gujarat.gov.in',
    });

    expect(cd.hasAnyData).toBe(true);
    expect(cd.findings.length).toBeGreaterThanOrEqual(4);
    expect(cd.findings.some((f) => f.isCriticalOverride)).toBe(true);

    const pr = analyzePlanningRegulatoryRisk({
      jurisdictionAuthority: 'AUDA',
      naOrderStatus: 'RESTRICTED_NEW_TENURE',
      tpSchemeZoningStatus: 'MIXED_CONDITIONAL',
      sanctionedPlanStatus: 'DEVIATION_REPORTED',
      landAcquisitionNoticePresent: true,
      acquisitionNoticeReference: 'GAZETTE-2026-SEC11-44',
      sourceUrl: 'https://anyror.gujarat.gov.in',
    });

    expect(pr.hasAnyData).toBe(true);
    expect(pr.findings.filter((f) => f.isCriticalOverride).length).toBeGreaterThanOrEqual(2);
  });

  it('produces all 6 independently explainable dimensions, preserves null for missing data, and enforces escrow non-fraud invariant', () => {
    const entity = resolveCanonicalEntity({
      propertyId: 'PV-PROP-AMD-777',
      city: 'Ahmedabad',
      locality: 'Bodakdev',
      reraRegistrationNo: 'PR/GJ/AHMEDABAD/AHMEDABAD CITY/AUDA/RAA00999/010125',
    });

    const cd = analyzeConstructionDeliveryRisk({
      projectName: 'Bodakdev Crest',
      extensionCount: 2,
      reportedPhysicalProgressPct: 55,
      expectedScheduleProgressPct: 80,
      buOrOcStatus: 'PENDING',
      sourceUrl: 'https://gujrera.gujarat.gov.in',
    });

    const assessment = computeSixDimensionRiskAssessment({
      canonicalEntityKey: entity.canonicalEntityKey,
      buckets: {
        LEGAL_AND_TITLE: { findings: [], hasAnyData: false },
        RERA_COMPLIANCE: { findings: [], hasAnyData: true },
        ESCROW_AND_FINANCIAL_INTEGRITY: {
          hasAnyData: true,
          findings: [
            {
              engine: 'FINANCIAL_ANOMALY',
              classification: 'FINANCIAL_ANOMALY_REQUIRING_INVESTIGATION',
              severity: 'HIGH',
              isCriticalOverride: false,
              title: 'Form-3 Cost-vs-Physical-Progress Divergence',
              description: 'Reported incurred cost (78%) materially exceeds reported physical progress (55%).',
              evidenceDocumentId: 'DOC-FORM3-Q3',
              sourceUrl: 'https://gujrera.gujarat.gov.in',
              confidence: 'HIGH',
              requiredVerification: 'Independent CA reconciliation of Form-3 and RERA escrow passbook.',
            },
          ],
        },
        CONSTRUCTION_AND_DELIVERY: { findings: cd.findings, hasAnyData: cd.hasAnyData },
        PROMOTER_AND_DEVELOPER: { findings: [], hasAnyData: false },
        PLANNING_AND_REGULATORY: { findings: [], hasAnyData: false },
      },
    });

    expect(Object.keys(assessment.dimensions)).toHaveLength(6);
    // Missing evidence MUST remain null (never 0 / low risk)
    expect(assessment.dimensions.LEGAL_AND_TITLE.score).toBeNull();
    expect(assessment.dimensions.LEGAL_AND_TITLE.severity).toBe('INSUFFICIENT_DATA');
    expect(assessment.dimensions.LEGAL_AND_TITLE.unresolvedQuestions.length).toBeGreaterThan(0);

    // Escrow invariant: anomaly != proven diversion, public filings cannot establish live bank balance
    expect(assessment.escrowIntegrityDisclosure.anomalyDetected).toBe(true);
    expect(assessment.escrowIntegrityDisclosure.isProvenDiversion).toBe(false);
    expect(assessment.escrowIntegrityDisclosure.publicFilingsCannotProveLiveBankBalance).toBe(true);

    // Controlled Risk-to-Valuation bridge: zero arbitrary percentage deduction
    const bridgePayload = buildRiskToValuationPayloadFromSixDimensions({
      assessment,
      riskInvestigationId: 'inv-risk-777',
      buckets: {
        LEGAL_AND_TITLE: { findings: [], hasAnyData: false },
        RERA_COMPLIANCE: { findings: [], hasAnyData: true },
        ESCROW_AND_FINANCIAL_INTEGRITY: {
          hasAnyData: true,
          findings: [
            {
              engine: 'FINANCIAL_ANOMALY',
              classification: 'FINANCIAL_ANOMALY_REQUIRING_INVESTIGATION',
              severity: 'HIGH',
              isCriticalOverride: false,
              title: 'Form-3 Cost-vs-Physical-Progress Divergence',
              description: 'Reported incurred cost exceeds physical progress.',
              evidenceDocumentId: 'DOC-FORM3-Q3',
              sourceUrl: 'https://gujrera.gujarat.gov.in',
              confidence: 'HIGH',
              requiredVerification: 'CA reconciliation required.',
            },
          ],
        },
        CONSTRUCTION_AND_DELIVERY: { findings: cd.findings, hasAnyData: cd.hasAnyData },
        PROMOTER_AND_DEVELOPER: { findings: [], hasAnyData: false },
        PLANNING_AND_REGULATORY: { findings: [], hasAnyData: false },
      },
    });

    const valEffect = evaluateControlledRiskToValuation({
      unadjustedMarketValueRupees: 20_000_000,
      payload: bridgePayload,
    });
    expect(valEffect.arbitraryPercentageDeductionApplied).toBe(false);
    expect(valEffect.totalDocumentedExposureRupees).toBeNull();
    expect(valEffect.qualitativeOnlyFindings.length).toBeGreaterThan(0);
  });
});

describe('Workstream B — Source Monitoring, Change Detection & Configurable Alerts (3E)', () => {
  it('detects RERA degradation, new complaints, widening disclosure gaps, new litigation & new encumbrance', () => {
    const prev: RiskMonitoringSnapshot = {
      snapshotId: 'snap-1',
      canonicalEntityKey: 'PV-ENT-GJ-ABC123',
      scope: 'PROJECT',
      capturedAtIso: '2026-10-01T00:00:00Z',
      reraStatus: 'ACTIVE',
      reraValidUntilIso: '2026-12-31',
      reraComplaintCount: 1,
      financialDisclosureMissingQuarters: 0,
      activeLitigationCount: 0,
      recordedEncumbranceCount: 0,
      overallRiskBand: 'MODERATE',
    };

    const curr: RiskMonitoringSnapshot = {
      ...prev,
      snapshotId: 'snap-2',
      capturedAtIso: '2026-11-30T00:00:00Z',
      reraStatus: 'LAPSED',
      reraComplaintCount: 6,
      financialDisclosureMissingQuarters: 3,
      activeLitigationCount: 2,
      recordedEncumbranceCount: 1,
      overallRiskBand: 'CRITICAL',
    };

    const diff = detectMonitoringChanges({ previous: prev, current: curr });
    expect(diff.hasChanges).toBe(true);
    expect(diff.alerts.map((a) => a.alertCode)).toEqual(
      expect.arrayContaining([
        'RERA_STATUS_DEGRADED',
        'RERA_COMPLAINTS_INCREASED',
        'FINANCIAL_DISCLOSURE_GAP_WIDENED',
        'NEW_LITIGATION_RECORDED',
        'NEW_ENCUMBRANCE_RECORDED',
        'RISK_BAND_ESCALATED',
      ])
    );
  });
});

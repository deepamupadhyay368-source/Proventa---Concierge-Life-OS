import { describe, it, expect } from 'vitest';
import { runExtendedTwelveFactorAnalysis } from '@/lib/valuation-intelligence/twelve-factor-adapter';
import { evaluateExistingInfrastructure } from '@/lib/valuation/factors/factor-04-existing-infrastructure';

describe('Stage A P4 — 12-Factor Placeholder Score Removal & Contextual Wording', () => {
  it('1. returns null scores and INSUFFICIENT_DATA when optional driver inputs are absent', () => {
    const res = runExtendedTwelveFactorAnalysis({
      assetCategory: 'RESIDENTIAL_APARTMENT',
    });
    expect(res.valueDriverCompositeScore).toBeNull();
    expect(res.assessedDriversCount).toBe(0);
    expect(res.totalValueDriversCount).toBe(11);
    for (const f of res.factors) {
      if (f.domain === 'VALUE_DRIVER') {
        expect(f.score).toBeNull();
        expect(f.status).toBe('INSUFFICIENT_DATA');
        expect(f.rationale).toContain('INSUFFICIENT_DATA');
      } else {
        expect(f.domain).toBe('LEGAL_RISK_INDICATOR');
        expect(f.score).toBeNull();
        expect(f.status).toBe('SEPARATED_RISK_GATE');
      }
    }
  });

  it('2. computes composite score ONLY over genuinely supplied driver inputs', () => {
    const res = runExtendedTwelveFactorAnalysis({
      assetCategory: 'RESIDENTIAL_APARTMENT',
      locationQualityScore: 80,
      comparableEvidenceScore: 60,
    });
    expect(res.assessedDriversCount).toBe(2);
    expect(res.valueDriverCompositeScore).toBe(70);
    expect(res.factors.find((f) => f.factorNumber === 3)?.status).toBe('ASSESSED');
    expect(res.factors.find((f) => f.factorNumber === 5)?.status).toBe('ASSESSED');
    expect(res.factors.find((f) => f.factorNumber === 7)?.domain).toBe('LEGAL_RISK_INDICATOR');
    expect(res.factors.find((f) => f.factorNumber === 7)?.status).toBe('SEPARATED_RISK_GATE');
    expect(res.factors.find((f) => f.factorNumber === 9)?.score).toBeNull();
    expect(res.factors.find((f) => f.factorNumber === 9)?.status).toBe('INSUFFICIENT_DATA');
    expect(res.factors.find((f) => f.factorNumber === 10)?.domain).toBe('VALUE_DRIVER');
    expect(res.factors.find((f) => f.factorNumber === 10)?.status).toBe('INSUFFICIENT_DATA');
  });

  it('3. factor-04-existing-infrastructure avoids "empirically validated" wording', () => {
    const res = evaluateExistingInfrastructure({
      localityName: 'Thaltej',
      localitySlug: 'thaltej',
      city: 'Ahmedabad',
      verificationStatus: 'VERIFIED',
    } as any);
    expect(res.valuationImpact.rationale.toLowerCase()).not.toContain('empirically validated');
    expect(res.valuationImpact.rationale.toLowerCase()).toContain('indicative contextual');
  });
});

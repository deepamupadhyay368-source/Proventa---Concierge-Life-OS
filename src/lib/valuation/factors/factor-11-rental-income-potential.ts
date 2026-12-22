import { FactorAnalysisResult, ValuationPropertyInput, ValuationContextInput } from './types';

/**
 * FACTOR 11 — RENTAL & INCOME POTENTIAL
 * Evaluates expected rental income, rental demand, occupancy/vacancy assumptions,
 * gross/net rental yield, and tenant profile based on verified rental observations.
 */
export function evaluateRentalAndIncomePotential(
  property: ValuationPropertyInput,
  context: ValuationContextInput
): FactorAnalysisResult {
  const findings: string[] = [];
  const riskFlags: string[] = [];
  const limitations: string[] = [];
  const sources = [];

  const yieldPct = context.grossRentalYieldPercent ?? null;
  const monthlyRent = context.indicativeMonthlyRentRupees ?? null;
  const rentalObsCount = context.verifiedRentalObservationsCount ?? 0;

  let assessmentStatus: FactorAnalysisResult['assessmentStatus'] = 'INSUFFICIENT_DATA';
  let confidenceContribution = 25;

  if (monthlyRent && monthlyRent > 0 && yieldPct && yieldPct > 0) {
    const annualRentRupees = monthlyRent * 12;
    const vacancyHaircutPct = 5.0; // Standard 5% annual vacancy allowance (~18 days/year)
    const effectiveGrossIncome = Math.round(annualRentRupees * (1 - vacancyHaircutPct / 100));

    findings.push(
      `Indicative Monthly Rental Potential: ₹${monthlyRent.toLocaleString('en-IN')}/month (₹${annualRentRupees.toLocaleString('en-IN')}/year gross) for ${property.bhk} BHK (${property.carpetAreaSqFt} sq.ft carpet).`
    );
    findings.push(
      `Gross Rental Yield Benchmark in ${context.localityName}: ${yieldPct.toFixed(2)}% per annum (assuming ${vacancyHaircutPct.toFixed(1)}% structural vacancy allowance → effective annual income ₹${effectiveGrossIncome.toLocaleString('en-IN')}).`
    );
    findings.push(
      context.localitySlug.includes('gift') || context.localitySlug.includes('science') || context.localitySlug.includes('bodakdev')
        ? 'Primary Tenant Profile: Corporate executives, senior IT/BFSI professionals, and long-term institutional family leases.'
        : 'Primary Tenant Profile: End-user residential families, medical/academic staff, and mid-to-long-term corridor professionals.'
    );

    if (rentalObsCount > 0) {
      assessmentStatus = rentalObsCount >= 2 ? 'VERIFIED' : 'PARTIALLY_VERIFIED';
      confidenceContribution = rentalObsCount >= 2 ? 82 : 64;
      findings.push(`Backed by ${rentalObsCount} verified lease/rental observation(s) indexed in ${context.localityName}.`);
      sources.push({
        sourceName: `PROVENTA Verified Rental Ledger (${context.localityName})`,
        sourceType: 'VERIFIED_RENTAL_OBSERVATIONS',
        documentRef: `RENT-${context.localitySlug.toUpperCase()}`,
        retrievalDate: new Date().toISOString().split('T')[0],
        verified: true,
      });
    } else {
      assessmentStatus = 'PARTIALLY_VERIFIED';
      confidenceContribution = 52;
      limitations.push(
        `Locality yield benchmark (${yieldPct}%) is available, but zero unit-specific executed lease comparables are indexed; rental estimate is derived from locality yield.`
      );
      sources.push({
        sourceName: `${context.localityName} Micro-Market Yield Benchmark`,
        sourceType: 'LOCALITY_RENTAL_BENCHMARK',
        documentRef: `YIELD-${context.localitySlug.toUpperCase()}`,
        retrievalDate: new Date().toISOString().split('T')[0],
        verified: false,
      });
    }
  } else {
    riskFlags.push(`RENTAL_EVIDENCE_MISSING: No verified rental observations or locality yield benchmark available in ${context.localityName}.`);
    findings.push(`Income & rental potential in ${context.localityName} could not be quantified from verified lease records.`);
    limitations.push('Provide an executed lease agreement or verified local rental comparables to unlock Income Capitalisation.');
  }

  limitations.push('Actual achievable rent varies by floor height, furnishing condition, and society maintenance standards.');

  return {
    factorId: 'FACTOR_11_RENTAL_INCOME_POTENTIAL',
    factorName: 'Rental & Income Potential',
    implementationStatus: 'IMPLEMENTED',
    assessmentStatus,
    inputCompleteness: monthlyRent ? 0.9 : 0.45,
    evidenceCount: sources.length,
    verifiedEvidenceCount: sources.filter((s) => s.verified).length,
    sourceReferences: sources,
    lastVerifiedAt: new Date().toISOString(),
    findings,
    riskFlags,
    calculationMethod:
      'Effective Gross Income & Gross Rental Yield modelling across verified rental comparables with 5.0% vacancy allowance.',
    valuationImpactType: 'CONTEXTUAL_ONLY',
    valuationImpact: {
      rationale:
        monthlyRent && yieldPct
          ? `Supports investment & income assessment (~₹${monthlyRent.toLocaleString('en-IN')}/mo at ${yieldPct.toFixed(2)}% gross yield) without altering comparable sale Market Value.`
          : 'Rental income potential abstains from monetary estimation where verified rental evidence is absent.',
    },
    confidenceContribution,
    limitations,
  };
}

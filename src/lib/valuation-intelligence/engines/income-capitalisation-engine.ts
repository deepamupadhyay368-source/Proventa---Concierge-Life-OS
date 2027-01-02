/**
 * PROVENTA — ENGINE 2: INCOME CAPITALISATION APPROACH (Part C)
 *
 * Formula: Property Value = Net Operating Income (NOI) / Market-Supported Local Capitalisation Rate
 * - Distinguishes Gross Rental Yield from Net Operating Income (NOI) Capitalisation.
 * - Requires local market-supported cap rate evidence (never a single arbitrary national rate).
 * - Produces interactive sensitivity matrix across cap rate & rent shifts.
 */

import {
  rupeesToPaise,
  type MethodResultSummary,
  type MethodSelectionStatus,
} from '../types';

export interface IncomeCapitalisationInput {
  areaSqFt: number;
  monthlyMarketRentRupees?: number | null;
  monthlyContractualRentRupees?: number | null;
  rentEvidenceSource: 'VERIFIED_LEASE' | 'MARKET_RENTAL_COMPS' | 'ASKING_RENT_ONLY';
  vacancyRatePct: number; // e.g. 5..15
  operatingExpensesAnnualRupees?: number | null;
  maintenanceAnnualRupees?: number | null;
  insuranceAnnualRupees?: number | null;
  propertyTaxAnnualRupees?: number | null;
  otherRecurringCostsAnnualRupees?: number | null;
  localCapRatePct: number; // Must be locally supported (e.g. 7.5 for Ahmedabad Grade-A office, 8.2 for warehouse, 3.2 for residential)
  localCapRateEvidenceNote: string;
  /** Optional Commercial / Industrial lease metadata (never invented if omitted). */
  leaseStructure?: 'GROSS' | 'MODIFIED_GROSS' | 'TRIPLE_NET' | null;
  /** Must be true (with VERIFIED_LEASE) before INR 0 landlord opex is permitted for TRIPLE_NET. */
  leaseExpenseResponsibilityConfirmed?: boolean | null;
  leaseTermsEvidenceNote?: string | null;
  occupancyRatePct?: number | null;
  remainingLeaseTermYears?: number | null;
  annualEscalationPct?: number | null;
  securityDepositMonths?: number | null;
}

export interface CapRateSensitivityPoint {
  capRatePct: number;
  rentShiftPct: number;
  noiAnnualRupees: number;
  indicatedValuePaise: bigint;
}

export function runIncomeCapitalisationEngine(params: {
  input?: IncomeCapitalisationInput | null;
  selectionStatus: MethodSelectionStatus;
  selectionRationale: string;
}): MethodResultSummary & {
  grossAnnualRentPaise: bigint | null;
  effectiveGrossIncomePaise: bigint | null;
  totalOpexPaise: bigint | null;
  noiAnnualPaise: bigint | null;
  grossYieldPct: number | null;
  netCapRatePct: number | null;
  sensitivityMatrix: CapRateSensitivityPoint[];
} {
  const { input, selectionStatus, selectionRationale } = params;

  if (
    !input ||
    selectionStatus === 'INAPPLICABLE' ||
    selectionStatus === 'INSUFFICIENT_EVIDENCE' ||
    !input.localCapRatePct ||
    input.localCapRatePct <= 0 ||
    (!input.monthlyMarketRentRupees && !input.monthlyContractualRentRupees)
  ) {
    return {
      method: 'INCOME_CAPITALISATION',
      selectionStatus: selectionStatus === 'INAPPLICABLE' ? 'INAPPLICABLE' : 'INSUFFICIENT_EVIDENCE',
      selectionRationale,
      indicatedValuePaise: null,
      rangeMinPaise: null,
      rangeMaxPaise: null,
      unitRatePaise: null,
      unitRateBasis: 'INR per sq.ft',
      evidenceScore: 0,
      assumptions: [],
      limitations: ['Insufficient rental or local capitalisation-rate evidence for Income Capitalisation.'],
      calculationTrace: {},
      grossAnnualRentPaise: null,
      effectiveGrossIncomePaise: null,
      totalOpexPaise: null,
      noiAnnualPaise: null,
      grossYieldPct: null,
      netCapRatePct: null,
      sensitivityMatrix: [],
    };
  }

  const effectiveMonthlyRent = input.monthlyContractualRentRupees ?? input.monthlyMarketRentRupees ?? 0;
  const hasInvalidOpexComponent = [
    input.operatingExpensesAnnualRupees,
    input.maintenanceAnnualRupees,
    input.insuranceAnnualRupees,
    input.propertyTaxAnnualRupees,
    input.otherRecurringCostsAnnualRupees,
  ].some((v) => v != null && (!Number.isFinite(v) || v < 0));
  const hasInvalidOccupancy =
    input.occupancyRatePct != null &&
    (!Number.isFinite(input.occupancyRatePct) || input.occupancyRatePct < 0 || input.occupancyRatePct > 100);
  if (
    !Number.isFinite(effectiveMonthlyRent) ||
    effectiveMonthlyRent <= 0 ||
    !Number.isFinite(input.localCapRatePct) ||
    input.localCapRatePct <= 0 ||
    input.localCapRatePct > 100 ||
    !Number.isFinite(input.vacancyRatePct) ||
    input.vacancyRatePct < 0 ||
    input.vacancyRatePct >= 100 ||
    hasInvalidOpexComponent ||
    hasInvalidOccupancy
  ) {
    return {
      method: 'INCOME_CAPITALISATION',
      selectionStatus: 'INSUFFICIENT_EVIDENCE',
      selectionRationale,
      indicatedValuePaise: null,
      rangeMinPaise: null,
      rangeMaxPaise: null,
      unitRatePaise: null,
      unitRateBasis: 'INR per sq.ft',
      evidenceScore: 0,
      assumptions: [],
      limitations: ['Invalid rental rate, cap rate (must be 0 < cap <= 100%), operating expense, or vacancy percentage (0% <= vacancy < 100%) for Income Capitalisation.'],
      calculationTrace: {},
      grossAnnualRentPaise: null,
      effectiveGrossIncomePaise: null,
      totalOpexPaise: null,
      noiAnnualPaise: null,
      grossYieldPct: null,
      netCapRatePct: null,
      sensitivityMatrix: [],
    };
  }

  const grossAnnualRentRupees = effectiveMonthlyRent * 12;
  const vacancyLossRupees = grossAnnualRentRupees * (Math.max(0, Math.min(99, input.vacancyRatePct)) / 100);
  const egiRupees = grossAnnualRentRupees - vacancyLossRupees;

  const itemisedOpex =
    (input.maintenanceAnnualRupees ?? 0) +
    (input.insuranceAnnualRupees ?? 0) +
    (input.propertyTaxAnnualRupees ?? 0) +
    (input.otherRecurringCostsAnnualRupees ?? 0);

  const isTripleNet = input.leaseStructure === 'TRIPLE_NET';
  const tripleNetOpexConfirmed =
    isTripleNet &&
    input.rentEvidenceSource === 'VERIFIED_LEASE' &&
    input.leaseExpenseResponsibilityConfirmed === true;
  const unitemisedOpex = itemisedOpex === 0 && input.operatingExpensesAnnualRupees == null;
  const explicitZeroOpex = itemisedOpex === 0 && input.operatingExpensesAnnualRupees === 0;
  const unconfirmedZeroOpex =
    (unitemisedOpex && isTripleNet && !tripleNetOpexConfirmed) ||
    (explicitZeroOpex && !tripleNetOpexConfirmed);

  const totalOpexRupees =
    itemisedOpex > 0
      ? itemisedOpex
      : input.operatingExpensesAnnualRupees !== undefined &&
          input.operatingExpensesAnnualRupees !== null &&
          input.operatingExpensesAnnualRupees > 0
        ? input.operatingExpensesAnnualRupees
        : (unitemisedOpex || explicitZeroOpex) && tripleNetOpexConfirmed
          ? 0 // Permitted ONLY when VERIFIED_LEASE + explicit confirmation of tenant opex responsibility
          : egiRupees * 0.15; // Conservative 15% benchmark opex allowance whenever responsibility is unconfirmed/unitemised

  const rawNoiRupees = egiRupees - totalOpexRupees;
  const noiRupees = Math.max(0, rawNoiRupees);
  const capRateDecimal = input.localCapRatePct / 100;
  const indicatedValueRupees = capRateDecimal > 0 ? noiRupees / capRateDecimal : 0;

  // Sensitivity range: cap rate +/- 50 bps
  const lowValueRupees = noiRupees / ((input.localCapRatePct + 0.5) / 100);
  const highValueRupees = noiRupees / (Math.max(0.5, input.localCapRatePct - 0.5) / 100);

  const grossYieldPct = indicatedValueRupees > 0 ? Number(((grossAnnualRentRupees / indicatedValueRupees) * 100).toFixed(2)) : 0;

  const sensitivityMatrix: CapRateSensitivityPoint[] = [];
  for (const capDelta of [-0.5, 0, 0.5]) {
    for (const rentShift of [-10, 0, 10]) {
      const cap = Math.max(0.5, Number((input.localCapRatePct + capDelta).toFixed(2)));
      const shiftedNoi = Math.max(0, noiRupees * (1 + rentShift / 100));
      sensitivityMatrix.push({
        capRatePct: cap,
        rentShiftPct: rentShift,
        noiAnnualRupees: Number(shiftedNoi.toFixed(2)),
        indicatedValuePaise: rupeesToPaise(shiftedNoi / (cap / 100)),
      });
    }
  }

  const baseEvidenceScore =
    input.rentEvidenceSource === 'VERIFIED_LEASE'
      ? 88
      : input.rentEvidenceSource === 'MARKET_RENTAL_COMPS'
        ? 76
        : 52;
  const evidenceScore = unconfirmedZeroOpex ? Math.min(baseEvidenceScore, 60) : baseEvidenceScore;
  const occupancyVacancyMismatch =
    input.occupancyRatePct != null &&
    Number.isFinite(input.occupancyRatePct) &&
    Math.abs(input.occupancyRatePct + input.vacancyRatePct - 100) > 1;

  const limitations: string[] = [];
  if (input.rentEvidenceSource === 'ASKING_RENT_ONLY') {
    limitations.push(
      'Rental input is derived from advertised asking rent only and NOT verified contractual lease income; actual net collections may differ.'
    );
  }
  if (occupancyVacancyMismatch) {
    limitations.push(
      `HUMAN_REVIEW_REQUIRED: Reported occupancy (${input.occupancyRatePct}%) and vacancy allowance (${input.vacancyRatePct}%) do not reconcile to 100% — verify active lease roll before relying on NOI.`
    );
  }
  if (unitemisedOpex || explicitZeroOpex) {
    limitations.push(
      tripleNetOpexConfirmed
        ? `TRIPLE_NET (NNN) confirmed via VERIFIED_LEASE${input.leaseTermsEvidenceNote ? ` (${input.leaseTermsEvidenceNote})` : ''}; INR 0 landlord operating-expense allowance applied (verify structural capex & CAM recoveries).`
        : unconfirmedZeroOpex
          ? explicitZeroOpex
            ? 'HUMAN_REVIEW_REQUIRED: Zero landlord operating expenses rejected because VERIFIED_LEASE TRIPLE_NET expense responsibility was not confirmed; conservative 15% EGI operating-expense allowance applied to avoid overstating NOI or capital value.'
            : 'HUMAN_REVIEW_REQUIRED: TRIPLE_NET claimed without VERIFIED_LEASE and confirmed expense-responsibility clause; conservative 15% EGI operating-expense allowance applied to avoid overstating NOI or capital value.'
          : 'Operating expenses were not itemised; a 15% EGI operating-expense allowance was applied.'
    );
  }
  if (rawNoiRupees < 0) {
    limitations.push(
      `Operating expenses (INR ${totalOpexRupees.toFixed(0)}) exceed Effective Gross Income (INR ${egiRupees.toFixed(0)}); Net Operating Income was floored at INR 0.`
    );
  }

  return {
    method: 'INCOME_CAPITALISATION',
    selectionStatus,
    selectionRationale,
    indicatedValuePaise: rupeesToPaise(indicatedValueRupees),
    rangeMinPaise: rupeesToPaise(lowValueRupees),
    rangeMaxPaise: rupeesToPaise(highValueRupees),
    unitRatePaise: input.areaSqFt > 0 ? rupeesToPaise(indicatedValueRupees / input.areaSqFt) : null,
    unitRateBasis: 'INR per sq.ft',
    evidenceScore,
    assumptions: [
      `Monthly rent basis: INR ${effectiveMonthlyRent.toLocaleString('en-IN')} (${input.monthlyContractualRentRupees && input.rentEvidenceSource === 'VERIFIED_LEASE' ? 'Contractual Lease (Verified)' : input.monthlyContractualRentRupees ? 'Claimed Contractual Rent (Unverified Source)' : 'Market Estimate'}).`,
      `Vacancy allowance: ${input.vacancyRatePct}%.`,
      ...(input.occupancyRatePct != null ? [`Reported occupancy rate: ${input.occupancyRatePct}%.`] : []),
      ...(input.leaseStructure ? [`Lease structure: ${input.leaseStructure}.`] : []),
      ...(input.remainingLeaseTermYears != null ? [`Remaining lease term: ${input.remainingLeaseTermYears} years.`] : []),
      ...(input.annualEscalationPct != null ? [`Contractual annual escalation: ${input.annualEscalationPct}%.`] : []),
      ...(input.securityDepositMonths != null ? [`Security deposit: ${input.securityDepositMonths} months.`] : []),
      `Local market capitalisation rate: ${input.localCapRatePct}% (${input.localCapRateEvidenceNote}).`,
      `Distinction preserved: Gross Yield = ${grossYieldPct}% vs Net Operating Income Cap Rate = ${input.localCapRatePct}%.`,
    ],
    limitations,
    calculationTrace: {
      grossAnnualRentRupees: Number(grossAnnualRentRupees.toFixed(2)),
      vacancyLossRupees: Number(vacancyLossRupees.toFixed(2)),
      effectiveGrossIncomeRupees: Number(egiRupees.toFixed(2)),
      totalOperatingExpensesRupees: Number(totalOpexRupees.toFixed(2)),
      netOperatingIncomeRupees: Number(noiRupees.toFixed(2)),
      localCapRatePct: input.localCapRatePct,
      grossYieldPct,
      leaseStructure: input.leaseStructure ?? null,
      opexResponsibilityVerified:
        itemisedOpex > 0 ||
        (input.operatingExpensesAnnualRupees != null && input.operatingExpensesAnnualRupees > 0) ||
        tripleNetOpexConfirmed,
      occupancyRatePct: input.occupancyRatePct ?? null,
      occupancyVacancyMismatch,
      remainingLeaseTermYears: input.remainingLeaseTermYears ?? null,
      annualEscalationPct: input.annualEscalationPct ?? null,
    },
    grossAnnualRentPaise: rupeesToPaise(grossAnnualRentRupees),
    effectiveGrossIncomePaise: rupeesToPaise(egiRupees),
    totalOpexPaise: rupeesToPaise(totalOpexRupees),
    noiAnnualPaise: rupeesToPaise(noiRupees),
    grossYieldPct,
    netCapRatePct: input.localCapRatePct,
    sensitivityMatrix,
  };
}

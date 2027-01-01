/**
 * PROVENTA — ENGINE 5: DISCOUNTED CASH FLOW (DCF) & INVESTMENT ENGINE (Part C)
 *
 * Strictly separates:
 * - Unlevered Property-Level Cash Flows -> Property NPV & Property IRR
 * - Leveraged Equity Cash Flows (initial equity, annual debt service, exit loan payoff) -> Leveraged Equity IRR & Cash-on-Cash Return
 * Never mixes loan proceeds with property NOI.
 * Produces Base, Optimistic, Conservative, and optional User-Defined scenarios.
 */

import {
  rupeesToPaise,
  type MethodResultSummary,
  type MethodSelectionStatus,
} from '../types';

export interface DcfFinancingInput {
  ltvPct: number;           // e.g. 60%
  interestRatePct: number;  // e.g. 9.25%
  loanTenureYears: number;  // e.g. 15
}

export interface DcfEngineInput {
  initialAcquisitionPriceRupees: number;
  acquisitionCostsPct: number; // stamp duty + registration + legal (e.g. 6%)
  year1GrossRentRupees: number;
  rentalGrowthPct: number;     // e.g. 5%
  vacancyPct: number;          // e.g. 7%
  opexPctOfEgi: number;        // e.g. 15%
  annualCapexPctOfEgi: number; // e.g. 2%
  holdingPeriodYears: number;  // e.g. 5..10
  discountRatePct: number;     // e.g. 11%
  terminalCapRatePct: number;  // e.g. 8%
  exitTransactionCostPct?: number | null; // default 2%
  financing?: DcfFinancingInput | null;
  userScenarioOverrides?: {
    rentalGrowthPct?: number;
    vacancyPct?: number;
    discountRatePct?: number;
    terminalCapRatePct?: number;
  } | null;
}

export interface DcfAnnualCashFlow {
  year: number;
  grossRentRupees: number;
  vacancyLossRupees: number;
  egiRupees: number;
  opexRupees: number;
  noiRupees: number;
  capexRupees: number;
  unleveredCashFlowRupees: number;
  debtServiceRupees: number;
  leveragedEquityCashFlowRupees: number;
}

export interface DcfScenarioOutput {
  scenarioName: 'BASE' | 'OPTIMISTIC' | 'CONSERVATIVE' | 'USER_DEFINED';
  holdingPeriodYears: number;
  discountRatePct: number;
  terminalCapRatePct: number;
  rentalGrowthPct: number;
  vacancyPct: number;
  acquisitionPricePaise: bigint;
  npvPaise: bigint;
  indicatedPresentValuePaise: bigint;
  propertyIrrPct: number | null;
  leveragedEquityIrrPct: number | null;
  terminalValuePaise: bigint;
  exitYieldPct: number;
  cashOnCashYr1Pct: number | null;
  schedule: DcfAnnualCashFlow[];
}

/** Standard NPV calculation for cash flows [CF0, CF1, ..., CFn]. */
export function computeNpv(cashFlows: number[], discountRate: number): number {
  let total = 0;
  for (let t = 0; t < cashFlows.length; t++) {
    total += cashFlows[t] / Math.pow(1 + discountRate, t);
  }
  return total;
}

/** Robust bisection + Newton-Raphson IRR solver returning percentage (e.g. 12.45) or null if non-convergent. */
export function computeIrrPct(cashFlows: number[]): number | null {
  const hasPos = cashFlows.some((c) => c > 0);
  const hasNeg = cashFlows.some((c) => c < 0);
  if (!hasPos || !hasNeg) return null;

  let low = -0.95;
  let high = 5.0;
  let npvLow = computeNpv(cashFlows, low);
  let npvHigh = computeNpv(cashFlows, high);
  if (npvLow * npvHigh > 0) return null;

  for (let i = 0; i < 120; i++) {
    const mid = (low + high) / 2;
    const npvMid = computeNpv(cashFlows, mid);
    if (Math.abs(npvMid) < 1e-4) {
      return Number((mid * 100).toFixed(2));
    }
    if (npvLow * npvMid < 0) {
      high = mid;
      npvHigh = npvMid;
    } else {
      low = mid;
      npvLow = npvMid;
    }
  }
  return Number((((low + high) / 2) * 100).toFixed(2));
}

function computeAnnualDebtServiceAndBalance(
  principal: number,
  annualRatePct: number,
  tenureYears: number,
  holdingYears: number
): { annualDebtService: number; remainingBalanceAtExit: number } {
  if (principal <= 0 || tenureYears <= 0) {
    return { annualDebtService: 0, remainingBalanceAtExit: 0 };
  }
  const r = annualRatePct / 100;
  if (r <= 0) {
    const annual = principal / tenureYears;
    return {
      annualDebtService: annual,
      remainingBalanceAtExit: Math.max(0, principal - annual * holdingYears),
    };
  }
  const factor = Math.pow(1 + r, tenureYears);
  const annualDebtService = (principal * r * factor) / (factor - 1);
  let balance = principal;
  for (let y = 1; y <= Math.min(holdingYears, tenureYears); y++) {
    const interest = balance * r;
    const principalPaid = annualDebtService - interest;
    balance = Math.max(0, balance - principalPaid);
  }
  return { annualDebtService, remainingBalanceAtExit: balance };
}

function runSingleDcfScenario(
  scenarioName: DcfScenarioOutput['scenarioName'],
  input: DcfEngineInput,
  overrides: {
    rentalGrowthDelta?: number;
    vacancyDelta?: number;
    discountDelta?: number;
    terminalCapDelta?: number;
    exact?: NonNullable<DcfEngineInput['userScenarioOverrides']>;
  }
): DcfScenarioOutput {
  const holdYears = Math.max(1, Math.min(30, Math.round(input.holdingPeriodYears)));
  const rentalGrowthPct = overrides.exact?.rentalGrowthPct ?? input.rentalGrowthPct + (overrides.rentalGrowthDelta ?? 0);
  const vacancyPct = Math.max(0, Math.min(60, overrides.exact?.vacancyPct ?? input.vacancyPct + (overrides.vacancyDelta ?? 0)));
  const discountRatePct = Math.max(1, overrides.exact?.discountRatePct ?? input.discountRatePct + (overrides.discountDelta ?? 0));
  const terminalCapRatePct = Math.max(
    1,
    overrides.exact?.terminalCapRatePct ?? input.terminalCapRatePct + (overrides.terminalCapDelta ?? 0)
  );
  const exitCostPct = input.exitTransactionCostPct ?? 2;

  const totalAcquisitionOutflow = input.initialAcquisitionPriceRupees * (1 + input.acquisitionCostsPct / 100);
  const loanPrincipal = input.financing
    ? input.initialAcquisitionPriceRupees * (Math.max(0, Math.min(85, input.financing.ltvPct)) / 100)
    : 0;
  const initialEquityOutflow = totalAcquisitionOutflow - loanPrincipal;

  const { annualDebtService, remainingBalanceAtExit } = input.financing
    ? computeAnnualDebtServiceAndBalance(
        loanPrincipal,
        input.financing.interestRatePct,
        input.financing.loanTenureYears,
        holdYears
      )
    : { annualDebtService: 0, remainingBalanceAtExit: 0 };

  const schedule: DcfAnnualCashFlow[] = [];
  const unleveredFlows: number[] = [-totalAcquisitionOutflow];
  const equityFlows: number[] = [-initialEquityOutflow];

  let lastGrossRent = input.year1GrossRentRupees;
  for (let y = 1; y <= holdYears; y++) {
    const grossRent = y === 1 ? input.year1GrossRentRupees : lastGrossRent * (1 + rentalGrowthPct / 100);
    lastGrossRent = grossRent;
    const vacancyLoss = grossRent * (vacancyPct / 100);
    const egi = grossRent - vacancyLoss;
    const opex = egi * (input.opexPctOfEgi / 100);
    const noi = egi - opex;
    const capex = egi * (input.annualCapexPctOfEgi / 100);
    const unleveredOpCf = noi - capex;
    const equityOpCf = unleveredOpCf - annualDebtService;

    schedule.push({
      year: y,
      grossRentRupees: Number(grossRent.toFixed(2)),
      vacancyLossRupees: Number(vacancyLoss.toFixed(2)),
      egiRupees: Number(egi.toFixed(2)),
      opexRupees: Number(opex.toFixed(2)),
      noiRupees: Number(noi.toFixed(2)),
      capexRupees: Number(capex.toFixed(2)),
      unleveredCashFlowRupees: Number(unleveredOpCf.toFixed(2)),
      debtServiceRupees: Number(annualDebtService.toFixed(2)),
      leveragedEquityCashFlowRupees: Number(equityOpCf.toFixed(2)),
    });
    unleveredFlows.push(unleveredOpCf);
    equityFlows.push(equityOpCf);
  }

  // Forward Year N+1 NOI for Terminal Value
  const yrNPlus1Gross = lastGrossRent * (1 + rentalGrowthPct / 100);
  const yrNPlus1Egi = yrNPlus1Gross * (1 - vacancyPct / 100);
  const yrNPlus1Noi = yrNPlus1Egi * (1 - input.opexPctOfEgi / 100);
  const grossTerminalValue = yrNPlus1Noi / (terminalCapRatePct / 100);
  const netTerminalValue = grossTerminalValue * (1 - exitCostPct / 100);

  // Add net exit proceeds to final year cash flow
  unleveredFlows[holdYears] += netTerminalValue;
  equityFlows[holdYears] += netTerminalValue - remainingBalanceAtExit;

  const discountDec = discountRatePct / 100;
  const npvRupees = computeNpv(unleveredFlows, discountDec);
  const pvOfInflowsRupees = npvRupees + totalAcquisitionOutflow;
  const propertyIrrPct = computeIrrPct(unleveredFlows);
  const leveragedEquityIrrPct = input.financing ? computeIrrPct(equityFlows) : null;
  const cashOnCashYr1Pct =
    initialEquityOutflow > 0 && schedule.length > 0
      ? Number(((schedule[0].leveragedEquityCashFlowRupees / initialEquityOutflow) * 100).toFixed(2))
      : null;

  return {
    scenarioName,
    holdingPeriodYears: holdYears,
    discountRatePct,
    terminalCapRatePct,
    rentalGrowthPct,
    vacancyPct,
    acquisitionPricePaise: rupeesToPaise(input.initialAcquisitionPriceRupees),
    npvPaise: rupeesToPaise(npvRupees),
    indicatedPresentValuePaise: rupeesToPaise(Math.max(0, pvOfInflowsRupees)),
    propertyIrrPct,
    leveragedEquityIrrPct,
    terminalValuePaise: rupeesToPaise(netTerminalValue),
    exitYieldPct: terminalCapRatePct,
    cashOnCashYr1Pct,
    schedule,
  };
}

export function runDcfEngine(params: {
  input?: DcfEngineInput | null;
  selectionStatus: MethodSelectionStatus;
  selectionRationale: string;
}): MethodResultSummary & { scenarios: DcfScenarioOutput[] } {
  const { input, selectionStatus, selectionRationale } = params;

  if (
    !input ||
    selectionStatus === 'INAPPLICABLE' ||
    selectionStatus === 'INSUFFICIENT_EVIDENCE' ||
    !Number.isFinite(input.initialAcquisitionPriceRupees) ||
    input.initialAcquisitionPriceRupees <= 0 ||
    !Number.isFinite(input.year1GrossRentRupees) ||
    input.year1GrossRentRupees <= 0 ||
    !Number.isFinite(input.discountRatePct) ||
    input.discountRatePct <= 0 ||
    !Number.isFinite(input.terminalCapRatePct) ||
    input.terminalCapRatePct <= 0 ||
    !Number.isFinite(input.holdingPeriodYears) ||
    input.holdingPeriodYears < 1 ||
    !Number.isFinite(input.acquisitionCostsPct) ||
    input.acquisitionCostsPct < 0 ||
    !Number.isFinite(input.vacancyPct) ||
    input.vacancyPct < 0 ||
    input.vacancyPct >= 100 ||
    !Number.isFinite(input.opexPctOfEgi) ||
    input.opexPctOfEgi < 0 ||
    input.opexPctOfEgi >= 100
  ) {
    return {
      method: 'DCF',
      selectionStatus: selectionStatus === 'INAPPLICABLE' ? 'INAPPLICABLE' : 'INSUFFICIENT_EVIDENCE',
      selectionRationale,
      indicatedValuePaise: null,
      rangeMinPaise: null,
      rangeMaxPaise: null,
      unitRatePaise: null,
      unitRateBasis: null,
      evidenceScore: 0,
      assumptions: [],
      limitations: ['Insufficient projection assumptions to execute Discounted Cash Flow analysis.'],
      calculationTrace: {},
      scenarios: [],
    };
  }

  const base = runSingleDcfScenario('BASE', input, {});
  const optimistic = runSingleDcfScenario('OPTIMISTIC', input, {
    rentalGrowthDelta: 1.5,
    vacancyDelta: -2,
    discountDelta: -0.5,
    terminalCapDelta: -0.5,
  });
  const conservative = runSingleDcfScenario('CONSERVATIVE', input, {
    rentalGrowthDelta: -1.5,
    vacancyDelta: 3,
    discountDelta: 1.0,
    terminalCapDelta: 0.75,
  });

  const scenarios: DcfScenarioOutput[] = [base, optimistic, conservative];
  if (input.userScenarioOverrides) {
    scenarios.push(runSingleDcfScenario('USER_DEFINED', input, { exact: input.userScenarioOverrides }));
  }

  return {
    method: 'DCF',
    selectionStatus,
    selectionRationale,
    indicatedValuePaise: base.indicatedPresentValuePaise,
    rangeMinPaise: conservative.indicatedPresentValuePaise,
    rangeMaxPaise: optimistic.indicatedPresentValuePaise,
    unitRatePaise: null,
    unitRateBasis: 'Investor-Specific Present Value (INR)',
    evidenceScore: 74,
    assumptions: [
      `Holding period: ${base.holdingPeriodYears} yrs | Discount Rate: ${base.discountRatePct}% | Terminal Cap Rate: ${base.terminalCapRatePct}%.`,
      `Rental growth: ${base.rentalGrowthPct}%/yr | Vacancy: ${base.vacancyPct}% | OpEx: ${input.opexPctOfEgi}% EGI | CapEx: ${input.annualCapexPctOfEgi}% EGI.`,
      'Property-level unlevered cash flows (Property IRR) are strictly separated from leveraged equity cash flows (Equity IRR).',
    ],
    limitations: [
      'DCF represents investor-specific Investment Value sensitive to discount rate, exit yield, and growth projections — distinct from universal Market Value.',
    ],
    calculationTrace: {
      baseNpvRupees: Number(base.npvPaise) / 100,
      basePropertyIrrPct: base.propertyIrrPct,
      baseLeveragedEquityIrrPct: base.leveragedEquityIrrPct,
      baseTerminalValueRupees: Number(base.terminalValuePaise) / 100,
      baseCashOnCashYr1Pct: base.cashOnCashYr1Pct,
    },
    scenarios,
  };
}

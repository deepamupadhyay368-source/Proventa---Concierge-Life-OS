/**
 * PROVENTA — ENGINE 4: LAND RESIDUAL / DEVELOPMENT APPROACH (Part C)
 *
 * Calculates Gross Development Value (GDV) minus all development costs,
 * finance, contingency, and developer's required profit to derive Residual Land Value.
 *
 * Strict Planning Safeguard:
 * - NEVER assumes permissible FSI/FAR or development rights without verified zoning/planning input.
 * - Flags missing zoning, planning, or approval information explicitly.
 */

import {
  rupeesToPaise,
  type MethodResultSummary,
  type MethodSelectionStatus,
} from '../types';

export interface LandResidualInput {
  landAreaSqFt: number;
  zoningClassification?: string | null;
  zoningAndFsiVerified: boolean;
  zoningVerificationSource?: string | null;
  permissibleFsi: number; // e.g. 1.8, 2.7, 4.0 (Gujarat GDCR)
  saleableEfficiencyRatio?: number | null; // default 0.80 of built-up area if not provided
  expectedSaleRatePerSqFtRupees: number;
  constructionCostPerSqFtRupees: number;
  landPreparationCostRupees?: number | null;
  infrastructureCostPctOfConstruction?: number | null; // default 8%
  professionalFeesPctOfConstruction?: number | null;   // default 5%
  statutoryApprovalCostPctOfConstruction?: number | null; // default 6%
  marketingAndAdminPctOfGdv?: number | null;           // default 4%
  contingencyPctOfHardCosts?: number | null;           // default 5%
  financeInterestRatePct: number;                      // e.g. 11.5%
  developmentTimelineMonths: number;                   // e.g. 36
  absorptionPeriodMonths: number;                      // e.g. 42
  developerRequiredProfitPctOfGdv: number;             // e.g. 18%
}

export interface ResidualSensitivityScenario {
  label: string;
  parameterChanged: string;
  residualLandValuePaise: bigint;
  deltaPctFromBase: number;
}

function computeResidual(input: LandResidualInput, overrides?: {
  saleRateMult?: number;
  constCostMult?: number;
  timelineAddMonths?: number;
  interestDeltaPct?: number;
  fsiMult?: number;
}) {
  const fsi = input.permissibleFsi * (overrides?.fsiMult ?? 1);
  const permissibleBuiltUpSqFt = input.landAreaSqFt * fsi;
  const efficiency = input.saleableEfficiencyRatio ?? 0.82;
  const saleableAreaSqFt = permissibleBuiltUpSqFt * efficiency;

  const saleRate = input.expectedSaleRatePerSqFtRupees * (overrides?.saleRateMult ?? 1);
  const gdvRupees = saleableAreaSqFt * saleRate;

  const constRate = input.constructionCostPerSqFtRupees * (overrides?.constCostMult ?? 1);
  const constructionCostRupees = permissibleBuiltUpSqFt * constRate;
  const landPrepRupees = input.landPreparationCostRupees ?? constructionCostRupees * 0.02;
  const infraCostRupees = constructionCostRupees * ((input.infrastructureCostPctOfConstruction ?? 8) / 100);
  const profFeesRupees = constructionCostRupees * ((input.professionalFeesPctOfConstruction ?? 5) / 100);
  const statutoryCostRupees = constructionCostRupees * ((input.statutoryApprovalCostPctOfConstruction ?? 6) / 100);

  const hardCosts = landPrepRupees + constructionCostRupees + infraCostRupees;
  const contingencyRupees = hardCosts * ((input.contingencyPctOfHardCosts ?? 5) / 100);
  const marketingAdminRupees = gdvRupees * ((input.marketingAndAdminPctOfGdv ?? 4) / 100);

  // Average S-curve drawdown approximation (50% average balance over total project period)
  const totalMonths = Math.max(6, input.developmentTimelineMonths + (overrides?.timelineAddMonths ?? 0));
  const interestRate = Math.max(0, input.financeInterestRatePct + (overrides?.interestDeltaPct ?? 0)) / 100;
  const preFinanceCosts = hardCosts + profFeesRupees + statutoryCostRupees + contingencyRupees + marketingAdminRupees;
  const financeCostRupees = preFinanceCosts * 0.5 * interestRate * (totalMonths / 12);

  const developerProfitRupees = gdvRupees * (input.developerRequiredProfitPctOfGdv / 100);
  const totalDeductionsRupees = preFinanceCosts + financeCostRupees + developerProfitRupees;
  const residualLandValueRupees = gdvRupees - totalDeductionsRupees;

  return {
    permissibleBuiltUpSqFt,
    saleableAreaSqFt,
    gdvRupees,
    landPrepRupees,
    constructionCostRupees,
    infraCostRupees,
    profFeesRupees,
    statutoryCostRupees,
    contingencyRupees,
    marketingAdminRupees,
    financeCostRupees,
    developerProfitRupees,
    totalDeductionsRupees,
    residualLandValueRupees,
  };
}

export function runLandResidualEngine(params: {
  input?: LandResidualInput | null;
  selectionStatus: MethodSelectionStatus;
  selectionRationale: string;
}): MethodResultSummary & { sensitivityScenarios: ResidualSensitivityScenario[] } {
  const { input, selectionStatus, selectionRationale } = params;

  if (
    !input ||
    selectionStatus === 'INAPPLICABLE' ||
    selectionStatus === 'INSUFFICIENT_EVIDENCE' ||
    !input.zoningAndFsiVerified ||
    !Number.isFinite(input.landAreaSqFt) ||
    input.landAreaSqFt <= 0 ||
    !Number.isFinite(input.permissibleFsi) ||
    input.permissibleFsi <= 0 ||
    !Number.isFinite(input.expectedSaleRatePerSqFtRupees) ||
    input.expectedSaleRatePerSqFtRupees <= 0 ||
    !Number.isFinite(input.constructionCostPerSqFtRupees) ||
    input.constructionCostPerSqFtRupees <= 0 ||
    !Number.isFinite(input.financeInterestRatePct) ||
    input.financeInterestRatePct < 0 ||
    !Number.isFinite(input.developerRequiredProfitPctOfGdv) ||
    input.developerRequiredProfitPctOfGdv < 0 ||
    input.developerRequiredProfitPctOfGdv >= 100
  ) {
    const missingReason =
      input && !input.zoningAndFsiVerified
        ? 'Missing verified zoning/planning approval or GDCR FSI confirmation — PROVENTA refuses to assume permissible FSI or development rights.'
        : 'Insufficient development feasibility inputs for Land Residual Approach.';
    return {
      method: 'LAND_RESIDUAL',
      selectionStatus: 'INSUFFICIENT_EVIDENCE',
      selectionRationale: missingReason,
      indicatedValuePaise: null,
      rangeMinPaise: null,
      rangeMaxPaise: null,
      unitRatePaise: null,
      unitRateBasis: 'INR per sq.ft (Land)',
      evidenceScore: 0,
      assumptions: [],
      limitations: [missingReason],
      calculationTrace: { zoningAndFsiVerified: input?.zoningAndFsiVerified ?? false },
      sensitivityScenarios: [],
    };
  }

  const base = computeResidual(input);
  const baseVal = base.residualLandValueRupees;

  const scenariosDef: Array<{ label: string; param: string; overrides: Parameters<typeof computeResidual>[1] }> = [
    { label: 'Sale Price -10%', param: 'Sale Price', overrides: { saleRateMult: 0.9 } },
    { label: 'Sale Price +10%', param: 'Sale Price', overrides: { saleRateMult: 1.1 } },
    { label: 'Construction Cost +10%', param: 'Construction Cost', overrides: { constCostMult: 1.1 } },
    { label: 'Approval / Timeline Delay (+6 months)', param: 'Approval Delay', overrides: { timelineAddMonths: 6 } },
    { label: 'Interest Rate +200 bps', param: 'Interest Rate', overrides: { interestDeltaPct: 2 } },
    { label: 'FSI / Development Density -10%', param: 'Development Density', overrides: { fsiMult: 0.9 } },
  ];

  const sensitivityScenarios: ResidualSensitivityScenario[] = scenariosDef.map((s) => {
    const res = computeResidual(input, s.overrides);
    const deltaPct =
      Math.abs(baseVal) > 1 ? Number((((res.residualLandValueRupees - baseVal) / Math.abs(baseVal)) * 100).toFixed(2)) : 0;
    return {
      label: s.label,
      parameterChanged: s.param,
      residualLandValuePaise: rupeesToPaise(res.residualLandValueRupees),
      deltaPctFromBase: deltaPct,
    };
  });

  const minScenarioVal = Math.min(baseVal, ...sensitivityScenarios.map((s) => Number(s.residualLandValuePaise) / 100));
  const maxScenarioVal = Math.max(baseVal, ...sensitivityScenarios.map((s) => Number(s.residualLandValuePaise) / 100));

  const limitations: string[] = [
    'Residual land valuation is highly sensitive to sale-price, construction-cost, and approval-timeline assumptions.',
  ];
  if (baseVal <= 0) {
    limitations.push(
      'Computed residual land value is zero or negative under current cost and profit assumptions, indicating development infeasibility at these parameters.'
    );
  }

  return {
    method: 'LAND_RESIDUAL',
    selectionStatus,
    selectionRationale,
    indicatedValuePaise: rupeesToPaise(Math.max(0, baseVal)),
    rangeMinPaise: rupeesToPaise(Math.max(0, minScenarioVal)),
    rangeMaxPaise: rupeesToPaise(Math.max(0, maxScenarioVal)),
    unitRatePaise: rupeesToPaise(Math.max(0, baseVal) / input.landAreaSqFt),
    unitRateBasis: 'INR per sq.ft (Land)',
    evidenceScore: 76,
    assumptions: [
      `Verified Zoning: ${input.zoningClassification || 'Confirmed by user/planning record'}${input.zoningVerificationSource ? ` (${input.zoningVerificationSource})` : ''} | Permissible FSI: ${input.permissibleFsi}.`,
      `Permissible Built-up: ${Math.round(base.permissibleBuiltUpSqFt).toLocaleString('en-IN')} sq.ft | Saleable: ${Math.round(base.saleableAreaSqFt).toLocaleString('en-IN')} sq.ft.`,
      `Developer Required Profit: ${input.developerRequiredProfitPctOfGdv}% of GDV | Finance Rate: ${input.financeInterestRatePct}% | Timeline: ${input.developmentTimelineMonths} months.`,
    ],
    limitations,
    calculationTrace: {
      gdvRupees: Number(base.gdvRupees.toFixed(2)),
      landPrepRupees: Number(base.landPrepRupees.toFixed(2)),
      constructionCostRupees: Number(base.constructionCostRupees.toFixed(2)),
      infraCostRupees: Number(base.infraCostRupees.toFixed(2)),
      profFeesRupees: Number(base.profFeesRupees.toFixed(2)),
      statutoryCostRupees: Number(base.statutoryCostRupees.toFixed(2)),
      contingencyRupees: Number(base.contingencyRupees.toFixed(2)),
      marketingAdminRupees: Number(base.marketingAdminRupees.toFixed(2)),
      financeCostRupees: Number(base.financeCostRupees.toFixed(2)),
      developerProfitRupees: Number(base.developerProfitRupees.toFixed(2)),
      residualLandValueRupees: Number(baseVal.toFixed(2)),
    },
    sensitivityScenarios,
  };
}

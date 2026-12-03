import type { GeneratedRiskFinding } from '../types';

export interface ReraFinancialPeriodInput {
  id?: string;
  reraNumber: string;
  reportingPeriod: string;
  asOfDate: string | Date;
  estimatedLandCostPaise?: bigint | number | string | null;
  estimatedConstructionCostPaise?: bigint | number | string | null;
  totalEstimatedCostPaise?: bigint | number | string | null;
  collectionsReportedPaise?: bigint | number | string | null;
  depositedIn70PctAccountPaise?: bigint | number | string | null;
  withdrawnAmountPaise?: bigint | number | string | null;
  expenditureReportedPaise?: bigint | number | string | null;
  reportedPhysicalProgressPct?: number | null;
  reportedFinancialProgressPct?: number | null;
  form1Present: boolean;
  form2Present: boolean;
  form3Present: boolean;
  form5Present: boolean;
  sourceDocumentId?: string | null;
  sourceUrl?: string | null;
}

export interface FinancialAnomalyThresholds {
  /** Percentage points by which financial progress may exceed physical progress before flagging */
  maxFinMinusPhysPct: number;
  /** Minimum Section 4(2)(l)(D) separate account deposit ratio (statutory = 0.70) */
  minSeparateAccountDepositRatio: number;
  /** Cost escalation threshold between periods (e.g. 0.20 = 20%) */
  maxCostEscalationRatio: number;
  /** Withdrawal vs expenditure mismatch ratio (e.g. 0.15 = 15%) */
  maxWithdrawalExpenditureGapRatio: number;
}

export const DEFAULT_FINANCIAL_THRESHOLDS: FinancialAnomalyThresholds = {
  maxFinMinusPhysPct: 15,
  minSeparateAccountDepositRatio: 0.70,
  maxCostEscalationRatio: 0.20,
  maxWithdrawalExpenditureGapRatio: 0.15,
};

function toBigIntOrNull(v: bigint | number | string | null | undefined): bigint | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'bigint') return v;
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return null;
    return BigInt(Math.round(v));
  }
  try {
    return BigInt(v);
  } catch {
    return null;
  }
}

function formatInrFromPaise(paise: bigint): string {
  const rupees = Number(paise) / 100;
  const crores = rupees / 1e7;
  if (Math.abs(crores) >= 1) {
    return `Rs ${crores.toFixed(2)} Cr`;
  }
  const lakhs = rupees / 1e5;
  if (Math.abs(lakhs) >= 1) {
    return `Rs ${lakhs.toFixed(2)} L`;
  }
  return `Rs ${rupees.toFixed(0)}`;
}

/**
 * ENGINE D — RERA FUND UTILISATION & FINANCIAL ANOMALY INTELLIGENCE
 * Implements Section 4(2)(l)(D) of RERA 2016 (70% separate-account rule & withdrawal certification).
 *
 * MANDATORY LEGAL SAFEGUARD:
 * A financial discrepancy NEVER establishes fraud, diversion of funds, misappropriation, or
 * criminal conduct. Findings are strictly classified as FINANCIAL_ANOMALY_REQUIRING_INVESTIGATION,
 * DOCUMENTARY_INCONSISTENCY, CONFIRMED_STATUTORY_NON_COMPLIANCE, or INSUFFICIENT_INFORMATION.
 */
export function runFinancialAnomalyEngine(
  periods: ReraFinancialPeriodInput[],
  thresholds: FinancialAnomalyThresholds = DEFAULT_FINANCIAL_THRESHOLDS,
): GeneratedRiskFinding[] {
  const findings: GeneratedRiskFinding[] = [];

  if (periods.length === 0) {
    findings.push({
      engine: 'FINANCIAL_ANOMALY',
      classification: 'INSUFFICIENT_INFORMATION',
      severity: 'MODERATE',
      isCriticalOverride: false,
      title: 'No RERA Financial Disclosures Available for Analysis',
      description:
        'No Form-1 (Architect), Form-2 (Engineer), Form-3 (Chartered Accountant), or Form-5 (Annual Audit) financial periods were provided. Financial utilisation cannot be assessed without statutory disclosures.',
      confidence: 'HIGH',
      requiredVerification:
        'Upload GujRERA Form-1, Form-2, Form-3, and Form-5 filings across consecutive quarters for Section 4(2)(l)(D) reconciliation.',
    });
    return findings;
  }

  const sorted = [...periods].sort(
    (a, b) => new Date(a.asOfDate).getTime() - new Date(b.asOfDate).getTime(),
  );

  for (const p of sorted) {
    const collections = toBigIntOrNull(p.collectionsReportedPaise);
    const deposited = toBigIntOrNull(p.depositedIn70PctAccountPaise);
    const withdrawn = toBigIntOrNull(p.withdrawnAmountPaise);
    const expenditure = toBigIntOrNull(p.expenditureReportedPaise);
    const landCost = toBigIntOrNull(p.estimatedLandCostPaise);
    const constCost = toBigIntOrNull(p.estimatedConstructionCostPaise);
    const totalCost = toBigIntOrNull(p.totalEstimatedCostPaise);

    // 1. Section 4(2)(l)(D) 70% Separate Account Deposit Check
    if (collections !== null && collections > BigInt(0) && deposited !== null) {
      const ratio = Number(deposited) / Number(collections);
      if (ratio < thresholds.minSeparateAccountDepositRatio - 0.005) {
        const required70 = (collections * BigInt(70)) / BigInt(100);
        const shortfall = required70 - deposited;
        findings.push({
          engine: 'FINANCIAL_ANOMALY',
          classification: 'FINANCIAL_ANOMALY_REQUIRING_INVESTIGATION',
          severity: ratio < 0.5 ? 'CRITICAL' : 'HIGH',
          isCriticalOverride: false,
          title: `Separate-Account Deposit Ratio Below 70% Statutory Benchmark (${(ratio * 100).toFixed(1)}%) — ${p.reportingPeriod}`,
          description: `Disclosed deposits into the RERA Section 4(2)(l)(D) separate project account represent ${(ratio * 100).toFixed(1)}% of reported allottee collections in ${p.reportingPeriod}. This documentary variance requires Chartered Accountant reconciliation and does not by itself establish misappropriation.`,
          calculation: {
            originalFigure: `${formatInrFromPaise(collections)} (Reported Collections)`,
            comparisonFigure: `${formatInrFromPaise(deposited)} (Deposited in 70% Account)`,
            formula: 'depositedIn70PctAccount / collectionsReported vs 70.0% statutory threshold',
            difference: `${formatInrFromPaise(shortfall)} below 70% benchmark (${((0.70 - ratio) * 100).toFixed(1)} pp)`,
            reportingPeriod: p.reportingPeriod,
          },
          evidenceDocumentId: p.sourceDocumentId,
          sourceUrl: p.sourceUrl,
          confidence: 'HIGH',
          requiredVerification:
            'Verify Form-3 (CA Certificate), Form-5 (Annual Audit), and RERA designated bank account reconciliation statement with the project Chartered Accountant.',
        });
      }
    }

    // 2. Financial Progress Materially Exceeding Reported Physical Progress
    if (
      typeof p.reportedPhysicalProgressPct === 'number' &&
      typeof p.reportedFinancialProgressPct === 'number'
    ) {
      const gap = p.reportedFinancialProgressPct - p.reportedPhysicalProgressPct;
      if (gap > thresholds.maxFinMinusPhysPct) {
        findings.push({
          engine: 'FINANCIAL_ANOMALY',
          classification: 'FINANCIAL_ANOMALY_REQUIRING_INVESTIGATION',
          severity: gap > 30 ? 'HIGH' : 'ELEVATED',
          isCriticalOverride: false,
          title: `Financial Progress Exceeds Physical Progress by ${gap.toFixed(1)} Percentage Points (${p.reportingPeriod})`,
          description: `Reported financial progress (${p.reportedFinancialProgressPct.toFixed(1)}%) materially exceeds reported physical construction progress (${p.reportedPhysicalProgressPct.toFixed(1)}%) in ${p.reportingPeriod}. May reflect front-loaded land cost, mobilization advances, or a utilization anomaly requiring CA/Engineer verification.`,
          calculation: {
            originalFigure: `${p.reportedPhysicalProgressPct.toFixed(1)}% (Physical Progress)`,
            comparisonFigure: `${p.reportedFinancialProgressPct.toFixed(1)}% (Financial Progress)`,
            formula: 'reportedFinancialProgressPct - reportedPhysicalProgressPct',
            difference: `+${gap.toFixed(1)} percentage points (threshold: ${thresholds.maxFinMinusPhysPct} pp)`,
            reportingPeriod: p.reportingPeriod,
          },
          evidenceDocumentId: p.sourceDocumentId,
          sourceUrl: p.sourceUrl,
          confidence: 'HIGH',
          requiredVerification:
            'Reconcile Form-1 (Architect physical completion) against Form-2 (Engineer cost incurred) and Form-3 (CA withdrawal certification).',
        });
      }
    }

    // 3. Withdrawal vs Reported Expenditure Discrepancy
    if (withdrawn !== null && expenditure !== null && expenditure > BigInt(0)) {
      const gap = withdrawn - expenditure;
      const gapRatio = Number(gap) / Number(expenditure);
      if (gapRatio > thresholds.maxWithdrawalExpenditureGapRatio) {
        findings.push({
          engine: 'FINANCIAL_ANOMALY',
          classification: 'FINANCIAL_ANOMALY_REQUIRING_INVESTIGATION',
          severity: gapRatio > 0.35 ? 'HIGH' : 'ELEVATED',
          isCriticalOverride: false,
          title: `Reported Withdrawals Exceed Disclosed Expenditure by ${(gapRatio * 100).toFixed(1)}% (${p.reportingPeriod})`,
          description: `Disclosed withdrawals (${formatInrFromPaise(withdrawn)}) exceed reported project expenditure (${formatInrFromPaise(expenditure)}) in ${p.reportingPeriod}. Requires documentary reconciliation; does not establish unauthorized utilization without bank-statement audit.`,
          calculation: {
            originalFigure: `${formatInrFromPaise(expenditure)} (Reported Expenditure)`,
            comparisonFigure: `${formatInrFromPaise(withdrawn)} (Reported Withdrawals)`,
            formula: '(withdrawn - expenditure) / expenditure × 100',
            difference: `+${formatInrFromPaise(gap)} (+${(gapRatio * 100).toFixed(1)}%)`,
            reportingPeriod: p.reportingPeriod,
          },
          evidenceDocumentId: p.sourceDocumentId,
          sourceUrl: p.sourceUrl,
          confidence: 'HIGH',
          requiredVerification:
            'Verify whether the variance represents land-cost reimbursement, supplier advances, or unrecorded contractor invoices in Form-3/Form-5.',
        });
      }
    }

    // 4. Component Sum Arithmetic Consistency (Land + Construction vs Total Estimated Cost)
    if (landCost !== null && constCost !== null && totalCost !== null && totalCost > BigInt(0)) {
      const sum = landCost + constCost;
      const diff = sum > totalCost ? sum - totalCost : totalCost - sum;
      const pct = (Number(diff) / Number(totalCost)) * 100;
      if (pct > 5) {
        findings.push({
          engine: 'FINANCIAL_ANOMALY',
          classification: 'DOCUMENTARY_INCONSISTENCY',
          severity: 'MODERATE',
          isCriticalOverride: false,
          title: `Estimated Cost Component Mismatch (${pct.toFixed(1)}%) — ${p.reportingPeriod}`,
          description: `Land cost (${formatInrFromPaise(landCost)}) + construction cost (${formatInrFromPaise(constCost)}) = ${formatInrFromPaise(sum)}, differing from disclosed total estimated cost (${formatInrFromPaise(totalCost)}).`,
          calculation: {
            originalFigure: `${formatInrFromPaise(sum)} (Land + Construction)`,
            comparisonFigure: `${formatInrFromPaise(totalCost)} (Disclosed Total Cost)`,
            formula: '|(land + construction) - total| / total × 100',
            difference: `${formatInrFromPaise(diff)} (${pct.toFixed(1)}%)`,
            reportingPeriod: p.reportingPeriod,
          },
          evidenceDocumentId: p.sourceDocumentId,
          sourceUrl: p.sourceUrl,
          confidence: 'HIGH',
          requiredVerification: 'Confirm unit consistency (INR Lakhs vs Crores) and check Form-2/Form-3 schedules.',
        });
      }
    }

    // 5. Missing Statutory Withdrawal Certificates (Form-1, Form-2, Form-3) when withdrawals > 0
    const missingCerts: string[] = [];
    if (!p.form1Present) missingCerts.push('Form-1 (Architect)');
    if (!p.form2Present) missingCerts.push('Form-2 (Engineer)');
    if (!p.form3Present) missingCerts.push('Form-3 (Chartered Accountant)');

    if (missingCerts.length > 0 && (withdrawn === null || withdrawn > BigInt(0))) {
      findings.push({
        engine: 'FINANCIAL_ANOMALY',
        classification: 'CONFIRMED_STATUTORY_NON_COMPLIANCE',
        severity: missingCerts.length >= 2 ? 'HIGH' : 'MODERATE',
        isCriticalOverride: false,
        title: `Missing Statutory RERA Withdrawal Certificates (${p.reportingPeriod})`,
        description: `Section 4(2)(l)(D) requires Architect (Form-1), Engineer (Form-2), and CA (Form-3) certification for project account withdrawals. Missing in ${p.reportingPeriod}: ${missingCerts.join(', ')}.`,
        evidenceDocumentId: p.sourceDocumentId,
        sourceUrl: p.sourceUrl,
        confidence: 'HIGH',
        requiredVerification: 'Obtain certified copies of missing Form-1/2/3 certificates filed with GujRERA.',
      });
    }
  }

  // 6. Cross-Period Comparisons (Successive Reporting Periods)
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];

    // 6A. Unusual Total Estimated Cost Escalation
    const prevCost = toBigIntOrNull(prev.totalEstimatedCostPaise);
    const currCost = toBigIntOrNull(curr.totalEstimatedCostPaise);
    if (prevCost !== null && currCost !== null && prevCost > BigInt(0)) {
      const delta = currCost - prevCost;
      const ratio = Number(delta) / Number(prevCost);
      if (ratio > thresholds.maxCostEscalationRatio) {
        findings.push({
          engine: 'FINANCIAL_ANOMALY',
          classification: 'FINANCIAL_ANOMALY_REQUIRING_INVESTIGATION',
          severity: ratio > 0.4 ? 'HIGH' : 'ELEVATED',
          isCriticalOverride: false,
          title: `Material Project Cost Escalation (+${(ratio * 100).toFixed(1)}%) Between ${prev.reportingPeriod} and ${curr.reportingPeriod}`,
          description: `Disclosed total estimated project cost increased from ${formatInrFromPaise(prevCost)} (${prev.reportingPeriod}) to ${formatInrFromPaise(currCost)} (${curr.reportingPeriod}).`,
          calculation: {
            originalFigure: `${formatInrFromPaise(prevCost)} (${prev.reportingPeriod})`,
            comparisonFigure: `${formatInrFromPaise(currCost)} (${curr.reportingPeriod})`,
            formula: '(currTotalCost - prevTotalCost) / prevTotalCost × 100',
            difference: `+${formatInrFromPaise(delta)} (+${(ratio * 100).toFixed(1)}%)`,
            reportingPeriod: `${prev.reportingPeriod} -> ${curr.reportingPeriod}`,
          },
          evidenceDocumentId: curr.sourceDocumentId,
          sourceUrl: curr.sourceUrl,
          confidence: 'HIGH',
          requiredVerification:
            'Verify whether cost escalation stems from sanctioned FSI/scope revision, material inflation, or re-estimation in Form-2/Form-3.',
        });
      }
    }

    // 6B. Regression / Decrease in Cumulative Collections or Physical Progress
    const prevColl = toBigIntOrNull(prev.collectionsReportedPaise);
    const currColl = toBigIntOrNull(curr.collectionsReportedPaise);
    if (prevColl !== null && currColl !== null && currColl < prevColl) {
      findings.push({
        engine: 'FINANCIAL_ANOMALY',
        classification: 'DOCUMENTARY_INCONSISTENCY',
        severity: 'ELEVATED',
        isCriticalOverride: false,
        title: `Cumulative Collections Decreased Between ${prev.reportingPeriod} and ${curr.reportingPeriod}`,
        description: `Cumulative reported collections dropped from ${formatInrFromPaise(prevColl)} to ${formatInrFromPaise(currColl)}, indicating either booking cancellations/refunds or a reporting inconsistency.`,
        calculation: {
          originalFigure: `${formatInrFromPaise(prevColl)} (${prev.reportingPeriod})`,
          comparisonFigure: `${formatInrFromPaise(currColl)} (${curr.reportingPeriod})`,
          formula: 'currCollections - prevCollections',
          difference: `${formatInrFromPaise(currColl - prevColl)}`,
          reportingPeriod: `${prev.reportingPeriod} -> ${curr.reportingPeriod}`,
        },
        evidenceDocumentId: curr.sourceDocumentId,
        sourceUrl: curr.sourceUrl,
        confidence: 'HIGH',
        requiredVerification: 'Verify cancellation ledger and Form-5 reconciliation.',
      });
    }
  }

  return findings;
}

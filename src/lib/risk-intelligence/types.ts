export type RiskEngineType =
  | 'TITLE'
  | 'LITIGATION'
  | 'RERA_COMPLIANCE'
  | 'FINANCIAL_ANOMALY'
  | 'PROMOTER_INTEGRITY';

export type RiskFindingClassification =
  | 'CONFIRMED_STATUTORY_NON_COMPLIANCE'
  | 'DOCUMENTARY_INCONSISTENCY'
  | 'FINANCIAL_ANOMALY_REQUIRING_INVESTIGATION'
  | 'POTENTIAL_RISK_INDICATOR'
  | 'INSUFFICIENT_INFORMATION';

export type RiskSeverity = 'LOW' | 'MODERATE' | 'ELEVATED' | 'HIGH' | 'CRITICAL';

export type RiskConfidence = 'HIGH' | 'MEDIUM' | 'LOW';

export type RiskBand =
  | 'LOWER'
  | 'MODERATE'
  | 'ELEVATED'
  | 'HIGH'
  | 'CRITICAL'
  | 'INSUFFICIENT_DATA';

export interface RiskFindingCalculation {
  originalFigure: string;
  comparisonFigure: string;
  formula: string;
  difference: string;
  reportingPeriod?: string;
}

export interface GeneratedRiskFinding {
  engine: RiskEngineType;
  classification: RiskFindingClassification;
  severity: RiskSeverity;
  isCriticalOverride: boolean;
  title: string;
  description: string;
  calculation?: RiskFindingCalculation;
  evidenceDocumentId?: string | null;
  evidencePageNumber?: number | null;
  evidenceExcerpt?: string | null;
  sourceUrl?: string | null;
  retrievedAt?: string | null;
  confidence: RiskConfidence;
  requiredVerification: string;
}

export interface RiskWeights {
  title: number;
  litigation: number;
  reraCompliance: number;
  financialAnomaly: number;
  promoterIntegrity: number;
}

export const DEFAULT_RISK_WEIGHTS: RiskWeights = {
  title: 0.30,
  litigation: 0.20,
  reraCompliance: 0.15,
  financialAnomaly: 0.25,
  promoterIntegrity: 0.10,
};

export const RISK_LEGAL_DISCLAIMER =
  'PRELIMINARY RISK INTELLIGENCE DISCLAIMER: This PROVENTA Risk Intelligence assessment is generated from legally accessible public disclosures and user-supplied documents as of the stated retrieval date. It is NOT a certified title opinion, legal opinion, statutory audit, or forensic audit. Absence of an adverse online record does NOT establish clear or marketable title, nor does a documentary or financial discrepancy establish fraud, diversion of funds, misappropriation, or criminal conduct. All material findings must be independently verified by a qualified advocate, Chartered Accountant, and certified sub-registrar search.';

export const SEVERITY_POINTS: Record<RiskSeverity, number> = {
  LOW: 8,
  MODERATE: 18,
  ELEVATED: 32,
  HIGH: 52,
  CRITICAL: 85,
};

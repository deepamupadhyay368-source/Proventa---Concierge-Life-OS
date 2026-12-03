/**
 * PROVENTA — Source Monitoring, Change Detection & Configurable Alerts Engine
 * (Workstream B — Requirement 3E)
 *
 * Supports both PROJECT-level and PROPERTY-level risk monitoring snapshots,
 * deterministic change detection across RERA validity, complaints, financial
 * disclosures, litigation, and title encumbrances, and configurable alert rules.
 */

export type MonitoringScope = 'PROJECT' | 'PROPERTY';

export interface RiskMonitoringSnapshot {
  snapshotId: string;
  canonicalEntityKey: string;
  scope: MonitoringScope;
  capturedAtIso: string;
  reraStatus: 'ACTIVE' | 'EXPIRED' | 'LAPSED' | 'REVOKED' | 'UNKNOWN';
  reraValidUntilIso: string | null;
  reraComplaintCount: number;
  financialDisclosureMissingQuarters: number;
  activeLitigationCount: number;
  recordedEncumbranceCount: number;
  overallRiskBand: 'LOWER' | 'MODERATE' | 'ELEVATED' | 'HIGH' | 'CRITICAL' | 'INSUFFICIENT_DATA';
}

export interface MonitoringAlertConfig {
  alertOnReraStatusChange: boolean;
  alertOnNewComplaintsThreshold: number;
  alertOnMissingFinancialQuartersThreshold: number;
  alertOnNewLitigation: boolean;
  alertOnNewEncumbrance: boolean;
  minSeverityToNotify: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
}

export const DEFAULT_MONITORING_ALERT_CONFIG: MonitoringAlertConfig = {
  alertOnReraStatusChange: true,
  alertOnNewComplaintsThreshold: 1,
  alertOnMissingFinancialQuartersThreshold: 1,
  alertOnNewLitigation: true,
  alertOnNewEncumbrance: true,
  minSeverityToNotify: 'MODERATE',
};

export interface DetectedRiskAlert {
  alertCode:
    | 'RERA_STATUS_DEGRADED'
    | 'RERA_COMPLAINTS_INCREASED'
    | 'FINANCIAL_DISCLOSURE_GAP_WIDENED'
    | 'NEW_LITIGATION_RECORDED'
    | 'NEW_ENCUMBRANCE_RECORDED'
    | 'RISK_BAND_ESCALATED';
  severity: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  scope: MonitoringScope;
  canonicalEntityKey: string;
  title: string;
  previousValue: string;
  currentValue: string;
  detectedAtIso: string;
  requiresImmediateReview: boolean;
}

const SEV_RANK: Record<DetectedRiskAlert['severity'], number> = {
  LOW: 1,
  MODERATE: 2,
  HIGH: 3,
  CRITICAL: 4,
};

const BAND_RANK: Record<RiskMonitoringSnapshot['overallRiskBand'], number> = {
  INSUFFICIENT_DATA: 0,
  LOWER: 1,
  MODERATE: 2,
  ELEVATED: 3,
  HIGH: 4,
  CRITICAL: 5,
};

export function detectMonitoringChanges(params: {
  previous: RiskMonitoringSnapshot;
  current: RiskMonitoringSnapshot;
  config?: Partial<MonitoringAlertConfig>;
}): {
  hasChanges: boolean;
  alerts: DetectedRiskAlert[];
  auditSummary: string;
} {
  const cfg: MonitoringAlertConfig = {
    ...DEFAULT_MONITORING_ALERT_CONFIG,
    ...(params.config || {}),
  };
  const { previous, current } = params;
  const rawAlerts: DetectedRiskAlert[] = [];
  const nowIso = current.capturedAtIso || new Date().toISOString();

  if (cfg.alertOnReraStatusChange && previous.reraStatus !== current.reraStatus) {
    const degraded =
      current.reraStatus === 'REVOKED' ||
      current.reraStatus === 'LAPSED' ||
      current.reraStatus === 'EXPIRED';
    rawAlerts.push({
      alertCode: 'RERA_STATUS_DEGRADED',
      severity: current.reraStatus === 'REVOKED' ? 'CRITICAL' : degraded ? 'HIGH' : 'MODERATE',
      scope: current.scope,
      canonicalEntityKey: current.canonicalEntityKey,
      title: `RERA Registration Status Changed (${previous.reraStatus} -> ${current.reraStatus})`,
      previousValue: previous.reraStatus,
      currentValue: current.reraStatus,
      detectedAtIso: nowIso,
      requiresImmediateReview: degraded,
    });
  }

  const complaintDelta = current.reraComplaintCount - previous.reraComplaintCount;
  if (complaintDelta >= cfg.alertOnNewComplaintsThreshold) {
    rawAlerts.push({
      alertCode: 'RERA_COMPLAINTS_INCREASED',
      severity: complaintDelta >= 5 ? 'HIGH' : 'MODERATE',
      scope: current.scope,
      canonicalEntityKey: current.canonicalEntityKey,
      title: `New RERA Complaints Detected (+${complaintDelta})`,
      previousValue: String(previous.reraComplaintCount),
      currentValue: String(current.reraComplaintCount),
      detectedAtIso: nowIso,
      requiresImmediateReview: complaintDelta >= 5,
    });
  }

  const finDelta =
    current.financialDisclosureMissingQuarters - previous.financialDisclosureMissingQuarters;
  if (finDelta >= cfg.alertOnMissingFinancialQuartersThreshold) {
    rawAlerts.push({
      alertCode: 'FINANCIAL_DISCLOSURE_GAP_WIDENED',
      severity: current.financialDisclosureMissingQuarters >= 3 ? 'HIGH' : 'MODERATE',
      scope: current.scope,
      canonicalEntityKey: current.canonicalEntityKey,
      title: `Missing Quarterly Financial Disclosures Increased (${previous.financialDisclosureMissingQuarters} -> ${current.financialDisclosureMissingQuarters})`,
      previousValue: String(previous.financialDisclosureMissingQuarters),
      currentValue: String(current.financialDisclosureMissingQuarters),
      detectedAtIso: nowIso,
      requiresImmediateReview: current.financialDisclosureMissingQuarters >= 3,
    });
  }

  if (cfg.alertOnNewLitigation && current.activeLitigationCount > previous.activeLitigationCount) {
    const diff = current.activeLitigationCount - previous.activeLitigationCount;
    rawAlerts.push({
      alertCode: 'NEW_LITIGATION_RECORDED',
      severity: 'HIGH',
      scope: current.scope,
      canonicalEntityKey: current.canonicalEntityKey,
      title: `New Court / Tribunal Proceeding Detected (+${diff})`,
      previousValue: String(previous.activeLitigationCount),
      currentValue: String(current.activeLitigationCount),
      detectedAtIso: nowIso,
      requiresImmediateReview: true,
    });
  }

  if (
    cfg.alertOnNewEncumbrance &&
    current.recordedEncumbranceCount > previous.recordedEncumbranceCount
  ) {
    const diff = current.recordedEncumbranceCount - previous.recordedEncumbranceCount;
    rawAlerts.push({
      alertCode: 'NEW_ENCUMBRANCE_RECORDED',
      severity: 'CRITICAL',
      scope: current.scope,
      canonicalEntityKey: current.canonicalEntityKey,
      title: `New Title Encumbrance / Charge Recorded (+${diff})`,
      previousValue: String(previous.recordedEncumbranceCount),
      currentValue: String(current.recordedEncumbranceCount),
      detectedAtIso: nowIso,
      requiresImmediateReview: true,
    });
  }

  if (BAND_RANK[current.overallRiskBand] > BAND_RANK[previous.overallRiskBand]) {
    rawAlerts.push({
      alertCode: 'RISK_BAND_ESCALATED',
      severity: current.overallRiskBand === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
      scope: current.scope,
      canonicalEntityKey: current.canonicalEntityKey,
      title: `Overall Risk Band Escalated (${previous.overallRiskBand} -> ${current.overallRiskBand})`,
      previousValue: previous.overallRiskBand,
      currentValue: current.overallRiskBand,
      detectedAtIso: nowIso,
      requiresImmediateReview: true,
    });
  }

  const minRank = SEV_RANK[cfg.minSeverityToNotify];
  const filtered = rawAlerts.filter((a) => SEV_RANK[a.severity] >= minRank);

  return {
    hasChanges: filtered.length > 0,
    alerts: filtered,
    auditSummary:
      filtered.length > 0
        ? `Detected ${filtered.length} material risk change alert(s) for ${current.canonicalEntityKey} (${current.scope}).`
        : `No material risk changes exceeding threshold (${cfg.minSeverityToNotify}) for ${current.canonicalEntityKey}.`,
  };
}

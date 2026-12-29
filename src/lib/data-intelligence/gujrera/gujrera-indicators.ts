/**
 * PROVENTA — Stage E.1: Transparent GujRERA Intelligence Indicators
 *
 * Non-defamation & evidence-separation guarantees:
 *  - NEVER classifies a developer as financially distressed or fraudulent based on a
 *    complaint, delay, or isolated regulatory order.
 *  - NEVER converts GujRERA disclosures into registered sale deed prices.
 *  - Every indicator attaches evidence counts and explicit limitations.
 */

export interface GujReraProjectIndicatorInput {
  reraNumber: string | null;
  possessionStatus: string | null;
  registrationValidityDate: Date | null;
  actualCompletionDate: Date | null;
  disclosures: Array<{
    disclosureType: string;
    filingDate: Date | null;
    disclosedProgressPct: number | null;
    proposedCompletionDate: Date | null;
    revisedCompletionDate: Date | null;
    isLatest: boolean;
    verificationStatus: string;
  }>;
  regulatoryEvents: Array<{
    eventType: string;
    eventDate: Date;
    orderNumber: string | null;
    appealStatus: string | null;
  }>;
  historicalSnapshotsCount: number;
  promoterAssociatedProjectsCount: number;
}

export interface GujReraIndicator {
  key: string;
  label: string;
  status: 'DISCLOSED' | 'FLAG_FOR_REVIEW' | 'MISSING_DISCLOSURE' | 'NO_RECORDED_EVENTS';
  value: string;
  evidenceCount: number;
  limitation: string;
}

export interface GujReraIntelligenceSummary {
  authority: 'GUJRERA';
  indicators: GujReraIndicator[];
  neverInfersFraudOrDistress: true;
  neverReplacesRegisteredSaleDeeds: true;
  disclaimer: string;
}

export function buildGujReraProjectIndicators(
  input: GujReraProjectIndicatorInput,
  now: Date = new Date()
): GujReraIntelligenceSummary {
  const latestDisclosures = input.disclosures.filter((d) => d.isLatest);
  const qprLatest = latestDisclosures
    .filter((d) => d.disclosureType === 'QPR' && typeof d.disclosedProgressPct === 'number')
    .sort((a, b) => (b.filingDate?.getTime() ?? 0) - (a.filingDate?.getTime() ?? 0))[0];

  const completionDateChanges = input.disclosures.filter(
    (d) =>
      d.revisedCompletionDate !== null &&
      d.proposedCompletionDate !== null &&
      d.revisedCompletionDate.getTime() !== d.proposedCompletionDate.getTime()
  );

  const complaintEvents = input.regulatoryEvents.filter((e) =>
    /COMPLAINT/i.test(e.eventType)
  );
  const severeRegEvents = input.regulatoryEvents.filter((e) =>
    /(PENALTY|SUSPENSION|REVOCATION)/i.test(e.eventType)
  );

  const latestFilingDate = latestDisclosures
    .map((d) => d.filingDate?.getTime() ?? 0)
    .filter((t) => t > 0)
    .sort((a, b) => b - a)[0];

  const daysSinceFiling = latestFilingDate
    ? Math.floor((now.getTime() - latestFilingDate) / (24 * 3600 * 1000))
    : null;

  const isStale = daysSinceFiling === null || daysSinceFiling > 180;

  const indicators: GujReraIndicator[] = [
    {
      key: 'REGISTRATION_STATUS',
      label: 'GujRERA Registration Status',
      status: input.reraNumber ? 'DISCLOSED' : 'MISSING_DISCLOSURE',
      value: input.reraNumber
        ? `${input.reraNumber} (${input.possessionStatus ?? 'STATUS_UNSPECIFIED'})`
        : 'Not recorded on file',
      evidenceCount: input.reraNumber ? 1 : 0,
      limitation: 'Registration status reflects disclosed records only; does not prove clear marketable title.',
    },
    {
      key: 'DISCLOSED_PROGRESS',
      label: 'Latest Disclosed Construction Progress',
      status: qprLatest ? 'DISCLOSED' : 'MISSING_DISCLOSURE',
      value: qprLatest
        ? `${qprLatest.disclosedProgressPct}% (${qprLatest.verificationStatus})`
        : 'No QPR progress disclosure recorded',
      evidenceCount: qprLatest ? 1 : 0,
      limitation: 'Self-reported/certified filing disclosure; does not substitute for independent site inspection.',
    },
    {
      key: 'COMPLETION_DATE_CHANGES',
      label: 'Completion-Date Amendments',
      status: completionDateChanges.length > 0 ? 'FLAG_FOR_REVIEW' : 'NO_RECORDED_EVENTS',
      value:
        completionDateChanges.length > 0
          ? `${completionDateChanges.length} revised completion disclosure(s) recorded`
          : input.actualCompletionDate
            ? `Actual completion recorded (${input.actualCompletionDate.toISOString().slice(0, 10)})`
            : 'No completion-date revisions recorded',
      evidenceCount: completionDateChanges.length,
      limitation: 'Extensions may reflect statutory/regulatory approvals or unforeseen factors and do not imply promoter default.',
    },
    {
      key: 'REGULATORY_ORDERS',
      label: 'Recorded Regulatory Orders & Penalties',
      status: severeRegEvents.length > 0 ? 'FLAG_FOR_REVIEW' : 'NO_RECORDED_EVENTS',
      value: `${input.regulatoryEvents.length} total order(s)/event(s); ${severeRegEvents.length} penalty/suspension/revocation notice(s)`,
      evidenceCount: input.regulatoryEvents.length,
      limitation: 'Orders may be subject to appeal or compliance; never implies fraud or financial distress automatically.',
    },
    {
      key: 'DISCLOSED_COMPLAINTS',
      label: 'Disclosed Complaints & Proceedings',
      status: complaintEvents.length > 0 ? 'FLAG_FOR_REVIEW' : 'NO_RECORDED_EVENTS',
      value: `${complaintEvents.length} complaint-related record(s)`,
      evidenceCount: complaintEvents.length,
      limitation: 'Presence of a complaint record does not establish liability without inspecting the final adjudicating order.',
    },
    {
      key: 'PROMOTER_PORTFOLIO',
      label: 'Promoter Associated Projects (GujRERA)',
      status: input.promoterAssociatedProjectsCount > 0 ? 'DISCLOSED' : 'MISSING_DISCLOSURE',
      value: `${input.promoterAssociatedProjectsCount} project(s) linked on file`,
      evidenceCount: input.promoterAssociatedProjectsCount,
      limitation: 'Counts only projects recorded inside PROVENTA; not an exhaustive statewide tally.',
    },
    {
      key: 'DISCLOSURE_FRESHNESS',
      label: 'Disclosure Completeness & Freshness',
      status: isStale ? 'MISSING_DISCLOSURE' : 'DISCLOSED',
      value:
        daysSinceFiling === null
          ? 'No dated filing recorded'
          : `${daysSinceFiling} day(s) since latest recorded filing (${input.historicalSnapshotsCount} snapshot(s))`,
      evidenceCount: latestDisclosures.length,
      limitation: 'Stale or missing disclosures indicate uncollected data rather than a negative finding against the project.',
    },
  ];

  return {
    authority: 'GUJRERA',
    indicators,
    neverInfersFraudOrDistress: true,
    neverReplacesRegisteredSaleDeeds: true,
    disclaimer:
      'GujRERA disclosures provide statutory regulatory context only. They never establish live escrow balances, infer promoter fraud/distress, certify clear title, or substitute for verified registered sale deeds.',
  };
}

/**
 * PROVENTA — Construction Quality & Material Intelligence Engine (Workstream A — Requirement 2E)
 *
 * Covers all 5 building systems:
 *  1. Concrete, cement, aggregates & reinforcement
 *  2. Foundation & structural specifications
 *  3. Waterproofing, masonry & façade
 *  4. Flooring, finishes & fittings
 *  5. Electrical, plumbing, fire systems, lifts & HVAC
 *
 * Enforces 6 explicit evidence classifications:
 *  - INDEPENDENTLY_TESTED
 *  - TRANSACTION_VERIFIED
 *  - DOCUMENT_SUPPORTED
 *  - DEVELOPER_DECLARED
 *  - VISUALLY_OBSERVED
 *  - UNKNOWN
 *
 * IRONCLAD INVARIANTS:
 *  - Distinguishes specified materials from materials actually installed.
 *  - A BOQ, purchase invoice, brochure, or photograph ALONE is NEVER treated as proof
 *    of installed structural quality (`proofOfInstalledStructuralQuality: false`).
 *  - Integrates verified construction evidence into lifecycle cost and valuation
 *    assessments WITHOUT arbitrary percentage discounts (`arbitraryDiscountApplied: false`).
 */

export type ConstructionSystemCategory =
  | 'CONCRETE_CEMENT_REINFORCEMENT'
  | 'FOUNDATION_STRUCTURAL'
  | 'WATERPROOFING_MASONRY_FACADE'
  | 'FLOORING_FINISHES_FITTINGS'
  | 'MEP_FIRE_LIFTS_HVAC';

export type ConstructionEvidenceClass =
  | 'INDEPENDENTLY_TESTED'
  | 'TRANSACTION_VERIFIED'
  | 'DOCUMENT_SUPPORTED'
  | 'DEVELOPER_DECLARED'
  | 'VISUALLY_OBSERVED'
  | 'UNKNOWN';

export type SourceArtifactKind =
  | 'NABL_LAB_TEST_REPORT'
  | 'NDT_STRUCTURAL_AUDIT'
  | 'REGISTERED_SPEC_ANNEXURE'
  | 'BOQ_OR_TENDER_SPEC'
  | 'PURCHASE_INVOICE'
  | 'SITE_PHOTOGRAPH'
  | 'DEVELOPER_BROCHURE'
  | 'VISUAL_WALKTHROUGH'
  | 'NONE';

export interface ConstructionItemInput {
  id: string;
  system: ConstructionSystemCategory;
  componentName: string;
  isStructuralCritical: boolean;
  specifiedMaterialOrGrade: string | null;
  claimedInstalledMaterial: string | null;
  evidenceClass: ConstructionEvidenceClass;
  sourceArtifactKind: SourceArtifactKind;
  evidenceReference: string | null;
  inspectionDateIso: string | null;
  /** Populate ONLY when an independent structural/MEP engineer documents a quantified remediation or lifecycle capex figure */
  documentedRemediationCostRupees?: number | null;
  documentedAnnualMaintenanceDeltaRupees?: number | null;
  remediationBasisNote?: string | null;
}

export interface EvaluatedConstructionItem {
  id: string;
  system: ConstructionSystemCategory;
  componentName: string;
  isStructuralCritical: boolean;
  specifiedMaterialOrGrade: string | null;
  claimedInstalledMaterial: string | null;
  evidenceClass: ConstructionEvidenceClass;
  sourceArtifactKind: SourceArtifactKind;
  evidenceReference: string | null;
  /** True ONLY when independently tested (NABL/NDT) for structural items, or independently tested / transaction-verified for non-structural */
  proofOfInstalledQuality: boolean;
  /** Explicit warning when BOQ/invoice/photograph alone was supplied for a structural component */
  specifiedVsInstalledWarning: string | null;
  documentedRemediationCostRupees: number | null;
  documentedAnnualMaintenanceDeltaRupees: number | null;
  remediationBasisNote: string | null;
}

export interface SystemCoverageSummary {
  system: ConstructionSystemCategory;
  itemCount: number;
  independentlyTestedCount: number;
  verifiedInstalledCount: number;
  unverifiedOrDeclaredCount: number;
  unknownCount: number;
  systemStatus: 'VERIFIED_EVIDENCE' | 'PARTIAL_EVIDENCE' | 'DECLARED_ONLY' | 'UNKNOWN';
}

export interface ConstructionQualityAssessment {
  assessedAtIso: string;
  items: EvaluatedConstructionItem[];
  systemSummaries: SystemCoverageSummary[];
  evidenceClassCounts: Record<ConstructionEvidenceClass, number>;
  overallEvidenceCoveragePct: number;
  installedStructuralProofEstablished: boolean;
  unverifiedStructuralClaims: string[];
  lifecycleCostImpact: {
    documentedImmediateRemediationRupees: number | null;
    documentedTenYearLifecycleDeltaRupees: number | null;
    valuationIntegrationNote: string;
    arbitraryDiscountApplied: false; // Invariant guarantee
  };
  requiredIndependentTests: string[];
  limitations: string[];
}

const ALL_SYSTEMS: ConstructionSystemCategory[] = [
  'CONCRETE_CEMENT_REINFORCEMENT',
  'FOUNDATION_STRUCTURAL',
  'WATERPROOFING_MASONRY_FACADE',
  'FLOORING_FINISHES_FITTINGS',
  'MEP_FIRE_LIFTS_HVAC',
];

const ARTIFACTS_INCAPABLE_OF_PROVING_INSTALLED_STRUCTURE: Set<SourceArtifactKind> = new Set([
  'BOQ_OR_TENDER_SPEC',
  'PURCHASE_INVOICE',
  'SITE_PHOTOGRAPH',
  'DEVELOPER_BROCHURE',
  'VISUAL_WALKTHROUGH',
  'NONE',
]);

export function evaluateConstructionQuality(items: ConstructionItemInput[]): ConstructionQualityAssessment {
  const counts: Record<ConstructionEvidenceClass, number> = {
    INDEPENDENTLY_TESTED: 0,
    TRANSACTION_VERIFIED: 0,
    DOCUMENT_SUPPORTED: 0,
    DEVELOPER_DECLARED: 0,
    VISUALLY_OBSERVED: 0,
    UNKNOWN: 0,
  };

  const evaluated: EvaluatedConstructionItem[] = [];
  const unverifiedStructuralClaims: string[] = [];
  const requiredTests = new Set<string>();

  let totalRemediation = 0;
  let hasRemediation = false;
  let totalAnnualDelta = 0;
  let hasAnnualDelta = false;

  for (const item of items) {
    counts[item.evidenceClass] = (counts[item.evidenceClass] || 0) + 1;

    // Ironclad Rule: A BOQ, invoice, brochure, or photograph alone NEVER proves installed structural quality
    const isIndependentLabOrNdt =
      item.evidenceClass === 'INDEPENDENTLY_TESTED' &&
      (item.sourceArtifactKind === 'NABL_LAB_TEST_REPORT' ||
        item.sourceArtifactKind === 'NDT_STRUCTURAL_AUDIT') &&
      Boolean(item.evidenceReference && item.evidenceReference.trim().length > 0);

    let proofOfInstalledQuality = false;
    let specifiedVsInstalledWarning: string | null = null;

    if (item.isStructuralCritical) {
      proofOfInstalledQuality = isIndependentLabOrNdt;
      if (!proofOfInstalledQuality) {
        if (ARTIFACTS_INCAPABLE_OF_PROVING_INSTALLED_STRUCTURE.has(item.sourceArtifactKind)) {
          specifiedVsInstalledWarning =
            `Specified/claimed (${item.sourceArtifactKind}) does NOT prove installed structural quality for ${item.componentName}; independent NABL lab or NDT structural testing is required.`;
        } else {
          specifiedVsInstalledWarning =
            `Installed structural quality for ${item.componentName} is not independently verified (${item.evidenceClass}).`;
        }
        unverifiedStructuralClaims.push(`${item.system}: ${item.componentName} (${item.evidenceClass})`);
        requiredTests.add(
          `Independent NABL/NDT test verification for ${item.componentName} (${item.system}).`
        );
      }
    } else {
      // Non-structural finish/MEP item: independently tested or transaction-verified with reference
      proofOfInstalledQuality =
        (item.evidenceClass === 'INDEPENDENTLY_TESTED' ||
          item.evidenceClass === 'TRANSACTION_VERIFIED') &&
        Boolean(item.evidenceReference && item.evidenceReference.trim().length > 0);
      if (!proofOfInstalledQuality && item.specifiedMaterialOrGrade) {
        specifiedVsInstalledWarning = `Specification declared (${item.evidenceClass}) without independent installation verification for ${item.componentName}.`;
      }
    }

    // Only accept documented remediation/lifecycle cost figures with explicit basis note
    let docRemediation: number | null = null;
    if (
      item.documentedRemediationCostRupees &&
      item.documentedRemediationCostRupees > 0 &&
      item.remediationBasisNote &&
      item.evidenceReference
    ) {
      docRemediation = Math.round(item.documentedRemediationCostRupees);
      totalRemediation += docRemediation;
      hasRemediation = true;
    }

    let docAnnualDelta: number | null = null;
    if (
      item.documentedAnnualMaintenanceDeltaRupees &&
      item.documentedAnnualMaintenanceDeltaRupees > 0 &&
      item.remediationBasisNote
    ) {
      docAnnualDelta = Math.round(item.documentedAnnualMaintenanceDeltaRupees);
      totalAnnualDelta += docAnnualDelta;
      hasAnnualDelta = true;
    }

    evaluated.push({
      id: item.id,
      system: item.system,
      componentName: item.componentName,
      isStructuralCritical: item.isStructuralCritical,
      specifiedMaterialOrGrade: item.specifiedMaterialOrGrade,
      claimedInstalledMaterial: item.claimedInstalledMaterial,
      evidenceClass: item.evidenceClass,
      sourceArtifactKind: item.sourceArtifactKind,
      evidenceReference: item.evidenceReference,
      proofOfInstalledQuality,
      specifiedVsInstalledWarning,
      documentedRemediationCostRupees: docRemediation,
      documentedAnnualMaintenanceDeltaRupees: docAnnualDelta,
      remediationBasisNote: item.remediationBasisNote ?? null,
    });
  }

  const systemSummaries: SystemCoverageSummary[] = ALL_SYSTEMS.map((sys) => {
    const sysItems = evaluated.filter((e) => e.system === sys);
    const indepCount = sysItems.filter((e) => e.evidenceClass === 'INDEPENDENTLY_TESTED').length;
    const verifiedCount = sysItems.filter((e) => e.proofOfInstalledQuality).length;
    const unknownCount = sysItems.filter((e) => e.evidenceClass === 'UNKNOWN').length;
    const unverifiedCount = sysItems.length - verifiedCount - unknownCount;

    let systemStatus: SystemCoverageSummary['systemStatus'] = 'UNKNOWN';
    if (sysItems.length === 0 || unknownCount === sysItems.length) {
      systemStatus = 'UNKNOWN';
    } else if (verifiedCount === sysItems.length) {
      systemStatus = 'VERIFIED_EVIDENCE';
    } else if (verifiedCount > 0) {
      systemStatus = 'PARTIAL_EVIDENCE';
    } else {
      systemStatus = 'DECLARED_ONLY';
    }

    return {
      system: sys,
      itemCount: sysItems.length,
      independentlyTestedCount: indepCount,
      verifiedInstalledCount: verifiedCount,
      unverifiedOrDeclaredCount: Math.max(0, unverifiedCount),
      unknownCount,
      systemStatus,
    };
  });

  const structuralItems = evaluated.filter((e) => e.isStructuralCritical);
  const installedStructuralProofEstablished =
    structuralItems.length > 0 && structuralItems.every((e) => e.proofOfInstalledQuality);

  const nonUnknownCount = evaluated.filter((e) => e.evidenceClass !== 'UNKNOWN').length;
  const overallEvidenceCoveragePct =
    evaluated.length > 0 ? Math.round((nonUnknownCount / evaluated.length) * 100) : 0;

  const missingSystems = systemSummaries.filter((s) => s.itemCount === 0).map((s) => s.system);
  const limitations: string[] = [
    'Specified materials (BOQ, tender specs, brochures, purchase invoices, or photographs) are strictly separated from independently verified installed construction quality.',
    'No arbitrary percentage discount is deducted from market value for missing construction records; only documented engineer-estimated remediation or lifecycle costs are quantified.',
  ];
  if (missingSystems.length > 0) {
    limitations.push(`No inspection records supplied for building system(s): ${missingSystems.join(', ')}.`);
  }

  return {
    assessedAtIso: new Date().toISOString(),
    items: evaluated,
    systemSummaries,
    evidenceClassCounts: counts,
    overallEvidenceCoveragePct,
    installedStructuralProofEstablished,
    unverifiedStructuralClaims,
    lifecycleCostImpact: {
      documentedImmediateRemediationRupees: hasRemediation ? totalRemediation : null,
      documentedTenYearLifecycleDeltaRupees: hasAnnualDelta ? totalAnnualDelta * 10 : null,
      valuationIntegrationNote: hasRemediation
        ? `Documented remediation capex of INR ${totalRemediation.toLocaleString('en-IN')} may be disclosed as an evidence-backed adjustment in Risk-Adjusted Assessment without applying arbitrary percentage haircuts.`
        : 'No documented remediation cost supplied; construction findings are reported qualitatively in valuation & risk dossiers.',
      arbitraryDiscountApplied: false,
    },
    requiredIndependentTests: Array.from(requiredTests),
    limitations,
  };
}

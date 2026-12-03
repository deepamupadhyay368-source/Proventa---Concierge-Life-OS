/**
 * PROVENTA — Stage 4D: Bounded Autonomous Research Agent
 *
 * Identifies knowledge gaps, stale records, and conflicting observations;
 * proposes candidate public connectors (strictly PROPOSED_AWAITING_POLICY_REVIEW);
 * and generates traceable, evidence-cited research summaries.
 *
 * HARD PERMISSION BOUNDARIES (Compile-Time & Runtime Enforced):
 *  - canSelfGrantSourcePermission: false
 *  - canSelfApproveUncertainEvidence: false
 *  - canTriggerGovernmentCorrespondence: false
 *  - canPromoteAvmModel: false
 */

import { discoverSourcesByCategory } from './source-discovery-engine';
import { CONSTRUCTION_MATERIAL_CATALOG } from './construction-material-catalog';

export interface KnowledgeBaseSnapshotInput {
  verifiedTransactionCount: number;
  distinctLocalitiesCount: number;
  temporalSpanDays: number;
  constructionDomainsWithEvidence: string[];
  staleRecordCount: number;
  conflictingObservationCount: number;
  lastRefreshIso: string | null;
}

export interface ResearchAgentProposal {
  proposalId: string;
  category: string;
  title: string;
  rationale: string;
  status: 'PROPOSED_AWAITING_POLICY_REVIEW';
  requiresHumanPolicyApproval: true;
}

export interface AutonomousResearchAgentReport {
  agentVersion: string;
  generatedAtIso: string;
  permissionBoundaries: {
    canSelfGrantSourcePermission: false;
    canSelfApproveUncertainEvidence: false;
    canTriggerGovernmentCorrespondence: false;
    canPromoteAvmModel: false;
  };
  identifiedKnowledgeGaps: string[];
  outdatedDataFlags: string[];
  conflictFlags: string[];
  connectorProposals: ResearchAgentProposal[];
  recommendedActions: string[];
  traceableSummary: string;
}

export function runAutonomousResearchAgent(
  snapshot: KnowledgeBaseSnapshotInput
): AutonomousResearchAgentReport {
  const nowIso = new Date().toISOString();
  const discovery = discoverSourcesByCategory();
  const gaps: string[] = [];
  const outdated: string[] = [];
  const conflicts: string[] = [];
  const proposals: ResearchAgentProposal[] = [];
  const recommendations: string[] = [];

  // 1. Registered-transaction & AVM readiness gap detection
  if (snapshot.verifiedTransactionCount < 50) {
    gaps.push(
      `Verified registered transactions (${snapshot.verifiedTransactionCount}) are below AVM minimum readiness threshold (50). AVM must remain SHADOW_OR_ABSTAIN_ONLY.`
    );
    recommendations.push(
      'Prioritise lawful public statistical indices (RBI HPI / NHB RESIDEX) and human-verified registered transaction ingestion while keeping asking listings strictly separated.'
    );
  }
  if (snapshot.distinctLocalitiesCount < 3) {
    gaps.push(
      `Locality diversity (${snapshot.distinctLocalitiesCount}) is below Leave-Locality-Out geographic holdout minimum (3 localities).`
    );
  }
  if (snapshot.temporalSpanDays < 90) {
    gaps.push(
      `Temporal coverage (${snapshot.temporalSpanDays} days) is below walk-forward holdout minimum (90 days).`
    );
  }

  // 2. Construction material domain coverage gap detection
  const coveredSet = new Set(snapshot.constructionDomainsWithEvidence);
  const missingDomains = CONSTRUCTION_MATERIAL_CATALOG.filter((c) => !coveredSet.has(c.domain));
  if (missingDomains.length > 0) {
    gaps.push(
      `${missingDomains.length}/${CONSTRUCTION_MATERIAL_CATALOG.length} construction domains lack published SoR/benchmark observations (${missingDomains.slice(0, 4).map((d) => d.domain).join(', ')}${missingDomains.length > 4 ? '...' : ''}).`
    );
    proposals.push({
      proposalId: 'prop-cpwd-rnb-sor-parser',
      category: 'CONSTRUCTION_COST_SCHEDULES',
      title: 'CPWD PAR & Gujarat R&B Schedule of Rates PDF Extractor',
      rationale: 'Permitted public downloadable PDFs can populate baseline cost schedules across structural, masonry, plumbing, electrical & waterproofing domains.',
      status: 'PROPOSED_AWAITING_POLICY_REVIEW',
      requiresHumanPolicyApproval: true,
    });
  }

  // 3. Macro trend & public regulatory proposals (zero government correspondence, zero CAPTCHA bypass)
  proposals.push({
    proposalId: 'prop-rbi-nhb-residex-connector',
    category: 'RESEARCH_AND_STATISTICAL_DATASETS',
    title: 'RBI HPI & NHB RESIDEX Ahmedabad Quarterly Index Monitor',
    rationale: 'Public statistical datasets provide lawful macro price-trend validation for Ahmedabad residential corridors.',
    status: 'PROPOSED_AWAITING_POLICY_REVIEW',
    requiresHumanPolicyApproval: true,
  });
  proposals.push({
    proposalId: 'prop-gmrc-infra-stage-tracker',
    category: 'PUBLIC_INFRASTRUCTURE',
    title: 'GMRC / GIFT City Infrastructure Milestone Stage Tracker',
    rationale: 'Tracks official public bulletins while enforcing ANNOUNCED vs UNDER_CONSTRUCTION vs OPERATIONAL separation.',
    status: 'PROPOSED_AWAITING_POLICY_REVIEW',
    requiresHumanPolicyApproval: true,
  });

  // 4. Stale & conflicting observation detection
  if (snapshot.staleRecordCount > 0) {
    outdated.push(
      `${snapshot.staleRecordCount} observation(s) exceed freshness threshold and are flagged for scheduled refresh.`
    );
  }
  if (!snapshot.lastRefreshIso) {
    outdated.push('No automated public refresh cycle has been recorded yet.');
  }
  if (snapshot.conflictingObservationCount > 0) {
    conflicts.push(
      `${snapshot.conflictingObservationCount} conflicting observation(s) preserved in append-only version history awaiting human reviewer resolution.`
    );
    recommendations.push(
      'Route all conflicting records through ADMIN/ANALYST review queue; agent cannot self-approve uncertain evidence.'
    );
  }

  const summary = `Audited ${discovery.totalDiscovered} discovered public sources (${discovery.permittedForCollection.length} permitted, ${discovery.reviewRequired.length} REVIEW_REQUIRED, ${discovery.blockedByAccessControl.length} blocked by CAPTCHA/auth). Identified ${gaps.length} knowledge gap(s), ${outdated.length} freshness alert(s), and ${conflicts.length} conflict flag(s). Proposed ${proposals.length} lawful connector blueprint(s) awaiting human policy approval.`;

  return {
    agentVersion: 'PROVENTA-RESEARCH-AGENT-4D.1',
    generatedAtIso: nowIso,
    permissionBoundaries: {
      canSelfGrantSourcePermission: false,
      canSelfApproveUncertainEvidence: false,
      canTriggerGovernmentCorrespondence: false,
      canPromoteAvmModel: false,
    },
    identifiedKnowledgeGaps: gaps,
    outdatedDataFlags: outdated,
    conflictFlags: conflicts,
    connectorProposals: proposals,
    recommendedActions: recommendations,
    traceableSummary: summary,
  };
}

/**
 * Runtime guard proving the Research Agent cannot escalate its own permissions
 * or self-approve uncertain evidence.
 */
export function assertAgentActionPermitted(action:
  | 'ANALYSE_GAPS'
  | 'PROPOSE_CONNECTOR'
  | 'GRANT_SOURCE_PERMISSION'
  | 'SELF_APPROVE_EVIDENCE'
  | 'PROMOTE_AVM_MODEL'
): { permitted: boolean; reason: string } {
  if (action === 'ANALYSE_GAPS' || action === 'PROPOSE_CONNECTOR') {
    return { permitted: true, reason: `Read/proposal action ${action} permitted within bounded agent scope.` };
  }
  return {
    permitted: false,
    reason: `AGENT_BOUNDARY_VIOLATION: Action ${action} is permanently prohibited for autonomous agents; explicit ADMIN/ANALYST human authorisation is required.`,
  };
}

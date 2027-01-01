# PROVENTA — STAGE E.1: GUJRERA DATABASE ARCHITECTURE

**Date:** 2026-12-29 · **Branch:** `feat/proventa-master-p1-foundation`  
**Migration:** `prisma/migrations/20261229_stage_e1_gujrera_intelligence_foundation/migration.sql` (strictly additive & idempotent; applied to `proventa-staging` ONLY)

## 1. Reuse of Existing Canonical Models (Zero Duplicate Entities)
| Existing Model | Additive Stage E.1 Extensions | Purpose |
|---|---|---|
| `Developer` | `normalizedNameKey`, `promoterType`, `publicContactInfo`, `stateCode` (`"GJ"`), `duplicateOfDeveloperId`, `historicalSnapshots[]` | Promoter identity resolution & statewide scope |
| `Project` | `normalizedReraKey`, `registeredName`, `projectPhase`, `parentProjectId`, `stateCode` (`"GJ"`), `taluka`, `surveyOrPlotRef`, `actualCompletionDate`, `geoResolutionStatus`, `rightsClassification`, `gujreraDisclosures[]` | Normalized GujRERA identity, phase, geography & rights governance |
| `SourceDocument` | `rightsClassification`, `publicationDate`, `supersedesDocumentId`, `extractionStatus`, `versionNumber`, `gujreraDisclosures[]`, `regulatoryEvents[]` | Document provenance, SHA-256 checksum & supersession |
| `ProjectRegulatoryEvent` | `sourceDocumentId` (FK), `rightsClassification`, `penaltyAmountPaise`, `appealStatus`, `supersedesEventId`, `verificationStatus` | Orders, penalties, suspensions, revocations & appeals |

Existing `ProjectConstructionProgress`, `ProjectHistoricalSnapshot`, `ProjectCandidate`, `DataSource`, and `EvidenceAuditLog` are reused directly.

## 2. New Normalized Enums & Tables
- **Enums:** `DataRightsClassification` (`PUBLIC_REFERENCE_ONLY`, `AUTHORISED_IMPORT`, `AUTHORISED_FOR_ANALYTICS`, `AUTHORISED_FOR_ML`, `RESTRICTED`, `UNKNOWN`), `GujReraImportBatchStatus` (`PREVIEWED`, `PENDING_APPROVAL`, `PROCESSING`, `COMPLETED`, `PARTIAL_FAILURE`, `FAILED`, `ROLLED_BACK`).
- **`gujrera_source_registry`:** Source authority, acquisition method, licensing restrictions, unverified rate policy (`UNVERIFIED_PENDING_PORTAL_TERMS_REVIEW`), rights/ML status, CAPTCHA flag, terms review date.
- **`gujrera_import_batches`:** `batchCode`, `idempotencyKey` (`@unique`), `payloadSha256`, `stateCode`, `status`, row counts (`valid`, `duplicate`, `ambiguousGeo`, `failed`), `previewJson`, `failureReportJson`, `retryCount`, `approvedByUserId`.
- **`gujrera_import_items`:** Per-row normalization, unique `(batchId, externalDedupeKey)`, `normalizedReraNumber`, `fieldProvenanceJson`, `validationErrorsJson`, `itemStatus`, `matchedProjectId`, `matchedDeveloperId`, review audit fields.
- **`gujrera_project_disclosures`:** Versioned disclosures (`QPR`, `FORM_1_ARCHITECT`, `FORM_2_ENGINEER`, `FORM_3_CA`, `FORM_5_AUDIT`, `EXTENSION_APPLICATION`, `EXTENSION_DECISION`, `AMENDMENT`, `APPROVED_PLAN`, `COMPLETION_CERT`), `versionNumber`, self-relation `supersedesId`, `isLatest`, linked to `Project`, `SourceDocument`, `GujReraImportBatch`.
- **`gujrera_developer_snapshots`:** Append-only historical snapshots of promoter changes (`changedFields`, `previousDataJson`, `newDataJson`).

## 3. Statewide Expansion & Integrity Rules
- `stateCode` defaults to `"GJ"` across `Project`, `Developer`, `GujReraSourceRegistry`, and `GujReraImportBatch`.
- Ahmedabad & Gandhinagar are canonical Wave 1 districts; other Gujarat districts (Surat, Vadodara, Rajkot, etc.) are accepted cleanly with `geoResolutionStatus = 'UNMAPPED_STATEWIDE'` without schema redesign.
- Unknown/ambiguous/contradictory localities route to `AMBIGUOUS_GEO` and are **never** silently defaulted to Ahmedabad.
- Imported projects enter strictly as `UNVERIFIED_DRAFT`, `isPubliclyVisible: false`, `verificationBadge: 'PENDING_VERIFICATION'` until explicit human verification.
- Historical disclosures and snapshots are never overwritten (`isLatest: false` + `supersedesId` chain).

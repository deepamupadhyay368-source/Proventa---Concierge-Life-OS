# PROVENTA — STAGE E.1: API AND WORKFLOW VERIFICATION

**Date:** 2026-12-29 · **Branch:** `feat/proventa-master-p1-foundation`

## New & Extended Endpoints
| Endpoint | Auth | Verified Behaviour |
|---|---|---|
| `GET /api/admin/gujrera/overview` | Admin (`requireAdmin`) | Gujarat coverage counts (`totalProjects`, `publishedProjects`, `ahmedabadProjects`, `gandhinagarProjects`, `otherGujaratProjects`, `ambiguousGeoProjects`), promoters, sources, recent audit logs; non-admin `403`. |
| `GET/POST /api/admin/gujrera/sources` | Admin (`requireAdmin`) | Lists/seeds 3 honest source registry entries; updates rights/terms with `EvidenceAuditLog` (`UPDATE` on `SOURCE_DOCUMENT`); non-admin `403`. |
| `GET/POST /api/admin/gujrera/imports` | Admin (`requireAdmin`) | `PREVIEW` (CSV/JSON, idempotency, SHA-256, rights guard), `COMMIT` (transactional, draft-only, versioned disclosures, snapshots), `RETRY_FAILED` (`retryCount` increment); non-admin `403`. |
| `GET/POST /api/admin/gujrera/review` | Admin (`requireAdmin`) | Review queue (`PENDING_REVIEW`/`AMBIGUOUS_GEO`/`DUPLICATE_DETECTED`/`FAILED`), `RESOLVE_ITEM`, `VERIFY_PROJECT`, `ADD_DISCLOSURE` (supersession chain), `ADD_REGULATORY_EVENT` (BigInt paise penalty); non-admin `403`. |
| `GET /api/projects/[slug]` | Public (gated) | Returns `404` for `UNVERIFIED_DRAFT`/`isPubliclyVisible: false`; returns 7-indicator `gujreraIntelligence` with non-defamation guards for `PUBLISHED` projects. |
| `GET /admin/gujrera` | Admin UI | 6-tab governance workspace (`OVERVIEW`, `SOURCES`, `IMPORTS`, `REVIEW`, `PROMOTERS`, `AUDIT`) compiled in `331/331` production build. |

## Live Staging PostgreSQL Round-Trip (`stage_e1_staging_verify.ts`, Exit `0`)
1. `[PASS]` Source registry seeded (`3` sources).
2. `[PASS]` `UNKNOWN` rights source blocked fail-closed (`403 RIGHTS_POLICY_BLOCKED`).
3. `[PASS]` Preview counts exact (`valid=1, ambiguousGeo=1, failed=1`).
4. `[PASS]` Idempotent replay returns existing batch.
5. `[PASS]` Commit 1 created 1 draft project & kept 2 queued/failed.
6. `[PASS]` Project NOT auto-published/verified; disclosure v1 & initial historical snapshot preserved.
7. `[PASS]` Batch 2 detects existing `normalizedReraKey` as duplicate/amendment candidate.
8. `[PASS]` Batch 2 amended existing project cleanly.
9. `[PASS]` Disclosure v2 supersedes v1 cleanly (`isLatest: false` → `true`, `supersedesId === v1.id`); project & promoter historical snapshots preserved.

## Actual Staging Counts (After Synthetic Test Cleanup)
```json
{"sources":3,"projectsGJ":0,"developersGJ":0,"disclosures":0,"batches":0,"regulatoryEvents":0,"eligibleDeeds":0}
```

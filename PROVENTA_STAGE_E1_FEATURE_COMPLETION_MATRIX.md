# PROVENTA — STAGE E.1: FEATURE COMPLETION MATRIX

**Date:** 2026-12-29 · **No inflated percentages.**

| Capability | Status | Actual Evidence |
|---|---|---|
| Normalised versioned GujRERA DB schema & additive migration | **COMPLETE** | `prisma validate` + `generate` (`PRISMA EXIT: 0`); applied & resolved on `proventa-staging` (`MIGRATE EXIT: 0`) |
| Project identity (`normalizedReraKey`) & duplicate prevention | **COMPLETE** | Unit-tested + live staging DB Batch 2 detected existing `normalizedReraKey` |
| Promoter identity resolution & `GujReraDeveloperSnapshot` | **COMPLETE** | Suffix normalization preserving raw legal entity name; live DB verified `>=2` snapshots |
| Historical disclosures & `supersedesId` chains | **COMPLETE** | Live DB verified v1 (`isLatest: false`) → v2 (`isLatest: true`, `supersedesId === v1.id`) |
| Statewide Gujarat geography (Ahmedabad/Gandhinagar Wave 1) | **COMPLETE** | Never defaults unknown to Ahmedabad; `AMBIGUOUS_GEO` & `UNMAPPED_STATEWIDE` verified |
| Source Registry & fail-closed rights enforcement | **COMPLETE** | `UNKNOWN`/`RESTRICTED` blocked (`403 RIGHTS_POLICY_BLOCKED`); no invented `12/min` limit |
| CSV/JSON import preview, idempotency, retry & commit | **COMPLETE** | RFC-4180 parser, `idempotentReplay: true` verified live, failed items retained; XLSX requires CSV/JSON conversion |
| Admin Governance APIs (4 routes) & `/admin/gujrera` UI | **COMPLETE (Built)** | All 4 routes compile & enforce `403` for non-admin; UI built in `331/331` pages |
| Project Intelligence integration (`GET /api/projects/[slug]`) | **COMPLETE** | Returns 7-indicator `gujreraIntelligence` with non-defamation guards; `404` for drafts |
| Registered-deed & valuation eligibility preservation | **COMPLETE** | `AVM_ELIGIBLE_TRANSACTION_WHERE` strictly unchanged (verified by test) |
| Live automated portal crawling | **BLOCKED (Lawful Policy)** | `gujrera.gujarat.gov.in` is an Angular SPA shell with no verified documented public open-data API |
| Licensed third-party bulk GujRERA feed | **BLOCKED (External Licence)** | `GUJRERA_LICENSED_PARTNER_FEED` stays `UNKNOWN` / `AWAITING_LICENCE` |
| `DEP-01` legacy email template copy | **DEFERRED** | Kept out of E.1 to maintain strict focus on GujRERA DB foundation |

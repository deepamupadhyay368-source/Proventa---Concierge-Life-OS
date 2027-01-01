# PROVENTA — STAGE D API & WORKFLOW VERIFICATION

**Executed against:** Fresh Next.js `16.3.4` production build on `http://localhost:3199` connected to `proventa-staging` (`ep-raspy-cake-bitrl3yd`)  
**Script:** `scratch/stage_d_full_e2e.ts` · **Result:** **`40/40 PASS, 0 FAIL`** (`E2E EXIT: 0`)

| Journey | Verified Flow & Key Telemetry | Status |
|---|---|---|
| **J1 — Property Discovery** | `GET /api/projects?limit=10` → `200`; `GET /api/real-estate/projects/compare` → `200, sampleCount=0` (honest empty DB) | **PASS** |
| **J2 — Valuation & Report** | `POST /cases` (`201`) → `POST /evaluate` with 12-factor + 5-method + `PROPOSED` infra + `jantriValueRupees` (`200, factors=12, infraCap=50, legal=SEPARATED_RISK_GATE, macro=null, deeds=3`) → `POST /report` (`201`) → `GET /download` (`200, 14501 B, %PDF-, shaOk=true, hasF1=true`) | **PASS** |
| **J3 — Insufficient Evidence** | `BIGHA` without `regionalVariant` → `400`; asking-only evaluation → `200, conf=INSUFFICIENT_EVIDENCE` (no verified midpoint) | **PASS** |
| **J4 — Property OS** | `CREATE_PASSPORT` (`201`) → `UPDATE_PASSPORT` (`200`) → `ADD/UPDATE_MAINTENANCE` (`201/200`) → `ADD_EXPENSE` (`201`) → `GET` (`valHist=1`) → path-traversal `ADD_DOCUMENT` (`400`) → binary upload AV gate (`503`) → cross-tenant `PATCH` (`403`) → soft-delete `PASSPORT` (`200`) | **PASS** |
| **J5 — Evidence Governance** | 5 admin APIs (`/api/admin/evidence/{jantri,transactions,coverage,audit-logs}`, `/api/admin/research-lab/overview`): `userA=[403,403,403,403,403]`, `admin=[200,200,200,200,200]` | **PASS** |
| **J6 — Membership** | Invalid plan → `400`; `family` order → `200, amount=69900` (`₹699`); bad signature verify → `400`. Unit-tested `404` missing order, `403` cross-user replay, idempotent `alreadyVerified: true`, and `CustomerProfile` entitlement mapping/expiry. | **PASS** |
| **J7 — Security** | User A/B/Admin login (`true/true/true`); CSP omits `unsafe-eval`, sets `frame-ancestors 'none'`, allows R2; report `GET /download` → User B `403`, unauth `401`. | **PASS** |
| **J8 — Market Intelligence** | `GET /api/real-estate/market?locality=bopal` → `200, bench=INSUFFICIENT_DATA, tx=0, jantri=0` with separated `jantriCoverage` & `transactionCoverage` | **PASS** |

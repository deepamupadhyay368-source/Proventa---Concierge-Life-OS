# PROVENTA — STAGE E.1: DATA ACQUISITION AND LICENSING REGISTER

**Date:** 2026-12-29 · **Zero CAPTCHA/OTP bypass · Zero invented rate limits · Zero fabricated records**

| Source Code | Official Name | Acquisition Method | Rights Classification | ML Rights | Automation Permitted | Rate / Access Policy | Operational Status |
|---|---|---|---|---|---|---|---|
| `GUJRERA_PORTAL_PUBLIC` | Gujarat Real Estate Regulatory Authority (GujRERA) Official Portal | `MANUAL_PORTAL_REFERENCE` | `PUBLIC_REFERENCE_ONLY` | `UNKNOWN` | `false` | `UNVERIFIED_PENDING_PORTAL_TERMS_REVIEW` (no invented `12/min`) | `MANUAL_IMPORT_ONLY` |
| `GUJRERA_ADMIN_DOCUMENT_IMPORT` | Admin-Supplied Official GujRERA Downloads (Form 1/2/3/5, Orders, QPRs) | `ADMIN_IMPORT` | `AUTHORISED_IMPORT` | `UNKNOWN` | `false` | `MANUAL_ON_DEMAND_NO_AUTOMATED_POLLING` | `ADMIN_IMPORT_READY` |
| `GUJRERA_LICENSED_PARTNER_FEED` | Licensed Third-Party GujRERA Data Feed | `AUTHORISED_FEED` | `UNKNOWN` | `UNKNOWN` | `false` | `UNVERIFIED_PENDING_LICENCE_AGREEMENT` | `AWAITING_LICENCE` |

## Outstanding Licensing & Terms Prerequisites
1. Formal legal review of GujRERA portal terms of use, robots policy, and statutory disclosure reuse before enabling any automated connector.
2. Separate written licence granting `AUTHORISED_FOR_ANALYTICS` or `AUTHORISED_FOR_ML` before training ML models on GujRERA datasets.
3. Commercial agreement required before provisioning `GUJRERA_LICENSED_PARTNER_FEED`.
4. Note: `https://gujrera.gujarat.gov.in/` was previously documented as serving a 2 KB Angular SPA shell (`<app-root>`) with zero static public HTML/PDF/CSV project tables; PROVENTA does **not** probe undocumented internal APIs.
5. GujRERA disclosures never establish live escrow bank balances, clear marketable title, promoter fraud/distress, or registered sale deed prices.

-- PROVENTA Stage 2D: Atomic PostgreSQL Distributed Rate-Limit Buckets & Coverage Query Index
-- Additive, idempotent, reversible (DROP TABLE IF EXISTS rate_limit_buckets; DROP INDEX IF EXISTS idx_property_tx_avm_eligibility;)

CREATE TABLE IF NOT EXISTS "rate_limit_buckets" (
  "bucket_key" TEXT PRIMARY KEY,
  "count" INTEGER NOT NULL DEFAULT 1,
  "reset_at_ms" BIGINT NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "rate_limit_buckets_reset_at_ms_idx"
  ON "rate_limit_buckets" ("reset_at_ms");

CREATE INDEX IF NOT EXISTS "idx_property_tx_avm_eligibility"
  ON "PropertyTransaction" ("localityId", "verificationStatus", "identityResolutionStatus", "isLatestVersion");

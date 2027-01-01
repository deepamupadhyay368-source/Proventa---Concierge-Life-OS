-- PROVENTA Master Prompt 3: Durable Backend Operations & Automation Tables
-- Purely additive, idempotent, zero destructive operations.
-- Reuses PostgreSQL so durable jobs, heartbeats, backup history, alerts, and
-- retryable alert deliveries survive restarts without requiring external paid queues.

DO $$ BEGIN
  CREATE TYPE "BackgroundJobStatus" AS ENUM (
    'PENDING', 'CLAIMED', 'RUNNING', 'COMPLETED',
    'FAILED_RETRYABLE', 'DEAD_LETTER', 'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "OperationalComponentType" AS ENUM ('WORKER', 'SCHEDULER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "OperationalHeartbeatStatus" AS ENUM ('HEALTHY', 'DEGRADED', 'STOPPING', 'STOPPED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "BackupRunStatus" AS ENUM (
    'STARTED', 'COMPLETED', 'FAILED', 'INTERRUPTED', 'VERIFIED', 'VERIFICATION_FAILED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "OperationalAlertCategory" AS ENUM (
    'WORKER_FAILURE', 'BACKUP_FAILURE', 'DEAD_LETTER', 'HEARTBEAT_MISSED',
    'INTEGRATION_READINESS', 'SECURITY', 'SYSTEM'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "OperationalAlertSeverity" AS ENUM ('INFO', 'WARNING', 'ERROR', 'CRITICAL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "OperationalAlertStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'SUPPRESSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "AlertDeliveryChannel" AS ENUM ('LOG', 'EMAIL', 'SLACK', 'PAGERDUTY', 'WEBHOOK');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "AlertDeliveryStatus" AS ENUM (
    'PENDING', 'DELIVERED', 'FAILED', 'RETRYING', 'SKIPPED_UNCONFIGURED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "background_jobs" (
  "id" TEXT PRIMARY KEY,
  "job_type" TEXT NOT NULL,
  "queue_name" TEXT NOT NULL DEFAULT 'default',
  "status" "BackgroundJobStatus" NOT NULL DEFAULT 'PENDING',
  "idempotency_key" TEXT NOT NULL UNIQUE,
  "payload" JSONB NOT NULL,
  "result" JSONB,
  "last_error" TEXT,
  "last_error_code" TEXT,
  "owner_user_id" TEXT,
  "priority" INTEGER NOT NULL DEFAULT 100,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "max_attempts" INTEGER NOT NULL DEFAULT 5,
  "run_after" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "locked_at" TIMESTAMPTZ,
  "locked_by" TEXT,
  "lease_token" TEXT,
  "lease_expires_at" TIMESTAMPTZ,
  "completed_at" TIMESTAMPTZ,
  "dead_lettered_at" TIMESTAMPTZ,
  "replayed_from_job_id" TEXT,
  "replay_count" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "background_jobs_status_queue_name_run_after_priority_idx"
  ON "background_jobs" ("status", "queue_name", "run_after", "priority");
CREATE INDEX IF NOT EXISTS "background_jobs_lease_expires_at_idx"
  ON "background_jobs" ("lease_expires_at");
CREATE INDEX IF NOT EXISTS "background_jobs_owner_user_id_idx"
  ON "background_jobs" ("owner_user_id");
CREATE INDEX IF NOT EXISTS "background_jobs_job_type_status_idx"
  ON "background_jobs" ("job_type", "status");

CREATE TABLE IF NOT EXISTS "operational_heartbeats" (
  "component" TEXT PRIMARY KEY,
  "component_type" "OperationalComponentType" NOT NULL,
  "instance_id" TEXT NOT NULL,
  "status" "OperationalHeartbeatStatus" NOT NULL DEFAULT 'HEALTHY',
  "expected_interval_ms" INTEGER NOT NULL DEFAULT 60000,
  "last_heartbeat_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "last_success_at" TIMESTAMPTZ,
  "last_failure_at" TIMESTAMPTZ,
  "last_error" TEXT,
  "metadata" JSONB,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "operational_heartbeats_component_type_status_idx"
  ON "operational_heartbeats" ("component_type", "status");
CREATE INDEX IF NOT EXISTS "operational_heartbeats_last_heartbeat_at_idx"
  ON "operational_heartbeats" ("last_heartbeat_at");

CREATE TABLE IF NOT EXISTS "backup_runs" (
  "id" TEXT PRIMARY KEY,
  "run_key" TEXT NOT NULL UNIQUE,
  "status" "BackupRunStatus" NOT NULL DEFAULT 'STARTED',
  "archive_name" TEXT,
  "size_bytes" BIGINT,
  "sha256_checksum" TEXT,
  "encrypted" BOOLEAN NOT NULL DEFAULT TRUE,
  "verification_status" TEXT,
  "toc_entry_count" INTEGER,
  "started_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "completed_at" TIMESTAMPTZ,
  "duration_ms" INTEGER,
  "retention_days" INTEGER,
  "expires_at" TIMESTAMPTZ,
  "deleted_at" TIMESTAMPTZ,
  "error" TEXT,
  "lock_held_by" TEXT,
  "metadata" JSONB
);

CREATE INDEX IF NOT EXISTS "backup_runs_status_started_at_idx"
  ON "backup_runs" ("status", "started_at");
CREATE INDEX IF NOT EXISTS "backup_runs_expires_at_idx"
  ON "backup_runs" ("expires_at");

CREATE TABLE IF NOT EXISTS "operational_alerts" (
  "id" TEXT PRIMARY KEY,
  "fingerprint" TEXT NOT NULL UNIQUE,
  "category" "OperationalAlertCategory" NOT NULL,
  "severity" "OperationalAlertSeverity" NOT NULL,
  "status" "OperationalAlertStatus" NOT NULL DEFAULT 'OPEN',
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "occurrence_count" INTEGER NOT NULL DEFAULT 1,
  "first_seen_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "last_seen_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "suppressed_until" TIMESTAMPTZ,
  "acknowledged_by" TEXT,
  "acknowledged_at" TIMESTAMPTZ,
  "resolved_at" TIMESTAMPTZ,
  "metadata" JSONB,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "operational_alerts_status_severity_last_seen_at_idx"
  ON "operational_alerts" ("status", "severity", "last_seen_at");
CREATE INDEX IF NOT EXISTS "operational_alerts_category_status_idx"
  ON "operational_alerts" ("category", "status");

CREATE TABLE IF NOT EXISTS "alert_deliveries" (
  "id" TEXT PRIMARY KEY,
  "alert_id" TEXT NOT NULL REFERENCES "operational_alerts"("id") ON DELETE CASCADE,
  "channel" "AlertDeliveryChannel" NOT NULL,
  "status" "AlertDeliveryStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "max_attempts" INTEGER NOT NULL DEFAULT 4,
  "next_attempt_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "last_error" TEXT,
  "provider_ref" TEXT,
  "delivered_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "alert_deliveries_status_next_attempt_at_idx"
  ON "alert_deliveries" ("status", "next_attempt_at");
CREATE INDEX IF NOT EXISTS "alert_deliveries_alert_id_idx"
  ON "alert_deliveries" ("alert_id");

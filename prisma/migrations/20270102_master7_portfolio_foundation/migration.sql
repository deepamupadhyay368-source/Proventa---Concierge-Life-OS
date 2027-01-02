-- PROVENTA Master 7.0 Phase 1: Persistent Portfolio & Bulk Ingestion Foundation
-- Strictly additive migration. Do NOT apply to staging or Production without separate approval.

CREATE TYPE "PortfolioStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

CREATE TYPE "PortfolioBatchSourceFormat" AS ENUM ('CSV', 'XLSX');

CREATE TYPE "PortfolioBatchStatus" AS ENUM (
  'PREVIEW',
  'VALIDATED',
  'QUEUED',
  'PROCESSING',
  'COMPLETED',
  'COMPLETED_WITH_ERRORS',
  'CANCELLED',
  'FAILED'
);

CREATE TYPE "PortfolioRowValidationStatus" AS ENUM ('VALID', 'WARNING', 'DUPLICATE', 'ERROR');

CREATE TYPE "PortfolioRowEvaluationStatus" AS ENUM (
  'PENDING',
  'EVALUATED',
  'INSUFFICIENT_EVIDENCE',
  'HUMAN_REVIEW_REQUIRED',
  'FAILED',
  'SKIPPED'
);

CREATE TABLE "institutional_portfolios" (
  "id" TEXT NOT NULL,
  "owner_user_id" TEXT NOT NULL,
  "organization_name" TEXT,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "purpose" TEXT NOT NULL DEFAULT 'PORTFOLIO_REVIEW',
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "status" "PortfolioStatus" NOT NULL DEFAULT 'ACTIVE',
  "asset_count" INTEGER NOT NULL DEFAULT 0,
  "evaluated_count" INTEGER NOT NULL DEFAULT 0,
  "abstained_count" INTEGER NOT NULL DEFAULT 0,
  "human_review_count" INTEGER NOT NULL DEFAULT 0,
  "summary_json" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "institutional_portfolios_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "portfolio_import_batches" (
  "id" TEXT NOT NULL,
  "portfolio_id" TEXT NOT NULL,
  "owner_user_id" TEXT NOT NULL,
  "source_format" "PortfolioBatchSourceFormat" NOT NULL,
  "file_name" TEXT NOT NULL,
  "sheet_name" TEXT,
  "sha256" TEXT NOT NULL,
  "byte_size" INTEGER NOT NULL,
  "column_mapping_json" JSONB,
  "idempotency_key" TEXT NOT NULL,
  "status" "PortfolioBatchStatus" NOT NULL DEFAULT 'PREVIEW',
  "malware_scan_status" TEXT NOT NULL DEFAULT 'NOT_REQUIRED_TEXT_CSV',
  "evidence_classification" TEXT NOT NULL DEFAULT 'USER_PROVIDED_DOCUMENT',
  "total_rows" INTEGER NOT NULL DEFAULT 0,
  "valid_rows" INTEGER NOT NULL DEFAULT 0,
  "warning_rows" INTEGER NOT NULL DEFAULT 0,
  "duplicate_rows" INTEGER NOT NULL DEFAULT 0,
  "error_rows" INTEGER NOT NULL DEFAULT 0,
  "processed_rows" INTEGER NOT NULL DEFAULT 0,
  "succeeded_rows" INTEGER NOT NULL DEFAULT 0,
  "abstained_rows" INTEGER NOT NULL DEFAULT 0,
  "human_review_rows" INTEGER NOT NULL DEFAULT 0,
  "failed_rows" INTEGER NOT NULL DEFAULT 0,
  "chunk_size" INTEGER NOT NULL DEFAULT 50,
  "last_error" TEXT,
  "committed_at" TIMESTAMP(3),
  "started_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "portfolio_import_batches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "portfolio_import_rows" (
  "id" TEXT NOT NULL,
  "batch_id" TEXT NOT NULL,
  "portfolio_id" TEXT NOT NULL,
  "owner_user_id" TEXT NOT NULL,
  "row_number" INTEGER NOT NULL,
  "external_asset_id" TEXT,
  "dedupe_key" TEXT NOT NULL,
  "property_title" TEXT NOT NULL,
  "asset_category" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "locality" TEXT NOT NULL,
  "raw_area_value" DOUBLE PRECISION,
  "raw_area_unit" TEXT,
  "area_definition" TEXT NOT NULL DEFAULT 'CARPET',
  "regional_bigha_variant" TEXT,
  "standardised_sq_ft" DOUBLE PRECISION,
  "raw_input_json" JSONB NOT NULL,
  "normalized_input_json" JSONB,
  "validation_status" "PortfolioRowValidationStatus" NOT NULL,
  "validation_errors_json" JSONB,
  "evidence_classification" TEXT NOT NULL DEFAULT 'USER_PROVIDED_DOCUMENT',
  "linked_valuation_case_id" TEXT,
  "evaluation_status" "PortfolioRowEvaluationStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "last_error" TEXT,
  "summary_result_json" JSONB,
  "evaluated_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "portfolio_import_rows_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "portfolio_import_batches_idempotency_key_key"
  ON "portfolio_import_batches"("idempotency_key");

CREATE UNIQUE INDEX "portfolio_import_rows_batch_id_row_number_key"
  ON "portfolio_import_rows"("batch_id", "row_number");

CREATE INDEX "institutional_portfolios_owner_user_id_created_at_idx"
  ON "institutional_portfolios"("owner_user_id", "created_at");
CREATE INDEX "institutional_portfolios_owner_user_id_status_idx"
  ON "institutional_portfolios"("owner_user_id", "status");

CREATE INDEX "portfolio_import_batches_portfolio_id_created_at_idx"
  ON "portfolio_import_batches"("portfolio_id", "created_at");
CREATE INDEX "portfolio_import_batches_owner_user_id_status_idx"
  ON "portfolio_import_batches"("owner_user_id", "status");
CREATE INDEX "portfolio_import_batches_owner_user_id_sha256_idx"
  ON "portfolio_import_batches"("owner_user_id", "sha256");

CREATE INDEX "portfolio_import_rows_batch_id_dedupe_key_idx"
  ON "portfolio_import_rows"("batch_id", "dedupe_key");
CREATE INDEX "portfolio_import_rows_batch_id_evaluation_status_row_number_idx"
  ON "portfolio_import_rows"("batch_id", "evaluation_status", "row_number");
CREATE INDEX "portfolio_import_rows_owner_user_id_portfolio_id_idx"
  ON "portfolio_import_rows"("owner_user_id", "portfolio_id");

ALTER TABLE "portfolio_import_batches"
  ADD CONSTRAINT "portfolio_import_batches_portfolio_id_fkey"
  FOREIGN KEY ("portfolio_id") REFERENCES "institutional_portfolios"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "portfolio_import_rows"
  ADD CONSTRAINT "portfolio_import_rows_batch_id_fkey"
  FOREIGN KEY ("batch_id") REFERENCES "portfolio_import_batches"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "portfolio_import_rows"
  ADD CONSTRAINT "portfolio_import_rows_portfolio_id_fkey"
  FOREIGN KEY ("portfolio_id") REFERENCES "institutional_portfolios"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

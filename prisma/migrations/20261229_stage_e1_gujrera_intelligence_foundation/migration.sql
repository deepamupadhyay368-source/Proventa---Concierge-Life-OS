-- PROVENTA Stage E.1: GujRERA Intelligence Database Foundation
-- Strictly additive & idempotent migration. Zero drops, zero truncates, zero data mutations.
-- Ahmedabad & Gandhinagar first -> statewide Gujarat expansion architecture.

DO $$ BEGIN
  CREATE TYPE "DataRightsClassification" AS ENUM (
    'PUBLIC_REFERENCE_ONLY',
    'AUTHORISED_IMPORT',
    'AUTHORISED_FOR_ANALYTICS',
    'AUTHORISED_FOR_ML',
    'RESTRICTED',
    'UNKNOWN'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "GujReraImportBatchStatus" AS ENUM (
    'PREVIEWED',
    'PENDING_APPROVAL',
    'PROCESSING',
    'COMPLETED',
    'PARTIAL_FAILURE',
    'FAILED',
    'ROLLED_BACK'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Additive columns on Developer
ALTER TABLE "Developer"
  ADD COLUMN IF NOT EXISTS "normalizedNameKey" TEXT,
  ADD COLUMN IF NOT EXISTS "promoterType" TEXT,
  ADD COLUMN IF NOT EXISTS "publicContactInfo" TEXT,
  ADD COLUMN IF NOT EXISTS "stateCode" TEXT NOT NULL DEFAULT 'GJ',
  ADD COLUMN IF NOT EXISTS "duplicateOfDeveloperId" TEXT;

CREATE INDEX IF NOT EXISTS "Developer_normalizedNameKey_idx" ON "Developer"("normalizedNameKey");
CREATE INDEX IF NOT EXISTS "Developer_duplicateOfDeveloperId_idx" ON "Developer"("duplicateOfDeveloperId");

-- Additive columns on Project
ALTER TABLE "Project"
  ADD COLUMN IF NOT EXISTS "normalizedReraKey" TEXT,
  ADD COLUMN IF NOT EXISTS "registeredName" TEXT,
  ADD COLUMN IF NOT EXISTS "projectPhase" TEXT,
  ADD COLUMN IF NOT EXISTS "parentProjectId" TEXT,
  ADD COLUMN IF NOT EXISTS "stateCode" TEXT NOT NULL DEFAULT 'GJ',
  ADD COLUMN IF NOT EXISTS "taluka" TEXT,
  ADD COLUMN IF NOT EXISTS "surveyOrPlotRef" TEXT,
  ADD COLUMN IF NOT EXISTS "actualCompletionDate" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "geoResolutionStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
  ADD COLUMN IF NOT EXISTS "rightsClassification" "DataRightsClassification" NOT NULL DEFAULT 'UNKNOWN';

CREATE INDEX IF NOT EXISTS "Project_normalizedReraKey_idx" ON "Project"("normalizedReraKey");
CREATE INDEX IF NOT EXISTS "Project_stateCode_district_idx" ON "Project"("stateCode", "district");
CREATE INDEX IF NOT EXISTS "Project_geoResolutionStatus_idx" ON "Project"("geoResolutionStatus");

-- Additive columns on SourceDocument
ALTER TABLE "SourceDocument"
  ADD COLUMN IF NOT EXISTS "rightsClassification" "DataRightsClassification" NOT NULL DEFAULT 'UNKNOWN',
  ADD COLUMN IF NOT EXISTS "publicationDate" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "supersedesDocumentId" TEXT,
  ADD COLUMN IF NOT EXISTS "extractionStatus" TEXT NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS "versionNumber" INTEGER NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS "SourceDocument_rightsClassification_idx" ON "SourceDocument"("rightsClassification");

-- Additive columns on project_regulatory_events
ALTER TABLE "project_regulatory_events"
  ADD COLUMN IF NOT EXISTS "sourceDocumentId" TEXT,
  ADD COLUMN IF NOT EXISTS "rightsClassification" "DataRightsClassification" NOT NULL DEFAULT 'UNKNOWN',
  ADD COLUMN IF NOT EXISTS "penaltyAmountPaise" BIGINT,
  ADD COLUMN IF NOT EXISTS "appealStatus" TEXT,
  ADD COLUMN IF NOT EXISTS "supersedesEventId" TEXT,
  ADD COLUMN IF NOT EXISTS "verificationStatus" "EvidenceVerificationStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION';

CREATE INDEX IF NOT EXISTS "project_regulatory_events_sourceDocumentId_idx" ON "project_regulatory_events"("sourceDocumentId");
CREATE INDEX IF NOT EXISTS "project_regulatory_events_eventType_idx" ON "project_regulatory_events"("eventType");

DO $$ BEGIN
  ALTER TABLE "project_regulatory_events"
    ADD CONSTRAINT "project_regulatory_events_sourceDocumentId_fkey"
    FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- New table: gujrera_source_registry
CREATE TABLE IF NOT EXISTS "gujrera_source_registry" (
  "id" TEXT NOT NULL,
  "sourceCode" TEXT NOT NULL,
  "officialName" TEXT NOT NULL,
  "authority" TEXT NOT NULL DEFAULT 'GUJRERA',
  "stateCode" TEXT NOT NULL DEFAULT 'GJ',
  "sourceUrl" TEXT NOT NULL,
  "permittedAcquisitionMethod" TEXT NOT NULL,
  "permittedReuseSummary" TEXT NOT NULL,
  "licensingRestrictions" TEXT NOT NULL,
  "retrievalFrequencyPolicy" TEXT NOT NULL DEFAULT 'UNVERIFIED_PENDING_PORTAL_TERMS_REVIEW',
  "rightsClassification" "DataRightsClassification" NOT NULL DEFAULT 'UNKNOWN',
  "mlRightsStatus" "DataRightsClassification" NOT NULL DEFAULT 'UNKNOWN',
  "automationPermitted" BOOLEAN NOT NULL DEFAULT false,
  "hasCaptchaOrAuthGate" BOOLEAN NOT NULL DEFAULT true,
  "termsReviewedAt" TIMESTAMP(3),
  "termsReviewNotes" TEXT,
  "operationalStatus" TEXT NOT NULL DEFAULT 'MANUAL_IMPORT_ONLY',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "gujrera_source_registry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "gujrera_source_registry_sourceCode_key" ON "gujrera_source_registry"("sourceCode");
CREATE INDEX IF NOT EXISTS "gujrera_source_registry_stateCode_idx" ON "gujrera_source_registry"("stateCode");
CREATE INDEX IF NOT EXISTS "gujrera_source_registry_rightsClassification_idx" ON "gujrera_source_registry"("rightsClassification");

-- New table: gujrera_import_batches
CREATE TABLE IF NOT EXISTS "gujrera_import_batches" (
  "id" TEXT NOT NULL,
  "batchCode" TEXT NOT NULL,
  "sourceCode" TEXT NOT NULL,
  "inputFormat" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "payloadSha256" TEXT NOT NULL,
  "stateCode" TEXT NOT NULL DEFAULT 'GJ',
  "districtScope" TEXT,
  "status" "GujReraImportBatchStatus" NOT NULL DEFAULT 'PREVIEWED',
  "totalRecords" INTEGER NOT NULL DEFAULT 0,
  "validRecords" INTEGER NOT NULL DEFAULT 0,
  "duplicateRecords" INTEGER NOT NULL DEFAULT 0,
  "ambiguousGeoRecords" INTEGER NOT NULL DEFAULT 0,
  "failedRecords" INTEGER NOT NULL DEFAULT 0,
  "importedByUserId" TEXT NOT NULL,
  "approvedByUserId" TEXT,
  "approvedAt" TIMESTAMP(3),
  "previewJson" JSONB,
  "failureReportJson" JSONB,
  "retryCount" INTEGER NOT NULL DEFAULT 0,
  "lastRetriedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "gujrera_import_batches_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "gujrera_import_batches_batchCode_key" ON "gujrera_import_batches"("batchCode");
CREATE UNIQUE INDEX IF NOT EXISTS "gujrera_import_batches_idempotencyKey_key" ON "gujrera_import_batches"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "gujrera_import_batches_sourceCode_idx" ON "gujrera_import_batches"("sourceCode");
CREATE INDEX IF NOT EXISTS "gujrera_import_batches_status_idx" ON "gujrera_import_batches"("status");
CREATE INDEX IF NOT EXISTS "gujrera_import_batches_payloadSha256_idx" ON "gujrera_import_batches"("payloadSha256");
CREATE INDEX IF NOT EXISTS "gujrera_import_batches_createdAt_idx" ON "gujrera_import_batches"("createdAt");

DO $$ BEGIN
  ALTER TABLE "gujrera_import_batches"
    ADD CONSTRAINT "gujrera_import_batches_sourceCode_fkey"
    FOREIGN KEY ("sourceCode") REFERENCES "gujrera_source_registry"("sourceCode") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- New table: gujrera_import_items
CREATE TABLE IF NOT EXISTS "gujrera_import_items" (
  "id" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "rowIndex" INTEGER NOT NULL,
  "externalDedupeKey" TEXT NOT NULL,
  "rawReraNumber" TEXT,
  "normalizedReraNumber" TEXT,
  "rawProjectName" TEXT,
  "rawPromoterName" TEXT,
  "rawDistrict" TEXT,
  "rawTaluka" TEXT,
  "rawCity" TEXT,
  "rawLocality" TEXT,
  "rawPinCode" TEXT,
  "rawPayloadJson" JSONB NOT NULL,
  "itemStatus" TEXT NOT NULL DEFAULT 'PREVIEW',
  "validationErrorsJson" JSONB,
  "fieldProvenanceJson" JSONB,
  "matchedProjectId" TEXT,
  "matchedDeveloperId" TEXT,
  "reviewNotes" TEXT,
  "reviewedByUserId" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "gujrera_import_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "gujrera_import_items_batchId_externalDedupeKey_key" ON "gujrera_import_items"("batchId", "externalDedupeKey");
CREATE INDEX IF NOT EXISTS "gujrera_import_items_batchId_itemStatus_idx" ON "gujrera_import_items"("batchId", "itemStatus");
CREATE INDEX IF NOT EXISTS "gujrera_import_items_normalizedReraNumber_idx" ON "gujrera_import_items"("normalizedReraNumber");
CREATE INDEX IF NOT EXISTS "gujrera_import_items_matchedProjectId_idx" ON "gujrera_import_items"("matchedProjectId");

DO $$ BEGIN
  ALTER TABLE "gujrera_import_items"
    ADD CONSTRAINT "gujrera_import_items_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "gujrera_import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- New table: gujrera_project_disclosures
CREATE TABLE IF NOT EXISTS "gujrera_project_disclosures" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "sourceDocumentId" TEXT,
  "batchId" TEXT,
  "disclosureType" TEXT NOT NULL,
  "reportingPeriod" TEXT,
  "filingDate" TIMESTAMP(3),
  "disclosedProgressPct" DOUBLE PRECISION,
  "certifyingPartyName" TEXT,
  "certifyingPartyRegNo" TEXT,
  "proposedCompletionDate" TIMESTAMP(3),
  "revisedCompletionDate" TIMESTAMP(3),
  "actualCompletionDate" TIMESTAMP(3),
  "summaryJson" JSONB,
  "rightsClassification" "DataRightsClassification" NOT NULL DEFAULT 'UNKNOWN',
  "verificationStatus" "EvidenceVerificationStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
  "versionNumber" INTEGER NOT NULL DEFAULT 1,
  "supersedesId" TEXT,
  "isLatest" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "gujrera_project_disclosures_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "gujrera_project_disclosures_projectId_disclosureType_isLatest_idx"
  ON "gujrera_project_disclosures"("projectId", "disclosureType", "isLatest");
CREATE INDEX IF NOT EXISTS "gujrera_project_disclosures_sourceDocumentId_idx" ON "gujrera_project_disclosures"("sourceDocumentId");
CREATE INDEX IF NOT EXISTS "gujrera_project_disclosures_batchId_idx" ON "gujrera_project_disclosures"("batchId");
CREATE INDEX IF NOT EXISTS "gujrera_project_disclosures_supersedesId_idx" ON "gujrera_project_disclosures"("supersedesId");

DO $$ BEGIN
  ALTER TABLE "gujrera_project_disclosures"
    ADD CONSTRAINT "gujrera_project_disclosures_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "gujrera_project_disclosures"
    ADD CONSTRAINT "gujrera_project_disclosures_sourceDocumentId_fkey"
    FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "gujrera_project_disclosures"
    ADD CONSTRAINT "gujrera_project_disclosures_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "gujrera_import_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "gujrera_project_disclosures"
    ADD CONSTRAINT "gujrera_project_disclosures_supersedesId_fkey"
    FOREIGN KEY ("supersedesId") REFERENCES "gujrera_project_disclosures"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- New table: gujrera_developer_snapshots
CREATE TABLE IF NOT EXISTS "gujrera_developer_snapshots" (
  "id" TEXT NOT NULL,
  "developerId" TEXT NOT NULL,
  "snapshotDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sourceCode" TEXT,
  "batchId" TEXT,
  "changedFields" TEXT[],
  "previousDataJson" JSONB,
  "newDataJson" JSONB NOT NULL,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "gujrera_developer_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "gujrera_developer_snapshots_developerId_snapshotDate_idx"
  ON "gujrera_developer_snapshots"("developerId", "snapshotDate");
CREATE INDEX IF NOT EXISTS "gujrera_developer_snapshots_batchId_idx" ON "gujrera_developer_snapshots"("batchId");

DO $$ BEGIN
  ALTER TABLE "gujrera_developer_snapshots"
    ADD CONSTRAINT "gujrera_developer_snapshots_developerId_fkey"
    FOREIGN KEY ("developerId") REFERENCES "Developer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "gujrera_developer_snapshots"
    ADD CONSTRAINT "gujrera_developer_snapshots_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "gujrera_import_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

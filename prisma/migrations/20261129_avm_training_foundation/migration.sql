-- PROVENTA AVM Training Architecture — Phase A Foundation
-- Strictly additive migration — zero modifications to existing 168 tables.

CREATE TABLE IF NOT EXISTS "avm_training_records" (
    "id" TEXT NOT NULL,
    "canonicalPropertyHash" TEXT NOT NULL,
    "deedRegistrationNo" TEXT,
    "reraId" TEXT,
    "projectName" TEXT,
    "developerName" TEXT,
    "assetCategory" TEXT NOT NULL,
    "propertySubtype" TEXT,
    "priceType" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'Gujarat',
    "city" TEXT NOT NULL DEFAULT 'Ahmedabad',
    "localitySlug" TEXT NOT NULL,
    "microMarket" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "carpetAreaSqFt" DOUBLE PRECISION,
    "builtUpAreaSqFt" DOUBLE PRECISION,
    "plotAreaSqFt" DOUBLE PRECISION,
    "originalAreaValue" DOUBLE PRECISION NOT NULL,
    "originalAreaUnit" TEXT NOT NULL DEFAULT 'SQ_FT',
    "areaDefinition" TEXT NOT NULL DEFAULT 'CARPET',
    "bhk" DOUBLE PRECISION,
    "floorNo" INTEGER,
    "totalFloors" INTEGER,
    "propertyAgeYears" DOUBLE PRECISION,
    "conditionGrade" TEXT,
    "constructionQuality" TEXT,
    "parkingCount" INTEGER,
    "totalAmountPaise" BIGINT NOT NULL,
    "unitRatePaise" BIGINT NOT NULL,
    "jantriReferencePaise" BIGINT,
    "monthlyRentPaise" BIGINT,
    "sourceId" TEXT NOT NULL,
    "collectionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveDate" TIMESTAMP(3) NOT NULL,
    "geographicCoverage" TEXT NOT NULL DEFAULT 'Ahmedabad, Gujarat',
    "dataClassification" TEXT NOT NULL,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "licensingStatus" TEXT NOT NULL DEFAULT 'RESTRICTED',
    "mlTrainingConsent" BOOLEAN NOT NULL DEFAULT false,
    "dataQualityScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isOutlier" BOOLEAN NOT NULL DEFAULT false,
    "outlierReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "avm_training_records_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "avm_training_records_canonicalPropertyHash_key" ON "avm_training_records"("canonicalPropertyHash");
CREATE INDEX IF NOT EXISTS "avm_training_records_assetCategory_city_localitySlug_idx" ON "avm_training_records"("assetCategory", "city", "localitySlug");
CREATE INDEX IF NOT EXISTS "avm_training_records_priceType_verificationStatus_licensingStatus_idx" ON "avm_training_records"("priceType", "verificationStatus", "licensingStatus");
CREATE INDEX IF NOT EXISTS "avm_training_records_effectiveDate_idx" ON "avm_training_records"("effectiveDate");

CREATE TABLE IF NOT EXISTS "avm_training_runs" (
    "id" TEXT NOT NULL,
    "triggeredByUserId" TEXT NOT NULL,
    "assetCategory" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT 'Ahmedabad',
    "modelFamily" TEXT NOT NULL,
    "datasetSnapshotSha256" TEXT NOT NULL,
    "codeGitSha" TEXT,
    "hyperparamsJson" JSONB NOT NULL,
    "temporalCutoffDate" TIMESTAMP(3) NOT NULL,
    "trainCount" INTEGER NOT NULL,
    "valCount" INTEGER NOT NULL,
    "testCount" INTEGER NOT NULL,
    "mdapePct" DOUBLE PRECISION,
    "mpePct" DOUBLE PRECISION,
    "within10Pct" DOUBLE PRECISION,
    "within20Pct" DOUBLE PRECISION,
    "coverage80Pct" DOUBLE PRECISION,
    "coverage90Pct" DOUBLE PRECISION,
    "metricsByLocalityJson" JSONB,
    "metricsByPriceBandJson" JSONB,
    "readinessPassed" BOOLEAN NOT NULL DEFAULT false,
    "readinessNotes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "avm_training_runs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "avm_training_runs_assetCategory_city_createdAt_idx" ON "avm_training_runs"("assetCategory", "city", "createdAt");

CREATE TABLE IF NOT EXISTS "avm_model_versions" (
    "id" TEXT NOT NULL,
    "trainingRunId" TEXT NOT NULL,
    "modelCode" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "assetCategory" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT 'Ahmedabad',
    "modelFamily" TEXT NOT NULL,
    "artifactSha256" TEXT NOT NULL,
    "parametersJson" JSONB NOT NULL,
    "isChampion" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'SHADOW',
    "promotedByUserId" TEXT,
    "promotedAt" TIMESTAMP(3),
    "rolledBackFromId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "avm_model_versions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "avm_model_versions_trainingRunId_fkey" FOREIGN KEY ("trainingRunId") REFERENCES "avm_training_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "avm_model_versions_modelCode_version_key" ON "avm_model_versions"("modelCode", "version");
CREATE INDEX IF NOT EXISTS "avm_model_versions_assetCategory_city_isChampion_idx" ON "avm_model_versions"("assetCategory", "city", "isChampion");

CREATE TABLE IF NOT EXISTS "avm_drift_alerts" (
    "id" TEXT NOT NULL,
    "assetCategory" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT 'Ahmedabad',
    "alertType" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "metricValue" DOUBLE PRECISION,
    "threshold" DOUBLE PRECISION,
    "message" TEXT NOT NULL,
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "avm_drift_alerts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "avm_drift_alerts_assetCategory_isResolved_createdAt_idx" ON "avm_drift_alerts"("assetCategory", "isResolved", "createdAt");

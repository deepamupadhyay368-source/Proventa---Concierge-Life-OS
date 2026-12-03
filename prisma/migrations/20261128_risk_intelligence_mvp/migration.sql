-- PROVENTA RISK INTELLIGENCE ENGINE (GUJARAT MVP) — 100% ADDITIVE SCHEMA MIGRATION
-- Creates 10 isolated risk_* tables; zero changes to existing 167 PROVENTA tables.

CREATE TABLE IF NOT EXISTS "risk_investigations" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "referenceCode" TEXT NOT NULL UNIQUE,
  "ownerUserId" TEXT NOT NULL,
  "projectId" TEXT,
  "developerId" TEXT,
  "registryPropertyId" TEXT,
  "subjectName" TEXT NOT NULL,
  "reraNumber" TEXT,
  "developerName" TEXT,
  "promoterName" TEXT,
  "companyCin" TEXT,
  "locality" TEXT NOT NULL,
  "city" TEXT NOT NULL DEFAULT 'Ahmedabad',
  "state" TEXT NOT NULL DEFAULT 'Gujarat',
  "surveyNumbers" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "overallRiskScore" DOUBLE PRECISION,
  "riskBand" TEXT NOT NULL DEFAULT 'INSUFFICIENT_DATA',
  "criticalOverrideTriggered" BOOLEAN NOT NULL DEFAULT false,
  "dataCoveragePct" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "confidenceLevel" TEXT NOT NULL DEFAULT 'INSUFFICIENT_DATA',
  "sourcesAttemptedJson" JSONB,
  "lastAnalyzedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "risk_investigations_ownerUserId_createdAt_idx" ON "risk_investigations"("ownerUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "risk_investigations_reraNumber_idx" ON "risk_investigations"("reraNumber");
CREATE INDEX IF NOT EXISTS "risk_investigations_status_idx" ON "risk_investigations"("status");

CREATE TABLE IF NOT EXISTS "risk_entity_links" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "investigationId" TEXT NOT NULL REFERENCES "risk_investigations"("id") ON DELETE CASCADE,
  "entityType" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "identifierType" TEXT,
  "identifierValue" TEXT,
  "matchConfidence" TEXT NOT NULL DEFAULT 'MEDIUM',
  "matchBasis" TEXT NOT NULL,
  "parentLinkId" TEXT,
  "relationshipType" TEXT,
  "confirmedByUserId" TEXT,
  "confirmedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "risk_entity_links_investigationId_entityType_idx" ON "risk_entity_links"("investigationId", "entityType");

CREATE TABLE IF NOT EXISTS "risk_documents" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "investigationId" TEXT NOT NULL REFERENCES "risk_investigations"("id") ON DELETE CASCADE,
  "ownerUserId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "documentCategory" TEXT NOT NULL,
  "storageKey" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "sha256" TEXT NOT NULL,
  "contentBase64" TEXT,
  "malwareScanStatus" TEXT NOT NULL DEFAULT 'CLEAN',
  "ocrStatus" TEXT NOT NULL DEFAULT 'COMPLETED',
  "ocrConfidence" DOUBLE PRECISION,
  "extractedJson" JSONB,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "risk_documents_investigationId_documentCategory_idx" ON "risk_documents"("investigationId", "documentCategory");
CREATE INDEX IF NOT EXISTS "risk_documents_ownerUserId_idx" ON "risk_documents"("ownerUserId");

CREATE TABLE IF NOT EXISTS "risk_title_records" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "investigationId" TEXT NOT NULL REFERENCES "risk_investigations"("id") ON DELETE CASCADE,
  "surveyNumber" TEXT,
  "blockNumber" TEXT,
  "citySurveyNumber" TEXT,
  "tpNumber" TEXT,
  "fpNumber" TEXT,
  "plotNumber" TEXT,
  "villageOrWard" TEXT,
  "taluka" TEXT,
  "district" TEXT,
  "areaSqM" DOUBLE PRECISION,
  "recordedOwners" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "encumbranceType" TEXT,
  "encumbranceDetails" TEXT,
  "recordDate" TIMESTAMP(3),
  "sourceDocumentId" TEXT,
  "pageNumber" INTEGER,
  "verificationStatus" TEXT NOT NULL DEFAULT 'USER_SUBMITTED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "risk_title_records_investigationId_idx" ON "risk_title_records"("investigationId");

CREATE TABLE IF NOT EXISTS "risk_litigation_cases" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "investigationId" TEXT NOT NULL REFERENCES "risk_investigations"("id") ON DELETE CASCADE,
  "caseNumber" TEXT NOT NULL,
  "courtOrTribunal" TEXT NOT NULL,
  "partiesJson" JSONB NOT NULL,
  "filingDate" TIMESTAMP(3),
  "category" TEXT NOT NULL,
  "proceduralStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "findingNature" TEXT NOT NULL DEFAULT 'ALLEGATION_UNADJUDICATED',
  "latestOrderSummary" TEXT,
  "nextHearingDate" TIMESTAMP(3),
  "entityMatchConfidence" TEXT NOT NULL DEFAULT 'MEDIUM',
  "entityMatchEvidence" TEXT NOT NULL,
  "sourceUrl" TEXT,
  "riskDocumentId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "risk_litigation_cases_investigationId_proceduralStatus_idx" ON "risk_litigation_cases"("investigationId", "proceduralStatus");

CREATE TABLE IF NOT EXISTS "risk_rera_financial_periods" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "investigationId" TEXT NOT NULL REFERENCES "risk_investigations"("id") ON DELETE CASCADE,
  "reraNumber" TEXT NOT NULL,
  "reportingPeriod" TEXT NOT NULL,
  "asOfDate" TIMESTAMP(3) NOT NULL,
  "estimatedLandCostPaise" BIGINT,
  "estimatedConstructionCostPaise" BIGINT,
  "totalEstimatedCostPaise" BIGINT,
  "collectionsReportedPaise" BIGINT,
  "depositedIn70PctAccountPaise" BIGINT,
  "withdrawnAmountPaise" BIGINT,
  "expenditureReportedPaise" BIGINT,
  "reportedPhysicalProgressPct" DOUBLE PRECISION,
  "reportedFinancialProgressPct" DOUBLE PRECISION,
  "form1Present" BOOLEAN NOT NULL DEFAULT false,
  "form2Present" BOOLEAN NOT NULL DEFAULT false,
  "form3Present" BOOLEAN NOT NULL DEFAULT false,
  "form5Present" BOOLEAN NOT NULL DEFAULT false,
  "sourceDocumentId" TEXT,
  "sourceUrl" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "risk_rera_financial_periods_investigationId_asOfDate_idx" ON "risk_rera_financial_periods"("investigationId", "asOfDate");

CREATE TABLE IF NOT EXISTS "risk_findings" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "investigationId" TEXT NOT NULL REFERENCES "risk_investigations"("id") ON DELETE CASCADE,
  "engine" TEXT NOT NULL,
  "classification" TEXT NOT NULL,
  "severity" TEXT NOT NULL,
  "isCriticalOverride" BOOLEAN NOT NULL DEFAULT false,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "calculationJson" JSONB,
  "evidenceDocumentId" TEXT,
  "evidencePageNumber" INTEGER,
  "evidenceExcerpt" TEXT,
  "sourceUrl" TEXT,
  "retrievedAt" TIMESTAMP(3),
  "confidence" TEXT NOT NULL DEFAULT 'MEDIUM',
  "requiredVerification" TEXT NOT NULL,
  "reviewStatus" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
  "reviewerNotes" TEXT,
  "reviewedByUserId" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "risk_findings_investigationId_engine_idx" ON "risk_findings"("investigationId", "engine");
CREATE INDEX IF NOT EXISTS "risk_findings_investigationId_severity_idx" ON "risk_findings"("investigationId", "severity");

CREATE TABLE IF NOT EXISTS "risk_score_snapshots" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "investigationId" TEXT NOT NULL REFERENCES "risk_investigations"("id") ON DELETE CASCADE,
  "version" INTEGER NOT NULL DEFAULT 1,
  "weightsJson" JSONB NOT NULL,
  "titleScore" DOUBLE PRECISION,
  "litigationScore" DOUBLE PRECISION,
  "reraScore" DOUBLE PRECISION,
  "financialScore" DOUBLE PRECISION,
  "promoterScore" DOUBLE PRECISION,
  "weightedScore" DOUBLE PRECISION NOT NULL,
  "finalScore" DOUBLE PRECISION NOT NULL,
  "riskBand" TEXT NOT NULL,
  "criticalOverrideReasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "evidenceStrength" TEXT NOT NULL,
  "dataCoveragePct" DOUBLE PRECISION NOT NULL,
  "missingDocuments" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "risk_score_snapshots_investigationId_version_idx" ON "risk_score_snapshots"("investigationId", "version");

CREATE TABLE IF NOT EXISTS "risk_monitoring_subscriptions" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "investigationId" TEXT NOT NULL REFERENCES "risk_investigations"("id") ON DELETE CASCADE,
  "ownerUserId" TEXT NOT NULL,
  "reraNumber" TEXT,
  "projectName" TEXT NOT NULL,
  "alertFrequency" TEXT NOT NULL DEFAULT 'WEEKLY',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "lastCheckedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "risk_monitoring_subscriptions_ownerUserId_isActive_idx" ON "risk_monitoring_subscriptions"("ownerUserId", "isActive");

CREATE TABLE IF NOT EXISTS "risk_audit_trails" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "investigationId" TEXT NOT NULL REFERENCES "risk_investigations"("id") ON DELETE CASCADE,
  "actorUserId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "metadataJson" JSONB,
  "ipAddress" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "risk_audit_trails_investigationId_createdAt_idx" ON "risk_audit_trails"("investigationId", "createdAt");

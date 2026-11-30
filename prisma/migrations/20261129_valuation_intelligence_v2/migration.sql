-- PROVENTA Valuation Intelligence Engine (Multi-Method, All Asset Classes)
-- Strictly additive migration — zero modifications to existing 167 tables.

CREATE TABLE IF NOT EXISTS "val_cases" (
    "id" TEXT NOT NULL,
    "referenceCode" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "linkedValuationRequestId" TEXT,
    "linkedRiskInvestigationId" TEXT,
    "assetCategory" TEXT NOT NULL,
    "propertySubtype" TEXT,
    "valuationPurpose" TEXT NOT NULL,
    "propertyTitle" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'Gujarat',
    "city" TEXT NOT NULL DEFAULT 'Ahmedabad',
    "district" TEXT,
    "locality" TEXT NOT NULL,
    "microMarket" TEXT,
    "address" TEXT,
    "pincode" TEXT,
    "surveyOrPlotNumber" TEXT,
    "reraNumber" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "methodologyVersion" TEXT NOT NULL DEFAULT 'v2.0.0',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "marketValueMinPaise" BIGINT,
    "marketValueMidPaise" BIGINT,
    "marketValueMaxPaise" BIGINT,
    "monthlyRentMinPaise" BIGINT,
    "monthlyRentMidPaise" BIGINT,
    "monthlyRentMaxPaise" BIGINT,
    "investmentValuePaise" BIGINT,
    "confidenceLabel" TEXT NOT NULL DEFAULT 'INSUFFICIENT_EVIDENCE',
    "inputSnapshotJson" JSONB,
    "dataSnapshotJson" JSONB,
    "lastEvaluatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "val_cases_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "val_cases_referenceCode_key" ON "val_cases"("referenceCode");
CREATE INDEX IF NOT EXISTS "val_cases_ownerUserId_createdAt_idx" ON "val_cases"("ownerUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "val_cases_assetCategory_city_idx" ON "val_cases"("assetCategory", "city");

CREATE TABLE IF NOT EXISTS "val_area_specs" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "areaDefinition" TEXT NOT NULL,
    "originalValue" DOUBLE PRECISION NOT NULL,
    "originalUnit" TEXT NOT NULL,
    "regionalVariant" TEXT,
    "conversionFactorSqM" DOUBLE PRECISION NOT NULL,
    "standardisedSqM" DOUBLE PRECISION NOT NULL,
    "standardisedSqFt" DOUBLE PRECISION NOT NULL,
    "conversionNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "val_area_specs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "val_area_specs_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "val_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "val_area_specs_caseId_idx" ON "val_area_specs"("caseId");

CREATE TABLE IF NOT EXISTS "val_method_outputs" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "selectionStatus" TEXT NOT NULL,
    "selectionRationale" TEXT NOT NULL,
    "indicatedValuePaise" BIGINT,
    "rangeMinPaise" BIGINT,
    "rangeMaxPaise" BIGINT,
    "unitRatePaise" BIGINT,
    "unitRateBasis" TEXT,
    "evidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "assumptionsJson" JSONB,
    "calculationTraceJson" JSONB,
    "limitationsJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "val_method_outputs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "val_method_outputs_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "val_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "val_method_outputs_caseId_method_idx" ON "val_method_outputs"("caseId", "method");

CREATE TABLE IF NOT EXISTS "val_cost_benchmarks" (
    "id" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'Gujarat',
    "city" TEXT NOT NULL,
    "assetCategory" TEXT NOT NULL,
    "constructionGrade" TEXT NOT NULL,
    "ratePerSqFtPaise" BIGINT NOT NULL,
    "ratePerSqMPaise" BIGINT NOT NULL,
    "sourceAuthority" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "effectiveDate" TIMESTAMP(3) NOT NULL,
    "economicLifeYears" INTEGER NOT NULL DEFAULT 60,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "val_cost_benchmarks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "val_cost_benchmarks_state_city_assetCategory_idx" ON "val_cost_benchmarks"("state", "city", "assetCategory");

CREATE TABLE IF NOT EXISTS "val_dcf_scenarios" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "scenarioName" TEXT NOT NULL,
    "holdingPeriodYears" INTEGER NOT NULL,
    "discountRatePct" DOUBLE PRECISION NOT NULL,
    "terminalCapRatePct" DOUBLE PRECISION NOT NULL,
    "rentalGrowthPct" DOUBLE PRECISION NOT NULL,
    "vacancyPct" DOUBLE PRECISION NOT NULL,
    "acquisitionPricePaise" BIGINT NOT NULL,
    "npvPaise" BIGINT NOT NULL,
    "propertyIrrPct" DOUBLE PRECISION,
    "leveragedEquityIrrPct" DOUBLE PRECISION,
    "terminalValuePaise" BIGINT NOT NULL,
    "exitYieldPct" DOUBLE PRECISION NOT NULL,
    "cashOnCashYr1Pct" DOUBLE PRECISION,
    "cashFlowScheduleJson" JSONB NOT NULL,
    "financingJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "val_dcf_scenarios_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "val_dcf_scenarios_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "val_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "val_dcf_scenarios_caseId_scenarioName_idx" ON "val_dcf_scenarios"("caseId", "scenarioName");

CREATE TABLE IF NOT EXISTS "val_reconciliations" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL DEFAULT 1,
    "weightsJson" JSONB NOT NULL,
    "singleApproachReliance" BOOLEAN NOT NULL DEFAULT false,
    "singleApproachNote" TEXT,
    "interMethodVariancePct" DOUBLE PRECISION,
    "varianceWarning" TEXT,
    "marketOutputJson" JSONB NOT NULL,
    "rentalOutputJson" JSONB NOT NULL,
    "investmentOutputJson" JSONB NOT NULL,
    "riskAdjustedOutputJson" JSONB NOT NULL,
    "twelveFactorJson" JSONB,
    "confidenceJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "val_reconciliations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "val_reconciliations_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "val_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "val_reconciliations_caseId_versionNumber_idx" ON "val_reconciliations"("caseId", "versionNumber");

CREATE TABLE IF NOT EXISTS "val_reviewer_amendments" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "authorUserId" TEXT NOT NULL,
    "reviewerUserId" TEXT NOT NULL,
    "reviewerEmail" TEXT,
    "reviewerRole" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "originalSnapshotJson" JSONB NOT NULL,
    "amendedSnapshotJson" JSONB NOT NULL,
    "versionNumber" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "val_reviewer_amendments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "val_reviewer_amendments_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "val_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "val_reviewer_amendments_caseId_createdAt_idx" ON "val_reviewer_amendments"("caseId", "createdAt");

CREATE TABLE IF NOT EXISTS "val_documents" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "documentCategory" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "contentBase64" TEXT NOT NULL,
    "malwareScanStatus" TEXT NOT NULL DEFAULT 'PASSED_MAGIC_BYTE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "val_documents_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "val_documents_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "val_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "val_documents_caseId_idx" ON "val_documents"("caseId");
CREATE INDEX IF NOT EXISTS "val_documents_ownerUserId_idx" ON "val_documents"("ownerUserId");

CREATE TABLE IF NOT EXISTS "val_monitoring_subscriptions" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "alertFrequency" TEXT NOT NULL DEFAULT 'MONTHLY',
    "materialChangePct" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSourceRefreshDate" TIMESTAMP(3),
    "lastSnapshotMidPaise" BIGINT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "val_monitoring_subscriptions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "val_monitoring_subscriptions_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "val_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "val_monitoring_subscriptions_caseId_idx" ON "val_monitoring_subscriptions"("caseId");
CREATE INDEX IF NOT EXISTS "val_monitoring_subscriptions_ownerUserId_isActive_idx" ON "val_monitoring_subscriptions"("ownerUserId", "isActive");

CREATE TABLE IF NOT EXISTS "val_backtest_runs" (
    "id" TEXT NOT NULL,
    "runByUserId" TEXT NOT NULL,
    "assetCategory" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "methodology" TEXT NOT NULL,
    "asOfCutoffDate" TIMESTAMP(3) NOT NULL,
    "sampleCount" INTEGER NOT NULL,
    "mdapePct" DOUBLE PRECISION NOT NULL,
    "maePaise" BIGINT NOT NULL,
    "intervalCoverage80Pct" DOUBLE PRECISION NOT NULL,
    "intervalCoverage90Pct" DOUBLE PRECISION NOT NULL,
    "segmentedMetricsJson" JSONB NOT NULL,
    "antiLeakageVerified" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "val_backtest_runs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "val_backtest_runs_assetCategory_city_createdAt_idx" ON "val_backtest_runs"("assetCategory", "city", "createdAt");

CREATE TABLE IF NOT EXISTS "val_audit_events" (
    "id" TEXT NOT NULL,
    "caseId" TEXT,
    "actorUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "ipAddress" TEXT,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "val_audit_events_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "val_audit_events_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "val_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "val_audit_events_caseId_createdAt_idx" ON "val_audit_events"("caseId", "createdAt");
CREATE INDEX IF NOT EXISTS "val_audit_events_actorUserId_createdAt_idx" ON "val_audit_events"("actorUserId", "createdAt");

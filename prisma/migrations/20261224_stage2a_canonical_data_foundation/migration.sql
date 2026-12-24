-- CreateEnum
CREATE TYPE "LocalityEntityKind" AS ENUM ('LOCALITY', 'INDUSTRIAL_BELT', 'CITY_MACRO');

-- CreateEnum
CREATE TYPE "CorridorType" AS ENUM ('ARTERIAL', 'RING_ROAD', 'TRANSIT', 'INDUSTRIAL');

-- CreateEnum
CREATE TYPE "IdentityResolutionStatus" AS ENUM ('RESOLVED', 'NEEDS_HUMAN_REVIEW', 'UNRESOLVED');

-- CreateEnum
CREATE TYPE "TransactionRecordKind" AS ENUM ('REGISTERED_DEED', 'ASKING_LISTING', 'RENTAL_OBSERVATION');

-- CreateEnum
CREATE TYPE "JantriLandUseCategory" AS ENUM ('RESIDENTIAL', 'COMMERCIAL', 'INDUSTRIAL', 'AGRICULTURAL', 'MIXED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "EvidenceEntityType" ADD VALUE 'SOURCE_DOCUMENT';
ALTER TYPE "EvidenceEntityType" ADD VALUE 'PROJECT_CANDIDATE';

-- AlterTable
ALTER TABLE "Locality" ADD COLUMN     "district" TEXT,
ADD COLUMN     "entityKind" "LocalityEntityKind" NOT NULL DEFAULT 'LOCALITY',
ADD COLUMN     "taluka" TEXT,
ADD COLUMN     "tpSchemeDefault" TEXT;

-- AlterTable
ALTER TABLE "SourceDocument" ADD COLUMN     "legacySettingKey" TEXT,
ADD COLUMN     "migrationBatchId" TEXT,
ADD COLUMN     "retrievalSignature" TEXT,
ADD COLUMN     "retrievedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "PropertyTransaction" ADD COLUMN     "amendedFromId" TEXT,
ADD COLUMN     "deedIdentityKey" TEXT,
ADD COLUMN     "deedNumber" TEXT,
ADD COLUMN     "identityResolutionStatus" "IdentityResolutionStatus" NOT NULL DEFAULT 'NEEDS_HUMAN_REVIEW',
ADD COLUMN     "isLatestVersion" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "recordKind" "TransactionRecordKind" NOT NULL DEFAULT 'REGISTERED_DEED',
ADD COLUMN     "recordVersion" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "registrationYear" INTEGER,
ADD COLUMN     "sroCode" TEXT,
ADD COLUMN     "supersededById" TEXT;

-- AlterTable
ALTER TABLE "JantriBenchmark" ADD COLUMN     "isStatutoryFloorOnly" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "landUseCategory" "JantriLandUseCategory" NOT NULL DEFAULT 'RESIDENTIAL',
ADD COLUMN     "rateUnit" TEXT NOT NULL DEFAULT 'SQ_M',
ADD COLUMN     "zone" TEXT;

-- AlterTable
ALTER TABLE "EvidenceAuditLog" ADD COLUMN     "legacySettingKey" TEXT,
ADD COLUMN     "migrationBatchId" TEXT;

-- AlterTable
ALTER TABLE "project_candidates" ADD COLUMN     "legacySettingKey" TEXT,
ADD COLUMN     "migrationBatchId" TEXT;

-- AlterTable
ALTER TABLE "collection_jobs" ADD COLUMN     "legacySettingKey" TEXT,
ADD COLUMN     "migrationBatchId" TEXT;

-- CreateTable
CREATE TABLE "Corridor" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "corridorType" "CorridorType" NOT NULL DEFAULT 'ARTERIAL',
    "city" TEXT NOT NULL DEFAULT 'Ahmedabad',
    "state" TEXT NOT NULL DEFAULT 'Gujarat',
    "activeStatus" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Corridor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LocalityCorridorMembership" (
    "id" TEXT NOT NULL,
    "localityId" TEXT NOT NULL,
    "corridorId" TEXT NOT NULL,
    "isPrimaryCorridor" BOOLEAN NOT NULL DEFAULT false,
    "coverageWeight" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LocalityCorridorMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LocalityAlias" (
    "id" TEXT NOT NULL,
    "localityId" TEXT NOT NULL,
    "aliasSlug" TEXT NOT NULL,
    "aliasName" TEXT NOT NULL,
    "sourceSystem" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LocalityAlias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SroOffice" (
    "id" TEXT NOT NULL,
    "sroCode" TEXT NOT NULL,
    "officeName" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "taluka" TEXT,
    "state" TEXT NOT NULL DEFAULT 'Gujarat',
    "activeStatus" BOOLEAN NOT NULL DEFAULT true,
    "sourceReference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SroOffice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Corridor_slug_key" ON "Corridor"("slug");

-- CreateIndex
CREATE INDEX "Corridor_slug_idx" ON "Corridor"("slug");

-- CreateIndex
CREATE INDEX "Corridor_corridorType_idx" ON "Corridor"("corridorType");

-- CreateIndex
CREATE INDEX "LocalityCorridorMembership_corridorId_idx" ON "LocalityCorridorMembership"("corridorId");

-- CreateIndex
CREATE UNIQUE INDEX "LocalityCorridorMembership_localityId_corridorId_key" ON "LocalityCorridorMembership"("localityId", "corridorId");

-- CreateIndex
CREATE UNIQUE INDEX "LocalityAlias_aliasSlug_key" ON "LocalityAlias"("aliasSlug");

-- CreateIndex
CREATE INDEX "LocalityAlias_localityId_idx" ON "LocalityAlias"("localityId");

-- CreateIndex
CREATE UNIQUE INDEX "SroOffice_sroCode_key" ON "SroOffice"("sroCode");

-- CreateIndex
CREATE INDEX "SroOffice_normalizedName_idx" ON "SroOffice"("normalizedName");

-- CreateIndex
CREATE INDEX "SroOffice_district_idx" ON "SroOffice"("district");

-- CreateIndex
CREATE INDEX "Locality_entityKind_idx" ON "Locality"("entityKind");

-- CreateIndex
CREATE UNIQUE INDEX "SourceDocument_retrievalSignature_key" ON "SourceDocument"("retrievalSignature");

-- CreateIndex
CREATE UNIQUE INDEX "SourceDocument_legacySettingKey_key" ON "SourceDocument"("legacySettingKey");

-- CreateIndex
CREATE INDEX "SourceDocument_checksumSha256_idx" ON "SourceDocument"("checksumSha256");

-- CreateIndex
CREATE UNIQUE INDEX "PropertyTransaction_deedIdentityKey_key" ON "PropertyTransaction"("deedIdentityKey");

-- CreateIndex
CREATE INDEX "PropertyTransaction_sroCode_registrationYear_idx" ON "PropertyTransaction"("sroCode", "registrationYear");

-- CreateIndex
CREATE INDEX "PropertyTransaction_identityResolutionStatus_idx" ON "PropertyTransaction"("identityResolutionStatus");

-- CreateIndex
CREATE INDEX "PropertyTransaction_recordKind_idx" ON "PropertyTransaction"("recordKind");

-- CreateIndex
CREATE INDEX "PropertyTransaction_isLatestVersion_idx" ON "PropertyTransaction"("isLatestVersion");

-- CreateIndex
CREATE INDEX "PropertyTransaction_amendedFromId_idx" ON "PropertyTransaction"("amendedFromId");

-- CreateIndex
CREATE INDEX "PropertyTransaction_supersededById_idx" ON "PropertyTransaction"("supersededById");

-- CreateIndex
CREATE INDEX "JantriBenchmark_localityId_jantriEdition_effectiveDate_idx" ON "JantriBenchmark"("localityId", "jantriEdition", "effectiveDate");

-- CreateIndex
CREATE INDEX "JantriBenchmark_tpSchemeNo_surveyNumber_effectiveDate_idx" ON "JantriBenchmark"("tpSchemeNo", "surveyNumber", "effectiveDate");

-- CreateIndex
CREATE UNIQUE INDEX "EvidenceAuditLog_legacySettingKey_key" ON "EvidenceAuditLog"("legacySettingKey");

-- CreateIndex
CREATE UNIQUE INDEX "project_candidates_legacySettingKey_key" ON "project_candidates"("legacySettingKey");

-- CreateIndex
CREATE UNIQUE INDEX "collection_jobs_legacySettingKey_key" ON "collection_jobs"("legacySettingKey");

-- AddForeignKey
ALTER TABLE "LocalityCorridorMembership" ADD CONSTRAINT "LocalityCorridorMembership_localityId_fkey" FOREIGN KEY ("localityId") REFERENCES "Locality"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LocalityCorridorMembership" ADD CONSTRAINT "LocalityCorridorMembership_corridorId_fkey" FOREIGN KEY ("corridorId") REFERENCES "Corridor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LocalityAlias" ADD CONSTRAINT "LocalityAlias_localityId_fkey" FOREIGN KEY ("localityId") REFERENCES "Locality"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyTransaction" ADD CONSTRAINT "PropertyTransaction_amendedFromId_fkey" FOREIGN KEY ("amendedFromId") REFERENCES "PropertyTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- CheckConstraint: prevent direct self-referential revision cycles on PropertyTransaction
ALTER TABLE "PropertyTransaction" ADD CONSTRAINT "PropertyTransaction_amendedFromId_no_self_ref" CHECK ("amendedFromId" IS NULL OR "amendedFromId" <> "id");
ALTER TABLE "PropertyTransaction" ADD CONSTRAINT "PropertyTransaction_supersededById_no_self_ref" CHECK ("supersededById" IS NULL OR "supersededById" <> "id");
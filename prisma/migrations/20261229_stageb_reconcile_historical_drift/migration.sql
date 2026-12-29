-- PROVENTA Stage B: Additive, Idempotent Historical Schema Drift Reconciliation
-- Reconciles columns, enums, indexes, and nullable relaxations present in prisma/schema.prisma
-- without dropping any existing tables, columns, indexes (including idx_property_tx_avm_eligibility),
-- or historical rows.
--
-- NEVER run directly against Production without fresh backup, clone rehearsal, and owner approval.
-- Reversible note: all changes are strictly additive/nullable-relaxing so prior application code
-- remains schema-compatible.

-- 1. SecurityEventType enum additions (Auth Key & login lifecycle)
ALTER TYPE "SecurityEventType" ADD VALUE IF NOT EXISTS 'LOGIN_PASSWORD_SUCCESS';
ALTER TYPE "SecurityEventType" ADD VALUE IF NOT EXISTS 'LOGIN_PASSWORD_FAILURE';
ALTER TYPE "SecurityEventType" ADD VALUE IF NOT EXISTS 'LOGIN_COMPLETED';
ALTER TYPE "SecurityEventType" ADD VALUE IF NOT EXISTS 'LOGIN_BLOCKED';
ALTER TYPE "SecurityEventType" ADD VALUE IF NOT EXISTS 'AUTH_KEY_CREATED';
ALTER TYPE "SecurityEventType" ADD VALUE IF NOT EXISTS 'AUTH_KEY_VERIFIED';
ALTER TYPE "SecurityEventType" ADD VALUE IF NOT EXISTS 'AUTH_KEY_FAILED';
ALTER TYPE "SecurityEventType" ADD VALUE IF NOT EXISTS 'AUTH_KEY_CHANGED';
ALTER TYPE "SecurityEventType" ADD VALUE IF NOT EXISTS 'AUTH_KEY_RECOVERY_STARTED';
ALTER TYPE "SecurityEventType" ADD VALUE IF NOT EXISTS 'AUTH_KEY_RESET';
ALTER TYPE "SecurityEventType" ADD VALUE IF NOT EXISTS 'AUTH_KEY_LOCKED';

-- 2. UserRole enum additions
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'FOUNDER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SENIOR_CONCIERGE';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'FINANCE';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'BUYER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SUPPLIER';

-- 3. Ensure required historical enums exist
DO $$ BEGIN
  CREATE TYPE "RefundStatus" AS ENUM ('NONE', 'REQUESTED', 'PENDING', 'COMPLETED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PlatformRole" AS ENUM ('BUYER', 'SUPPLIER', 'BOTH');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "BusinessEntityType" AS ENUM (
    'SOLE_PROPRIETORSHIP', 'PARTNERSHIP', 'LIMITED_LIABILITY_PARTNERSHIP',
    'PRIVATE_LIMITED', 'PUBLIC_LIMITED', 'INDIVIDUAL', 'OTHER'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "BusinessVerificationStatus" AS ENUM (
    'DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'ADDITIONAL_INFO_REQUIRED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "MissionStage" AS ENUM (
    'DRAFT', 'MATCHING', 'RFQ_PENDING_APPROVAL', 'RFQ_DISPATCHED',
    'QUOTATIONS_RECEIVED', 'IN_REVIEW', 'OFFER_ACCEPTED', 'IN_PROGRESS',
    'COMPLETED', 'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 4. customer_profiles additive columns (matches prisma/schema.prisma CustomerProfile)
ALTER TABLE "customer_profiles"
  ADD COLUMN IF NOT EXISTS "freeRequestTaskId" TEXT,
  ADD COLUMN IF NOT EXISTS "freeRequestUsed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "freeRequestUsedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "freeRequestsUsed" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "membershipPlan" TEXT DEFAULT 'SELECT',
  ADD COLUMN IF NOT EXISTS "membershipRenewsAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "membershipStartedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "membershipStatus" TEXT DEFAULT 'PENDING';

-- 5. payments additive columns, nullable bookingId, index & guarded FK
ALTER TABLE "payments"
  ADD COLUMN IF NOT EXISTS "approvedOptionId" TEXT,
  ADD COLUMN IF NOT EXISTS "failureReason" TEXT,
  ADD COLUMN IF NOT EXISTS "receiptUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "refundAmount" INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "refundRef" TEXT,
  ADD COLUMN IF NOT EXISTS "refundStatus" "RefundStatus" NOT NULL DEFAULT 'NONE',
  ADD COLUMN IF NOT EXISTS "taskId" TEXT;

ALTER TABLE "payments" ALTER COLUMN "bookingId" DROP NOT NULL;

CREATE INDEX IF NOT EXISTS "payments_taskId_idx" ON "payments"("taskId");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_taskId_fkey') THEN
    ALTER TABLE "payments"
      ADD CONSTRAINT "payments_taskId_fkey"
      FOREIGN KEY ("taskId") REFERENCES "orchestrated_tasks"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- 6. businesses additive onboarding/verification columns & index
ALTER TABLE "businesses"
  ADD COLUMN IF NOT EXISTS "authorizedContacts" JSONB,
  ADD COLUMN IF NOT EXISTS "cin" TEXT,
  ADD COLUMN IF NOT EXISTS "entityType" "BusinessEntityType",
  ADD COLUMN IF NOT EXISTS "llpin" TEXT,
  ADD COLUMN IF NOT EXISTS "onboardingComplete" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "onboardingStep" INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "pan" TEXT,
  ADD COLUMN IF NOT EXISTS "platformRole" "PlatformRole" DEFAULT 'BUYER',
  ADD COLUMN IF NOT EXISTS "udyamNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "verificationNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "verificationReviewedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "verificationStatus" "BusinessVerificationStatus" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS "verificationSubmittedAt" TIMESTAMP(3);

ALTER TABLE "businesses" ALTER COLUMN "primaryCategoryId" DROP NOT NULL;

CREATE INDEX IF NOT EXISTS "businesses_platformRole_verificationStatus_idx"
  ON "businesses"("platformRole", "verificationStatus");

-- 7. customer_enquiries additive mission columns & index
ALTER TABLE "customer_enquiries"
  ADD COLUMN IF NOT EXISTS "acceptedQuotationId" TEXT,
  ADD COLUMN IF NOT EXISTS "aiBrief" JSONB,
  ADD COLUMN IF NOT EXISTS "approvedSupplierIds" TEXT[],
  ADD COLUMN IF NOT EXISTS "completionNote" TEXT,
  ADD COLUMN IF NOT EXISTS "conciergeFallback" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "isMission" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "missionStage" "MissionStage" NOT NULL DEFAULT 'DRAFT';

CREATE INDEX IF NOT EXISTS "customer_enquiries_isMission_missionStage_idx"
  ON "customer_enquiries"("isMission", "missionStage");

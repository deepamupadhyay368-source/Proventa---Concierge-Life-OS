-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SecurityEventType" ADD VALUE 'LOGIN_PASSWORD_SUCCESS';
ALTER TYPE "SecurityEventType" ADD VALUE 'LOGIN_PASSWORD_FAILURE';
ALTER TYPE "SecurityEventType" ADD VALUE 'LOGIN_COMPLETED';
ALTER TYPE "SecurityEventType" ADD VALUE 'LOGIN_BLOCKED';
ALTER TYPE "SecurityEventType" ADD VALUE 'AUTH_KEY_CREATED';
ALTER TYPE "SecurityEventType" ADD VALUE 'AUTH_KEY_VERIFIED';
ALTER TYPE "SecurityEventType" ADD VALUE 'AUTH_KEY_FAILED';
ALTER TYPE "SecurityEventType" ADD VALUE 'AUTH_KEY_CHANGED';
ALTER TYPE "SecurityEventType" ADD VALUE 'AUTH_KEY_RECOVERY_STARTED';
ALTER TYPE "SecurityEventType" ADD VALUE 'AUTH_KEY_RESET';
ALTER TYPE "SecurityEventType" ADD VALUE 'AUTH_KEY_LOCKED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "UserRole" ADD VALUE 'FOUNDER';
ALTER TYPE "UserRole" ADD VALUE 'SENIOR_CONCIERGE';
ALTER TYPE "UserRole" ADD VALUE 'FINANCE';
ALTER TYPE "UserRole" ADD VALUE 'BUYER';
ALTER TYPE "UserRole" ADD VALUE 'SUPPLIER';

-- DropForeignKey
ALTER TABLE "businesses" DROP CONSTRAINT "businesses_primaryCategoryId_fkey";

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_bookingId_fkey";

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_customerId_fkey";

-- DropForeignKey
ALTER TABLE "property_os_documents" DROP CONSTRAINT "property_os_documents_ownerUserId_fkey";

-- DropForeignKey
ALTER TABLE "property_os_expenses" DROP CONSTRAINT "property_os_expenses_ownerUserId_fkey";

-- DropForeignKey
ALTER TABLE "property_os_leases" DROP CONSTRAINT "property_os_leases_ownerUserId_fkey";

-- DropForeignKey
ALTER TABLE "property_os_maintenance" DROP CONSTRAINT "property_os_maintenance_ownerUserId_fkey";

-- DropForeignKey
ALTER TABLE "property_os_passports" DROP CONSTRAINT "property_os_passports_linkedRegistryPropertyId_fkey";

-- DropForeignKey
ALTER TABLE "property_os_passports" DROP CONSTRAINT "property_os_passports_ownerUserId_fkey";

-- DropForeignKey
ALTER TABLE "property_os_timeline_events" DROP CONSTRAINT "property_os_timeline_events_ownerUserId_fkey";

-- DropForeignKey
ALTER TABLE "real_estate_notifications" DROP CONSTRAINT "real_estate_notifications_userId_fkey";

-- DropForeignKey
ALTER TABLE "real_estate_reports" DROP CONSTRAINT "real_estate_reports_ownerUserId_fkey";

-- DropForeignKey
ALTER TABLE "real_estate_watchlists" DROP CONSTRAINT "real_estate_watchlists_userId_fkey";

-- DropForeignKey
ALTER TABLE "registry_properties" DROP CONSTRAINT "registry_properties_submittedByUserId_fkey";

-- DropForeignKey
ALTER TABLE "registry_properties" DROP CONSTRAINT "registry_properties_verifiedByAdminId_fkey";

-- DropForeignKey
ALTER TABLE "risk_audit_trails" DROP CONSTRAINT "risk_audit_trails_investigationId_fkey";

-- DropForeignKey
ALTER TABLE "risk_documents" DROP CONSTRAINT "risk_documents_investigationId_fkey";

-- DropForeignKey
ALTER TABLE "risk_entity_links" DROP CONSTRAINT "risk_entity_links_investigationId_fkey";

-- DropForeignKey
ALTER TABLE "risk_findings" DROP CONSTRAINT "risk_findings_investigationId_fkey";

-- DropForeignKey
ALTER TABLE "risk_litigation_cases" DROP CONSTRAINT "risk_litigation_cases_investigationId_fkey";

-- DropForeignKey
ALTER TABLE "risk_monitoring_subscriptions" DROP CONSTRAINT "risk_monitoring_subscriptions_investigationId_fkey";

-- DropForeignKey
ALTER TABLE "risk_rera_financial_periods" DROP CONSTRAINT "risk_rera_financial_periods_investigationId_fkey";

-- DropForeignKey
ALTER TABLE "risk_score_snapshots" DROP CONSTRAINT "risk_score_snapshots_investigationId_fkey";

-- DropForeignKey
ALTER TABLE "risk_title_records" DROP CONSTRAINT "risk_title_records_investigationId_fkey";

-- DropIndex
DROP INDEX "consolidation_opportunities_opportunityCode_key";

-- AlterTable
ALTER TABLE "businesses" ADD COLUMN     "authorizedContacts" JSONB,
ADD COLUMN     "cin" TEXT,
ADD COLUMN     "entityType" "BusinessEntityType",
ADD COLUMN     "llpin" TEXT,
ADD COLUMN     "onboardingComplete" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "onboardingStep" INTEGER DEFAULT 1,
ADD COLUMN     "pan" TEXT,
ADD COLUMN     "platformRole" "PlatformRole" DEFAULT 'BUYER',
ADD COLUMN     "udyamNumber" TEXT,
ADD COLUMN     "verificationNotes" TEXT,
ADD COLUMN     "verificationReviewedAt" TIMESTAMP(3),
ADD COLUMN     "verificationStatus" "BusinessVerificationStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "verificationSubmittedAt" TIMESTAMP(3),
ALTER COLUMN "primaryCategoryId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "commercial_invoices" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "consolidation_opportunities" ALTER COLUMN "projectIds" DROP DEFAULT,
ALTER COLUMN "supplierOverlapIds" DROP DEFAULT,
ALTER COLUMN "incompatibilityReasons" DROP DEFAULT;

-- AlterTable
ALTER TABLE "customer_enquiries" ADD COLUMN     "acceptedQuotationId" TEXT,
ADD COLUMN     "aiBrief" JSONB,
ADD COLUMN     "approvedSupplierIds" TEXT[],
ADD COLUMN     "completionNote" TEXT,
ADD COLUMN     "conciergeFallback" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isMission" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "missionStage" "MissionStage" NOT NULL DEFAULT 'DRAFT';

-- AlterTable
ALTER TABLE "customer_profiles" ADD COLUMN     "freeRequestTaskId" TEXT,
ADD COLUMN     "freeRequestUsed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "freeRequestUsedAt" TIMESTAMP(3),
ADD COLUMN     "freeRequestsUsed" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "membershipPlan" TEXT DEFAULT 'SELECT',
ADD COLUMN     "membershipRenewsAt" TIMESTAMP(3),
ADD COLUMN     "membershipStartedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "membershipStatus" TEXT DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "payment_consents" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "payment_disputes" ALTER COLUMN "evidenceUrls" DROP DEFAULT,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "payment_ledger_entries" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "payment_schedule_instalments" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "payment_scores" ALTER COLUMN "positiveFactors" DROP DEFAULT,
ALTER COLUMN "negativeFactors" DROP DEFAULT,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "approvedOptionId" TEXT,
ADD COLUMN     "failureReason" TEXT,
ADD COLUMN     "receiptUrl" TEXT,
ADD COLUMN     "refundAmount" INTEGER DEFAULT 0,
ADD COLUMN     "refundRef" TEXT,
ADD COLUMN     "refundStatus" "RefundStatus" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "taskId" TEXT,
ALTER COLUMN "bookingId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "procurement_approval_workflows" ALTER COLUMN "requiredRoles" DROP DEFAULT;

-- AlterTable
ALTER TABLE "procurement_deliveries" ALTER COLUMN "supportingDocumentKeys" DROP DEFAULT;

-- AlterTable
ALTER TABLE "procurement_disputes" ALTER COLUMN "evidenceDocumentKeys" DROP DEFAULT;

-- AlterTable
ALTER TABLE "procurement_orders" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "procurement_quotations" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "procurement_requirements" ALTER COLUMN "preferredBrands" DROP DEFAULT,
ALTER COLUMN "acceptableAlternatives" DROP DEFAULT;

-- AlterTable
ALTER TABLE "procurement_rfqs" ALTER COLUMN "eligibleSupplierIds" DROP DEFAULT,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "property_os_passports" ALTER COLUMN "documentKeys" DROP DEFAULT;

-- AlterTable
ALTER TABLE "real_estate_reports" ALTER COLUMN "dataSources" DROP DEFAULT,
ALTER COLUMN "assumptions" DROP DEFAULT,
ALTER COLUMN "limitations" DROP DEFAULT;

-- AlterTable
ALTER TABLE "risk_findings" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "risk_investigations" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "saved_suppliers" ALTER COLUMN "tags" DROP DEFAULT;

-- AlterTable
ALTER TABLE "supplier_performances" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "supplier_rfq_matches" ALTER COLUMN "matchedProductIds" DROP DEFAULT;

-- AlterTable
ALTER TABLE "supplier_service_areas" ALTER COLUMN "districts" DROP DEFAULT,
ALTER COLUMN "pincodes" DROP DEFAULT,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "supplier_warehouses" ALTER COLUMN "operatingZones" DROP DEFAULT,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "three_way_match_records" ALTER COLUMN "discrepancyReasons" DROP DEFAULT;

-- CreateTable
CREATE TABLE "policy_acceptances" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "policyType" "PolicyType" NOT NULL,
    "policyVersion" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptanceContext" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "policy_acceptances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "privacy_requests" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "requestType" "PrivacyRequestType" NOT NULL,
    "details" TEXT,
    "status" "PrivacyRequestStatus" NOT NULL DEFAULT 'PENDING',
    "resolvedAt" TIMESTAMP(3),
    "resolvedBy" TEXT,
    "internalNotes" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "privacy_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_payment_profiles" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "paymentProvider" TEXT NOT NULL DEFAULT 'RAZORPAY',
    "providerCustomerId" TEXT,
    "preferredPaymentMethod" "PaymentMethodType" NOT NULL DEFAULT 'UPI',
    "mandateStatus" "MandateStatus" NOT NULL DEFAULT 'NOT_CONFIGURED',
    "mandateReference" TEXT,
    "mandateMaxAmount" INTEGER DEFAULT 5000000,
    "mandateVpa" TEXT,
    "mandateBank" TEXT,
    "mandateCreatedAt" TIMESTAMP(3),
    "mandateApprovedAt" TIMESTAMP(3),
    "mandateRevokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_payment_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mission_activities" (
    "id" TEXT NOT NULL,
    "enquiryId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorRole" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mission_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_products" (
    "id" TEXT NOT NULL,
    "supplierProfileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "subcategory" TEXT,
    "description" TEXT,
    "brand" TEXT,
    "grade" TEXT,
    "standards" TEXT,
    "specifications" JSONB,
    "unit" TEXT NOT NULL,
    "indicativePrice" DOUBLE PRECISION,
    "moq" INTEGER,
    "availableQuantity" DOUBLE PRECISION,
    "hsnCode" TEXT,
    "gstRate" DOUBLE PRECISION,
    "images" TEXT[],
    "warehouses" JSONB,
    "deliveryLocations" JSONB,
    "metadata" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "business_documents" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "documentType" "BusinessDocumentType" NOT NULL,
    "documentNumber" TEXT,
    "fileName" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "fileSizeBytes" INTEGER,
    "mimeType" TEXT,
    "status" "BusinessVerificationStatus" NOT NULL DEFAULT 'SUBMITTED',
    "rejectionReason" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "business_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "business_audit_logs" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "details" TEXT,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "business_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MembershipPlan" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pricePaise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "billingInterval" "PlanBillingInterval" NOT NULL DEFAULT 'MONTHLY',
    "visitEntitlement" INTEGER NOT NULL,
    "allocationIntervalMonths" INTEGER NOT NULL,
    "visitsPerAllocation" INTEGER NOT NULL,
    "visitDurationMinutes" INTEGER NOT NULL DEFAULT 45,
    "bookingPriority" "PlanBookingPriority" NOT NULL DEFAULT 'STANDARD',
    "serviceCategories" TEXT[],
    "features" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MembershipPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HomeSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "currentPeriodStart" TIMESTAMP(3) NOT NULL,
    "currentPeriodEnd" TIMESTAMP(3) NOT NULL,
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "canceledAt" TIMESTAMP(3),
    "stripeSubscriptionId" TEXT,
    "razorpaySubscriptionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomeSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionPlanHistory" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "oldPlanId" TEXT,
    "newPlanId" TEXT NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,

    CONSTRAINT "SubscriptionPlanHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EntitlementLedger" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "EntitlementStatus" NOT NULL DEFAULT 'AVAILABLE',
    "allocatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "bookingId" TEXT,
    "restoredAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EntitlementLedger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Developer" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legalEntityName" TEXT,
    "brandName" TEXT,
    "reraPromoterId" TEXT,
    "website" TEXT,
    "corporateOfficeCity" TEXT DEFAULT 'Ahmedabad',
    "establishedYear" INTEGER,
    "totalCompletedProjects" INTEGER NOT NULL DEFAULT 0,
    "totalOngoingProjects" INTEGER NOT NULL DEFAULT 0,
    "verificationStatus" "EvidenceVerificationStatus" NOT NULL DEFAULT 'VERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Developer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Locality" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT 'Ahmedabad',
    "state" TEXT NOT NULL DEFAULT 'Gujarat',
    "zone" TEXT,
    "pincode" TEXT NOT NULL,
    "activeStatus" BOOLEAN NOT NULL DEFAULT true,
    "valuationReady" BOOLEAN NOT NULL DEFAULT false,
    "valuationEligibility" "ValuationEligibilityStatus" NOT NULL DEFAULT 'INSUFFICIENT_DATA',
    "evidenceScore" DOUBLE PRECISION,
    "avgPriceSqFt" DOUBLE PRECISION,
    "priceRangeMinSqFt" DOUBLE PRECISION,
    "priceRangeMaxSqFt" DOUBLE PRECISION,
    "grossRentalYield" DOUBLE PRECISION,
    "jantriRateSqFt" DOUBLE PRECISION,
    "coverageLevel" TEXT NOT NULL DEFAULT 'CORE_COVERAGE',
    "totalTransactions" INTEGER NOT NULL DEFAULT 0,
    "totalProjects" INTEGER NOT NULL DEFAULT 0,
    "description" TEXT,
    "parentLocalityId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Locality_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "developer" TEXT,
    "developerId" TEXT,
    "localityId" TEXT NOT NULL,
    "registeredAddress" TEXT,
    "district" TEXT DEFAULT 'Ahmedabad',
    "pincode" TEXT,
    "reraNumber" TEXT,
    "gujreraId" TEXT,
    "reraApprovalDate" TIMESTAMP(3),
    "registrationValidityDate" TIMESTAMP(3),
    "completionYear" INTEGER,
    "buildingType" TEXT,
    "projectType" TEXT DEFAULT 'RESIDENTIAL_APARTMENT',
    "totalTowers" INTEGER,
    "totalUnits" INTEGER,
    "carpetAreaRangeMin" DOUBLE PRECISION,
    "carpetAreaRangeMax" DOUBLE PRECISION,
    "priceRangeMinLakhs" DOUBLE PRECISION,
    "priceRangeMaxLakhs" DOUBLE PRECISION,
    "openSpaceRatioPercent" DOUBLE PRECISION,
    "possessionStatus" TEXT,
    "brochureUrl" TEXT,
    "officialWebsiteUrl" TEXT,
    "verificationBadge" TEXT NOT NULL DEFAULT 'OFFICIALLY_VERIFIED',
    "valuationEligibility" "ValuationEligibilityStatus" NOT NULL DEFAULT 'INSUFFICIENT_DATA',
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "lastCheckedDate" TIMESTAMP(3),
    "lastVerifiedDate" TIMESTAMP(3),
    "assetClassification" TEXT DEFAULT 'RESIDENTIAL',
    "publicationStatus" TEXT NOT NULL DEFAULT 'PUBLISHED',
    "quarantineReason" TEXT,
    "rejectionAuditRef" TEXT,
    "isPubliclyVisible" BOOLEAN NOT NULL DEFAULT true,
    "canonicalProjectId" TEXT,
    "mergedAt" TIMESTAMP(3),
    "mergeAuditLog" TEXT,
    "originalReraNumber" TEXT,
    "promoterLegalEntity" TEXT,
    "statutoryDocRef" TEXT,
    "reconciliationNotes" TEXT,
    "adminApprovalStatus" TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
    "adminApprovedAt" TIMESTAMP(3),
    "adminApprovedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entity_merge_logs" (
    "id" TEXT NOT NULL,
    "sourceProjectId" TEXT NOT NULL,
    "targetProjectId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "promoterMatch" TEXT,
    "reraMatch" TEXT,
    "approvedBy" TEXT NOT NULL,
    "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entity_merge_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Property" (
    "id" TEXT NOT NULL,
    "propertyType" "RealEstateType" NOT NULL DEFAULT 'APARTMENT',
    "subType" TEXT,
    "localityId" TEXT NOT NULL,
    "projectId" TEXT,
    "address" TEXT NOT NULL,
    "buildingName" TEXT,
    "unitNumber" TEXT,
    "floor" INTEGER,
    "totalFloors" INTEGER,
    "bhk" DOUBLE PRECISION NOT NULL,
    "carpetAreaSqFt" DOUBLE PRECISION NOT NULL,
    "builtUpAreaSqFt" DOUBLE PRECISION,
    "superBuiltUpAreaSqFt" DOUBLE PRECISION,
    "buildingAgeYears" INTEGER,
    "condition" "PropertyCondition",
    "furnishingStatus" "FurnishingStatus",
    "parkingSpaces" INTEGER NOT NULL DEFAULT 0,
    "amenitiesJson" JSONB,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Property_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DataSource" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sourceType" "DataSourceType" NOT NULL,
    "provenanceUrl" TEXT,
    "verificationProtocol" TEXT,
    "reliabilityScore" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "usagePermissions" TEXT,
    "officialDomain" TEXT,
    "sourceCategory" TEXT,
    "dataCategories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "accessMethod" TEXT,
    "permissionStatus" TEXT,
    "isApproved" BOOLEAN NOT NULL DEFAULT true,
    "collectionFrequency" TEXT,
    "lastCheckedAt" TIMESTAMP(3),
    "lastSuccessfulCollection" TIMESTAMP(3),
    "healthStatus" TEXT NOT NULL DEFAULT 'HEALTHY',
    "collectionErrors" TEXT,
    "lastVerifiedDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DataSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SourceDocument" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "documentType" "SourceDocumentType" NOT NULL DEFAULT 'OTHER',
    "fileUrl" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileSize" TEXT,
    "mimeType" TEXT,
    "checksumSha256" TEXT,
    "sourceId" TEXT NOT NULL,
    "localityId" TEXT,
    "projectId" TEXT,
    "verifiedStatus" "EvidenceVerificationStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "uploadedByUserId" TEXT,
    "verifiedByUserId" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SourceDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyTransaction" (
    "id" TEXT NOT NULL,
    "deedId" TEXT,
    "registrationDate" TIMESTAMP(3) NOT NULL,
    "collectionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "localityId" TEXT NOT NULL,
    "projectId" TEXT,
    "propertyId" TEXT,
    "propertyType" "RealEstateType" NOT NULL DEFAULT 'APARTMENT',
    "bhk" DOUBLE PRECISION NOT NULL,
    "carpetAreaSqFt" DOUBLE PRECISION NOT NULL,
    "builtUpAreaSqFt" DOUBLE PRECISION,
    "floor" INTEGER,
    "totalFloors" INTEGER,
    "transactedPriceLakhs" DOUBLE PRECISION NOT NULL,
    "totalPriceRupees" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "pricePerSqFtCarpet" DOUBLE PRECISION NOT NULL,
    "derivedRateSqFt" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "areaUnit" TEXT NOT NULL DEFAULT 'SQ_FT',
    "sourceReference" TEXT,
    "subRegistrarOffice" TEXT,
    "jantriRateLakhs" DOUBLE PRECISION,
    "sourceId" TEXT NOT NULL,
    "sourceDocumentId" TEXT,
    "verificationStatus" "EvidenceVerificationStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "flagReason" TEXT,
    "duplicateOfId" TEXT,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PropertyTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyListing" (
    "id" TEXT NOT NULL,
    "listingDate" TIMESTAMP(3) NOT NULL,
    "collectionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sourceUrl" TEXT,
    "sourceReference" TEXT,
    "localityId" TEXT NOT NULL,
    "projectId" TEXT,
    "propertyType" "RealEstateType" NOT NULL DEFAULT 'APARTMENT',
    "bhk" DOUBLE PRECISION NOT NULL,
    "carpetAreaSqFt" DOUBLE PRECISION NOT NULL,
    "askingPriceLakhs" DOUBLE PRECISION NOT NULL,
    "totalPriceRupees" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "pricePerSqFtCarpet" DOUBLE PRECISION NOT NULL,
    "derivedRateSqFt" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "areaUnit" TEXT NOT NULL DEFAULT 'SQ_FT',
    "sellerType" TEXT DEFAULT 'OWNER',
    "negotiationSpreadEstimate" DOUBLE PRECISION,
    "floor" INTEGER,
    "totalFloors" INTEGER,
    "sourceId" TEXT NOT NULL,
    "sourceDocumentId" TEXT,
    "verificationStatus" "EvidenceVerificationStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "listingStatus" TEXT NOT NULL DEFAULT 'ACTIVE',
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "flagReason" TEXT,
    "duplicateOfId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PropertyListing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JantriBenchmark" (
    "id" TEXT NOT NULL,
    "jantriEdition" TEXT NOT NULL DEFAULT '2024_25',
    "effectiveDate" TIMESTAMP(3) NOT NULL,
    "expiryDate" TIMESTAMP(3),
    "localityId" TEXT NOT NULL,
    "projectId" TEXT,
    "propertyId" TEXT,
    "tpSchemeNo" TEXT,
    "finalPlotNo" TEXT,
    "surveyNumber" TEXT,
    "subDistrict" TEXT DEFAULT 'Ahmedabad',
    "villageName" TEXT,
    "residentialLandRateSqMeter" DOUBLE PRECISION,
    "residentialApartmentRateSqFt" DOUBLE PRECISION NOT NULL,
    "commercialShopRateSqFt" DOUBLE PRECISION,
    "commercialOfficeRateSqFt" DOUBLE PRECISION,
    "industrialRateSqFt" DOUBLE PRECISION,
    "sourceId" TEXT NOT NULL,
    "sourceDocumentId" TEXT,
    "sourceReference" TEXT,
    "verificationStatus" "EvidenceVerificationStatus" NOT NULL DEFAULT 'VERIFIED',
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JantriBenchmark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceAuditLog" (
    "id" TEXT NOT NULL,
    "entityType" "EvidenceEntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" "EvidenceAuditAction" NOT NULL,
    "previousStateJson" JSONB,
    "newStateJson" JSONB,
    "changeSummary" TEXT,
    "reason" TEXT,
    "performedByUserId" TEXT NOT NULL,
    "performedByEmail" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "transactionId" TEXT,
    "listingId" TEXT,
    "jantriId" TEXT,

    CONSTRAINT "EvidenceAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DataCoverageAudit" (
    "id" TEXT NOT NULL,
    "localityId" TEXT NOT NULL,
    "projectId" TEXT,
    "assessmentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totalRecordsCount" INTEGER NOT NULL DEFAULT 0,
    "verifiedTransactionsCount" INTEGER NOT NULL DEFAULT 0,
    "pendingTransactionsCount" INTEGER NOT NULL DEFAULT 0,
    "verifiedListingsCount" INTEGER NOT NULL DEFAULT 0,
    "pendingListingsCount" INTEGER NOT NULL DEFAULT 0,
    "verifiedJantriBenchmarksCount" INTEGER NOT NULL DEFAULT 0,
    "sourceQualityScore" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "earliestEvidenceDate" TIMESTAMP(3),
    "latestEvidenceDate" TIMESTAMP(3),
    "evidenceGaps" JSONB NOT NULL,
    "valuationEligibility" "ValuationEligibilityStatus" NOT NULL DEFAULT 'INSUFFICIENT_DATA',
    "eligibilityReason" TEXT NOT NULL,
    "assessedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DataCoverageAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_configurations" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "bhk" DOUBLE PRECISION NOT NULL,
    "typology" TEXT NOT NULL,
    "carpetAreaSqFt" DOUBLE PRECISION NOT NULL,
    "carpetAreaMinSqFt" DOUBLE PRECISION,
    "carpetAreaMaxSqFt" DOUBLE PRECISION,
    "superBuiltUpAreaSqFt" DOUBLE PRECISION,
    "totalUnitsInConfig" INTEGER,
    "bathroomsCount" INTEGER,
    "balconyCount" INTEGER,
    "indicativePriceMinLakhs" DOUBLE PRECISION,
    "indicativePriceMaxLakhs" DOUBLE PRECISION,
    "provenanceDocId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_configurations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_specifications" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "featureName" TEXT NOT NULL,
    "specificationDetails" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL DEFAULT 'OFFICIAL_RERA_FILING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_specifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_amenities" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amenityName" TEXT NOT NULL,
    "isVerifiedInRera" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_amenities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_construction_progress" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "reportingQuarter" TEXT NOT NULL,
    "asOfDate" TIMESTAMP(3) NOT NULL,
    "overallPercentage" DOUBLE PRECISION NOT NULL,
    "structuralCompletionPct" DOUBLE PRECISION,
    "brickworkCompletionPct" DOUBLE PRECISION,
    "internalFinishingPct" DOUBLE PRECISION,
    "externalFinishingPct" DOUBLE PRECISION,
    "mepCompletionPct" DOUBLE PRECISION,
    "occupancyCertificateStatus" TEXT,
    "sourceDocumentId" TEXT,
    "inspectorNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_construction_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_regulatory_events" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "eventDate" TIMESTAMP(3) NOT NULL,
    "regulatoryAuthority" TEXT NOT NULL DEFAULT 'GUJRERA',
    "orderNumber" TEXT,
    "description" TEXT NOT NULL,
    "orderDocumentUrl" TEXT,
    "impactAssessment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_regulatory_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_historical_snapshots" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "snapshotDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sourceId" TEXT,
    "changeType" TEXT NOT NULL,
    "changedFields" TEXT[],
    "previousDataJson" JSONB,
    "newDataJson" JSONB NOT NULL,
    "reason" TEXT,

    CONSTRAINT "project_historical_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_candidates" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "externalReferenceId" TEXT,
    "rawProjectName" TEXT NOT NULL,
    "rawDeveloperName" TEXT,
    "rawLocalityName" TEXT,
    "rawDistrictName" TEXT,
    "rawReraNumber" TEXT,
    "rawDataJson" JSONB NOT NULL,
    "duplicateOfProjectId" TEXT,
    "matchConfidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reviewStatus" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewerNotes" TEXT,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_jobs" (
    "id" TEXT NOT NULL,
    "jobType" TEXT NOT NULL,
    "sourceCode" TEXT,
    "localitySlug" TEXT,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "totalItemsDiscovered" INTEGER NOT NULL DEFAULT 0,
    "totalItemsIngested" INTEGER NOT NULL DEFAULT 0,
    "totalDuplicatesDetected" INTEGER NOT NULL DEFAULT 0,
    "totalErrors" INTEGER NOT NULL DEFAULT 0,
    "logs" JSONB,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collection_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RentalObservation" (
    "id" TEXT NOT NULL,
    "observationDate" TIMESTAMP(3) NOT NULL,
    "localityId" TEXT NOT NULL,
    "projectId" TEXT,
    "propertyType" "RealEstateType" NOT NULL DEFAULT 'APARTMENT',
    "bhk" DOUBLE PRECISION NOT NULL,
    "carpetAreaSqFt" DOUBLE PRECISION NOT NULL,
    "monthlyRentRupees" DOUBLE PRECISION NOT NULL,
    "grossYieldPercent" DOUBLE PRECISION NOT NULL,
    "sourceId" TEXT NOT NULL,
    "verificationStatus" "EvidenceVerificationStatus" NOT NULL DEFAULT 'VERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RentalObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ValuationPricingConfig" (
    "id" TEXT NOT NULL,
    "reportType" TEXT NOT NULL DEFAULT 'RESIDENTIAL_STANDARD',
    "name" TEXT NOT NULL,
    "description" TEXT,
    "priceRupees" INTEGER NOT NULL,
    "discountedPriceRupees" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "gstPercent" DOUBLE PRECISION NOT NULL DEFAULT 18.0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "featuresJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ValuationPricingConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ValuationMethodologyVersion" (
    "id" TEXT NOT NULL,
    "versionNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "parametersJson" JSONB NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveTo" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ValuationMethodologyVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Valuation" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "methodologyVersionId" TEXT,
    "methodologyVersion" TEXT NOT NULL DEFAULT 'v1.0.0',
    "estimatedValueMinLakhs" DOUBLE PRECISION NOT NULL,
    "estimatedValueMaxLakhs" DOUBLE PRECISION NOT NULL,
    "estimatedMidpointLakhs" DOUBLE PRECISION NOT NULL,
    "pricePerSqFtCarpet" DOUBLE PRECISION NOT NULL,
    "jantriBenchmarkLakhs" DOUBLE PRECISION,
    "marketTrendPercent" DOUBLE PRECISION,
    "confidenceScore" DOUBLE PRECISION NOT NULL,
    "confidenceLevel" "ValuationConfidenceLevel" NOT NULL DEFAULT 'HIGH',
    "confidenceRationale" TEXT,
    "eligibleCompsCount" INTEGER NOT NULL DEFAULT 0,
    "calculationDetailsJson" JSONB,
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "isManualReviewApproved" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Valuation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ValuationEvidence" (
    "id" TEXT NOT NULL,
    "valuationId" TEXT NOT NULL,
    "evidenceType" "ComparableEvidenceType" NOT NULL,
    "transactionId" TEXT,
    "listingId" TEXT,
    "rentalId" TEXT,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "baselineRateSqFt" DOUBLE PRECISION NOT NULL,
    "adjustedRateSqFt" DOUBLE PRECISION NOT NULL,
    "adjustmentDetailsJson" JSONB,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ValuationEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComparableMatch" (
    "id" TEXT NOT NULL,
    "valuationId" TEXT NOT NULL,
    "transactionId" TEXT,
    "listingId" TEXT,
    "matchScore" DOUBLE PRECISION NOT NULL,
    "matchType" TEXT NOT NULL,
    "selectionRationale" TEXT NOT NULL,
    "distanceMeters" DOUBLE PRECISION,
    "carpetAreaDiffPercent" DOUBLE PRECISION,
    "floorAdjustmentPercent" DOUBLE PRECISION,
    "ageAdjustmentPercent" DOUBLE PRECISION,
    "conditionAdjustmentPercent" DOUBLE PRECISION,
    "netAdjustmentPercent" DOUBLE PRECISION,
    "excluded" BOOLEAN NOT NULL DEFAULT false,
    "exclusionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ComparableMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ValuationReport" (
    "id" TEXT NOT NULL,
    "valuationId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "reportReference" TEXT NOT NULL,
    "pdfUrl" TEXT,
    "pdfStorageKey" TEXT,
    "status" "ValuationReportStatus" NOT NULL DEFAULT 'READY',
    "checksum" TEXT,
    "reportDataJson" JSONB,
    "downloadedCount" INTEGER NOT NULL DEFAULT 0,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "ValuationReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "policy_acceptances_userId_idx" ON "policy_acceptances"("userId");

-- CreateIndex
CREATE INDEX "policy_acceptances_policyType_policyVersion_idx" ON "policy_acceptances"("policyType", "policyVersion");

-- CreateIndex
CREATE INDEX "privacy_requests_email_idx" ON "privacy_requests"("email");

-- CreateIndex
CREATE INDEX "privacy_requests_userId_idx" ON "privacy_requests"("userId");

-- CreateIndex
CREATE INDEX "privacy_requests_status_idx" ON "privacy_requests"("status");

-- CreateIndex
CREATE UNIQUE INDEX "customer_payment_profiles_customerId_key" ON "customer_payment_profiles"("customerId");

-- CreateIndex
CREATE INDEX "customer_payment_profiles_customerId_idx" ON "customer_payment_profiles"("customerId");

-- CreateIndex
CREATE INDEX "customer_payment_profiles_mandateStatus_idx" ON "customer_payment_profiles"("mandateStatus");

-- CreateIndex
CREATE INDEX "mission_activities_enquiryId_createdAt_idx" ON "mission_activities"("enquiryId", "createdAt");

-- CreateIndex
CREATE INDEX "supplier_products_supplierProfileId_idx" ON "supplier_products"("supplierProfileId");

-- CreateIndex
CREATE INDEX "supplier_products_category_idx" ON "supplier_products"("category");

-- CreateIndex
CREATE INDEX "supplier_products_brand_idx" ON "supplier_products"("brand");

-- CreateIndex
CREATE INDEX "business_documents_businessId_idx" ON "business_documents"("businessId");

-- CreateIndex
CREATE INDEX "business_documents_documentType_status_idx" ON "business_documents"("documentType", "status");

-- CreateIndex
CREATE INDEX "business_audit_logs_businessId_createdAt_idx" ON "business_audit_logs"("businessId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "HomeSubscription_stripeSubscriptionId_key" ON "HomeSubscription"("stripeSubscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "HomeSubscription_razorpaySubscriptionId_key" ON "HomeSubscription"("razorpaySubscriptionId");

-- CreateIndex
CREATE INDEX "HomeSubscription_userId_idx" ON "HomeSubscription"("userId");

-- CreateIndex
CREATE INDEX "HomeSubscription_planId_idx" ON "HomeSubscription"("planId");

-- CreateIndex
CREATE INDEX "HomeSubscription_status_idx" ON "HomeSubscription"("status");

-- CreateIndex
CREATE INDEX "SubscriptionPlanHistory_subscriptionId_idx" ON "SubscriptionPlanHistory"("subscriptionId");

-- CreateIndex
CREATE INDEX "EntitlementLedger_subscriptionId_idx" ON "EntitlementLedger"("subscriptionId");

-- CreateIndex
CREATE INDEX "EntitlementLedger_userId_idx" ON "EntitlementLedger"("userId");

-- CreateIndex
CREATE INDEX "EntitlementLedger_status_idx" ON "EntitlementLedger"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Developer_slug_key" ON "Developer"("slug");

-- CreateIndex
CREATE INDEX "Developer_slug_idx" ON "Developer"("slug");

-- CreateIndex
CREATE INDEX "Developer_name_idx" ON "Developer"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Locality_slug_key" ON "Locality"("slug");

-- CreateIndex
CREATE INDEX "Locality_slug_idx" ON "Locality"("slug");

-- CreateIndex
CREATE INDEX "Locality_city_activeStatus_idx" ON "Locality"("city", "activeStatus");

-- CreateIndex
CREATE INDEX "Locality_valuationReady_idx" ON "Locality"("valuationReady");

-- CreateIndex
CREATE INDEX "Locality_valuationEligibility_idx" ON "Locality"("valuationEligibility");

-- CreateIndex
CREATE UNIQUE INDEX "Project_slug_key" ON "Project"("slug");

-- CreateIndex
CREATE INDEX "Project_localityId_idx" ON "Project"("localityId");

-- CreateIndex
CREATE INDEX "Project_developerId_idx" ON "Project"("developerId");

-- CreateIndex
CREATE INDEX "Project_slug_idx" ON "Project"("slug");

-- CreateIndex
CREATE INDEX "Project_reraNumber_idx" ON "Project"("reraNumber");

-- CreateIndex
CREATE INDEX "Project_district_idx" ON "Project"("district");

-- CreateIndex
CREATE INDEX "Project_valuationEligibility_idx" ON "Project"("valuationEligibility");

-- CreateIndex
CREATE INDEX "Project_publicationStatus_idx" ON "Project"("publicationStatus");

-- CreateIndex
CREATE INDEX "Project_isPubliclyVisible_idx" ON "Project"("isPubliclyVisible");

-- CreateIndex
CREATE INDEX "Project_assetClassification_idx" ON "Project"("assetClassification");

-- CreateIndex
CREATE INDEX "Project_canonicalProjectId_idx" ON "Project"("canonicalProjectId");

-- CreateIndex
CREATE INDEX "entity_merge_logs_sourceProjectId_idx" ON "entity_merge_logs"("sourceProjectId");

-- CreateIndex
CREATE INDEX "entity_merge_logs_targetProjectId_idx" ON "entity_merge_logs"("targetProjectId");

-- CreateIndex
CREATE INDEX "Property_localityId_idx" ON "Property"("localityId");

-- CreateIndex
CREATE INDEX "Property_projectId_idx" ON "Property"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "DataSource_code_key" ON "DataSource"("code");

-- CreateIndex
CREATE INDEX "DataSource_code_idx" ON "DataSource"("code");

-- CreateIndex
CREATE INDEX "DataSource_sourceType_idx" ON "DataSource"("sourceType");

-- CreateIndex
CREATE INDEX "SourceDocument_sourceId_idx" ON "SourceDocument"("sourceId");

-- CreateIndex
CREATE INDEX "SourceDocument_localityId_idx" ON "SourceDocument"("localityId");

-- CreateIndex
CREATE INDEX "SourceDocument_projectId_idx" ON "SourceDocument"("projectId");

-- CreateIndex
CREATE INDEX "SourceDocument_documentType_idx" ON "SourceDocument"("documentType");

-- CreateIndex
CREATE INDEX "PropertyTransaction_localityId_idx" ON "PropertyTransaction"("localityId");

-- CreateIndex
CREATE INDEX "PropertyTransaction_projectId_idx" ON "PropertyTransaction"("projectId");

-- CreateIndex
CREATE INDEX "PropertyTransaction_registrationDate_idx" ON "PropertyTransaction"("registrationDate");

-- CreateIndex
CREATE INDEX "PropertyTransaction_carpetAreaSqFt_idx" ON "PropertyTransaction"("carpetAreaSqFt");

-- CreateIndex
CREATE INDEX "PropertyTransaction_verificationStatus_idx" ON "PropertyTransaction"("verificationStatus");

-- CreateIndex
CREATE INDEX "PropertyTransaction_duplicateOfId_idx" ON "PropertyTransaction"("duplicateOfId");

-- CreateIndex
CREATE INDEX "PropertyListing_localityId_idx" ON "PropertyListing"("localityId");

-- CreateIndex
CREATE INDEX "PropertyListing_projectId_idx" ON "PropertyListing"("projectId");

-- CreateIndex
CREATE INDEX "PropertyListing_listingDate_idx" ON "PropertyListing"("listingDate");

-- CreateIndex
CREATE INDEX "PropertyListing_verificationStatus_idx" ON "PropertyListing"("verificationStatus");

-- CreateIndex
CREATE INDEX "PropertyListing_duplicateOfId_idx" ON "PropertyListing"("duplicateOfId");

-- CreateIndex
CREATE INDEX "JantriBenchmark_localityId_jantriEdition_idx" ON "JantriBenchmark"("localityId", "jantriEdition");

-- CreateIndex
CREATE INDEX "JantriBenchmark_tpSchemeNo_finalPlotNo_idx" ON "JantriBenchmark"("tpSchemeNo", "finalPlotNo");

-- CreateIndex
CREATE INDEX "JantriBenchmark_verificationStatus_idx" ON "JantriBenchmark"("verificationStatus");

-- CreateIndex
CREATE INDEX "EvidenceAuditLog_entityType_entityId_idx" ON "EvidenceAuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "EvidenceAuditLog_action_idx" ON "EvidenceAuditLog"("action");

-- CreateIndex
CREATE INDEX "EvidenceAuditLog_performedByUserId_idx" ON "EvidenceAuditLog"("performedByUserId");

-- CreateIndex
CREATE INDEX "EvidenceAuditLog_createdAt_idx" ON "EvidenceAuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "DataCoverageAudit_localityId_idx" ON "DataCoverageAudit"("localityId");

-- CreateIndex
CREATE INDEX "DataCoverageAudit_projectId_idx" ON "DataCoverageAudit"("projectId");

-- CreateIndex
CREATE INDEX "DataCoverageAudit_valuationEligibility_idx" ON "DataCoverageAudit"("valuationEligibility");

-- CreateIndex
CREATE INDEX "DataCoverageAudit_assessmentDate_idx" ON "DataCoverageAudit"("assessmentDate");

-- CreateIndex
CREATE INDEX "project_configurations_projectId_idx" ON "project_configurations"("projectId");

-- CreateIndex
CREATE INDEX "project_configurations_bhk_idx" ON "project_configurations"("bhk");

-- CreateIndex
CREATE INDEX "project_specifications_projectId_idx" ON "project_specifications"("projectId");

-- CreateIndex
CREATE INDEX "project_specifications_category_idx" ON "project_specifications"("category");

-- CreateIndex
CREATE INDEX "project_amenities_projectId_idx" ON "project_amenities"("projectId");

-- CreateIndex
CREATE INDEX "project_construction_progress_projectId_idx" ON "project_construction_progress"("projectId");

-- CreateIndex
CREATE INDEX "project_construction_progress_asOfDate_idx" ON "project_construction_progress"("asOfDate");

-- CreateIndex
CREATE INDEX "project_regulatory_events_projectId_idx" ON "project_regulatory_events"("projectId");

-- CreateIndex
CREATE INDEX "project_regulatory_events_eventDate_idx" ON "project_regulatory_events"("eventDate");

-- CreateIndex
CREATE INDEX "project_historical_snapshots_projectId_idx" ON "project_historical_snapshots"("projectId");

-- CreateIndex
CREATE INDEX "project_historical_snapshots_snapshotDate_idx" ON "project_historical_snapshots"("snapshotDate");

-- CreateIndex
CREATE INDEX "project_candidates_sourceId_idx" ON "project_candidates"("sourceId");

-- CreateIndex
CREATE INDEX "project_candidates_rawReraNumber_idx" ON "project_candidates"("rawReraNumber");

-- CreateIndex
CREATE INDEX "project_candidates_reviewStatus_idx" ON "project_candidates"("reviewStatus");

-- CreateIndex
CREATE INDEX "project_candidates_duplicateOfProjectId_idx" ON "project_candidates"("duplicateOfProjectId");

-- CreateIndex
CREATE INDEX "collection_jobs_jobType_idx" ON "collection_jobs"("jobType");

-- CreateIndex
CREATE INDEX "collection_jobs_status_idx" ON "collection_jobs"("status");

-- CreateIndex
CREATE INDEX "collection_jobs_createdAt_idx" ON "collection_jobs"("createdAt");

-- CreateIndex
CREATE INDEX "RentalObservation_localityId_idx" ON "RentalObservation"("localityId");

-- CreateIndex
CREATE INDEX "RentalObservation_observationDate_idx" ON "RentalObservation"("observationDate");

-- CreateIndex
CREATE UNIQUE INDEX "ValuationPricingConfig_reportType_key" ON "ValuationPricingConfig"("reportType");

-- CreateIndex
CREATE INDEX "ValuationPricingConfig_reportType_active_idx" ON "ValuationPricingConfig"("reportType", "active");

-- CreateIndex
CREATE UNIQUE INDEX "ValuationMethodologyVersion_versionNumber_key" ON "ValuationMethodologyVersion"("versionNumber");

-- CreateIndex
CREATE INDEX "ValuationMethodologyVersion_versionNumber_idx" ON "ValuationMethodologyVersion"("versionNumber");

-- CreateIndex
CREATE INDEX "ValuationMethodologyVersion_active_idx" ON "ValuationMethodologyVersion"("active");

-- CreateIndex
CREATE UNIQUE INDEX "Valuation_requestId_key" ON "Valuation"("requestId");

-- CreateIndex
CREATE INDEX "Valuation_requestId_idx" ON "Valuation"("requestId");

-- CreateIndex
CREATE INDEX "Valuation_calculatedAt_idx" ON "Valuation"("calculatedAt");

-- CreateIndex
CREATE INDEX "ValuationEvidence_valuationId_idx" ON "ValuationEvidence"("valuationId");

-- CreateIndex
CREATE INDEX "ValuationEvidence_evidenceType_idx" ON "ValuationEvidence"("evidenceType");

-- CreateIndex
CREATE INDEX "ComparableMatch_valuationId_idx" ON "ComparableMatch"("valuationId");

-- CreateIndex
CREATE INDEX "ComparableMatch_matchScore_idx" ON "ComparableMatch"("matchScore");

-- CreateIndex
CREATE UNIQUE INDEX "ValuationReport_valuationId_key" ON "ValuationReport"("valuationId");

-- CreateIndex
CREATE UNIQUE INDEX "ValuationReport_requestId_key" ON "ValuationReport"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "ValuationReport_reportReference_key" ON "ValuationReport"("reportReference");

-- CreateIndex
CREATE INDEX "ValuationReport_valuationId_idx" ON "ValuationReport"("valuationId");

-- CreateIndex
CREATE INDEX "ValuationReport_requestId_idx" ON "ValuationReport"("requestId");

-- CreateIndex
CREATE INDEX "ValuationReport_reportReference_idx" ON "ValuationReport"("reportReference");

-- CreateIndex
CREATE UNIQUE INDEX "ValuationPayment_requestId_key" ON "ValuationPayment"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "ValuationPayment_idempotencyKey_key" ON "ValuationPayment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ValuationPayment_requestId_idx" ON "ValuationPayment"("requestId");

-- CreateIndex
CREATE INDEX "ValuationPayment_userId_idx" ON "ValuationPayment"("userId");

-- CreateIndex
CREATE INDEX "ValuationPayment_orderId_idx" ON "ValuationPayment"("orderId");

-- CreateIndex
CREATE INDEX "ValuationPayment_status_idx" ON "ValuationPayment"("status");

-- CreateIndex
CREATE INDEX "ValuationPayment_idempotencyKey_idx" ON "ValuationPayment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ValuationRefund_paymentId_idx" ON "ValuationRefund"("paymentId");

-- CreateIndex
CREATE INDEX "ValuationRefund_status_idx" ON "ValuationRefund"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ValuationRequest_referenceNo_key" ON "ValuationRequest"("referenceNo");

-- CreateIndex
CREATE INDEX "ValuationRequest_userId_idx" ON "ValuationRequest"("userId");

-- CreateIndex
CREATE INDEX "ValuationRequest_status_idx" ON "ValuationRequest"("status");

-- CreateIndex
CREATE INDEX "ValuationRequest_referenceNo_idx" ON "ValuationRequest"("referenceNo");

-- CreateIndex
CREATE INDEX "ValuationRequest_localityId_idx" ON "ValuationRequest"("localityId");

-- CreateIndex
CREATE INDEX "businesses_platformRole_verificationStatus_idx" ON "businesses"("platformRole", "verificationStatus");

-- CreateIndex
CREATE UNIQUE INDEX "buyer_profiles_businessId_key" ON "buyer_profiles"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "consolidation_opportunities_opportunityCode_key" ON "consolidation_opportunities"("opportunityCode");

-- CreateIndex
CREATE INDEX "customer_enquiries_isMission_missionStage_idx" ON "customer_enquiries"("isMission", "missionStage");

-- CreateIndex
CREATE INDEX "payments_taskId_idx" ON "payments"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_profiles_businessId_key" ON "supplier_profiles"("businessId");

-- AddForeignKey
ALTER TABLE "policy_acceptances" ADD CONSTRAINT "policy_acceptances_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "privacy_requests" ADD CONSTRAINT "privacy_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_payment_profiles" ADD CONSTRAINT "customer_payment_profiles_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "orchestrated_tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_primaryCategoryId_fkey" FOREIGN KEY ("primaryCategoryId") REFERENCES "marketplace_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mission_activities" ADD CONSTRAINT "mission_activities_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "customer_enquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buyer_profiles" ADD CONSTRAINT "buyer_profiles_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_profiles" ADD CONSTRAINT "supplier_profiles_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_products" ADD CONSTRAINT "supplier_products_supplierProfileId_fkey" FOREIGN KEY ("supplierProfileId") REFERENCES "supplier_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_documents" ADD CONSTRAINT "business_documents_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_audit_logs" ADD CONSTRAINT "business_audit_logs_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeSubscription" ADD CONSTRAINT "HomeSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeSubscription" ADD CONSTRAINT "HomeSubscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "MembershipPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionPlanHistory" ADD CONSTRAINT "SubscriptionPlanHistory_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "HomeSubscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionPlanHistory" ADD CONSTRAINT "SubscriptionPlanHistory_newPlanId_fkey" FOREIGN KEY ("newPlanId") REFERENCES "MembershipPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntitlementLedger" ADD CONSTRAINT "EntitlementLedger_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "HomeSubscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntitlementLedger" ADD CONSTRAINT "EntitlementLedger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Locality" ADD CONSTRAINT "Locality_parentLocalityId_fkey" FOREIGN KEY ("parentLocalityId") REFERENCES "Locality"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_canonicalProjectId_fkey" FOREIGN KEY ("canonicalProjectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_developerId_fkey" FOREIGN KEY ("developerId") REFERENCES "Developer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_localityId_fkey" FOREIGN KEY ("localityId") REFERENCES "Locality"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_localityId_fkey" FOREIGN KEY ("localityId") REFERENCES "Locality"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceDocument" ADD CONSTRAINT "SourceDocument_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "DataSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceDocument" ADD CONSTRAINT "SourceDocument_localityId_fkey" FOREIGN KEY ("localityId") REFERENCES "Locality"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceDocument" ADD CONSTRAINT "SourceDocument_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyTransaction" ADD CONSTRAINT "PropertyTransaction_localityId_fkey" FOREIGN KEY ("localityId") REFERENCES "Locality"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyTransaction" ADD CONSTRAINT "PropertyTransaction_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyTransaction" ADD CONSTRAINT "PropertyTransaction_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyTransaction" ADD CONSTRAINT "PropertyTransaction_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "DataSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyTransaction" ADD CONSTRAINT "PropertyTransaction_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyTransaction" ADD CONSTRAINT "PropertyTransaction_duplicateOfId_fkey" FOREIGN KEY ("duplicateOfId") REFERENCES "PropertyTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyListing" ADD CONSTRAINT "PropertyListing_localityId_fkey" FOREIGN KEY ("localityId") REFERENCES "Locality"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyListing" ADD CONSTRAINT "PropertyListing_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyListing" ADD CONSTRAINT "PropertyListing_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "DataSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyListing" ADD CONSTRAINT "PropertyListing_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyListing" ADD CONSTRAINT "PropertyListing_duplicateOfId_fkey" FOREIGN KEY ("duplicateOfId") REFERENCES "PropertyListing"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JantriBenchmark" ADD CONSTRAINT "JantriBenchmark_localityId_fkey" FOREIGN KEY ("localityId") REFERENCES "Locality"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JantriBenchmark" ADD CONSTRAINT "JantriBenchmark_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JantriBenchmark" ADD CONSTRAINT "JantriBenchmark_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JantriBenchmark" ADD CONSTRAINT "JantriBenchmark_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "DataSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JantriBenchmark" ADD CONSTRAINT "JantriBenchmark_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceAuditLog" ADD CONSTRAINT "EvidenceAuditLog_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "PropertyTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceAuditLog" ADD CONSTRAINT "EvidenceAuditLog_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "PropertyListing"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceAuditLog" ADD CONSTRAINT "EvidenceAuditLog_jantriId_fkey" FOREIGN KEY ("jantriId") REFERENCES "JantriBenchmark"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataCoverageAudit" ADD CONSTRAINT "DataCoverageAudit_localityId_fkey" FOREIGN KEY ("localityId") REFERENCES "Locality"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataCoverageAudit" ADD CONSTRAINT "DataCoverageAudit_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_configurations" ADD CONSTRAINT "project_configurations_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_specifications" ADD CONSTRAINT "project_specifications_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_amenities" ADD CONSTRAINT "project_amenities_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_construction_progress" ADD CONSTRAINT "project_construction_progress_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_construction_progress" ADD CONSTRAINT "project_construction_progress_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_regulatory_events" ADD CONSTRAINT "project_regulatory_events_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_historical_snapshots" ADD CONSTRAINT "project_historical_snapshots_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_candidates" ADD CONSTRAINT "project_candidates_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "DataSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_candidates" ADD CONSTRAINT "project_candidates_duplicateOfProjectId_fkey" FOREIGN KEY ("duplicateOfProjectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalObservation" ADD CONSTRAINT "RentalObservation_localityId_fkey" FOREIGN KEY ("localityId") REFERENCES "Locality"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalObservation" ADD CONSTRAINT "RentalObservation_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "DataSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationRequest" ADD CONSTRAINT "ValuationRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationRequest" ADD CONSTRAINT "ValuationRequest_localityId_fkey" FOREIGN KEY ("localityId") REFERENCES "Locality"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationRequest" ADD CONSTRAINT "ValuationRequest_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Valuation" ADD CONSTRAINT "Valuation_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ValuationRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Valuation" ADD CONSTRAINT "Valuation_methodologyVersionId_fkey" FOREIGN KEY ("methodologyVersionId") REFERENCES "ValuationMethodologyVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationEvidence" ADD CONSTRAINT "ValuationEvidence_valuationId_fkey" FOREIGN KEY ("valuationId") REFERENCES "Valuation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationEvidence" ADD CONSTRAINT "ValuationEvidence_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "PropertyTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationEvidence" ADD CONSTRAINT "ValuationEvidence_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "PropertyListing"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationEvidence" ADD CONSTRAINT "ValuationEvidence_rentalId_fkey" FOREIGN KEY ("rentalId") REFERENCES "RentalObservation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComparableMatch" ADD CONSTRAINT "ComparableMatch_valuationId_fkey" FOREIGN KEY ("valuationId") REFERENCES "Valuation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComparableMatch" ADD CONSTRAINT "ComparableMatch_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "PropertyTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComparableMatch" ADD CONSTRAINT "ComparableMatch_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "PropertyListing"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationPayment" ADD CONSTRAINT "ValuationPayment_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ValuationRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationPayment" ADD CONSTRAINT "ValuationPayment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationRefund" ADD CONSTRAINT "ValuationRefund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "ValuationPayment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationReport" ADD CONSTRAINT "ValuationReport_valuationId_fkey" FOREIGN KEY ("valuationId") REFERENCES "Valuation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValuationReport" ADD CONSTRAINT "ValuationReport_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ValuationRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_entity_links" ADD CONSTRAINT "risk_entity_links_investigationId_fkey" FOREIGN KEY ("investigationId") REFERENCES "risk_investigations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_documents" ADD CONSTRAINT "risk_documents_investigationId_fkey" FOREIGN KEY ("investigationId") REFERENCES "risk_investigations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_title_records" ADD CONSTRAINT "risk_title_records_investigationId_fkey" FOREIGN KEY ("investigationId") REFERENCES "risk_investigations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_litigation_cases" ADD CONSTRAINT "risk_litigation_cases_investigationId_fkey" FOREIGN KEY ("investigationId") REFERENCES "risk_investigations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_rera_financial_periods" ADD CONSTRAINT "risk_rera_financial_periods_investigationId_fkey" FOREIGN KEY ("investigationId") REFERENCES "risk_investigations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_findings" ADD CONSTRAINT "risk_findings_investigationId_fkey" FOREIGN KEY ("investigationId") REFERENCES "risk_investigations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_score_snapshots" ADD CONSTRAINT "risk_score_snapshots_investigationId_fkey" FOREIGN KEY ("investigationId") REFERENCES "risk_investigations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_monitoring_subscriptions" ADD CONSTRAINT "risk_monitoring_subscriptions_investigationId_fkey" FOREIGN KEY ("investigationId") REFERENCES "risk_investigations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_audit_trails" ADD CONSTRAINT "risk_audit_trails_investigationId_fkey" FOREIGN KEY ("investigationId") REFERENCES "risk_investigations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "avm_training_records_priceType_verificationStatus_licensingStat" RENAME TO "avm_training_records_priceType_verificationStatus_licensing_idx";

-- RenameIndex
ALTER INDEX "procurement_automation_executions_organisationId_workflowType_s" RENAME TO "procurement_automation_executions_organisationId_workflowTy_idx";

-- RenameIndex
ALTER INDEX "project_inventory_records_organisationId_projectId_materialCate" RENAME TO "project_inventory_records_organisationId_projectId_material_key";

-- RenameIndex
ALTER INDEX "real_estate_market_observations_locality_segment_observationDat" RENAME TO "real_estate_market_observations_locality_segment_observatio_idx";

-- RenameIndex
ALTER INDEX "supplier_reliability_snapshots_organisationId_supplierBusinessI" RENAME TO "supplier_reliability_snapshots_organisationId_supplierBusin_idx";

-- RenameIndex
ALTER INDEX "three_way_match_records_organisationId_purchaseOrderId_invoiceN" RENAME TO "three_way_match_records_organisationId_purchaseOrderId_invo_key";


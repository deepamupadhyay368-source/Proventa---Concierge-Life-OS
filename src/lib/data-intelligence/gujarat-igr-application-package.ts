/**
 * PROVENTA — Stage 4C Workstream C: Formal Gujarat IGR / gARVI Government &
 * Licensed Data-Access Application Specification (v1.0.0).
 *
 * Documents the exact legal, technical, privacy (DPDP Act 2023), retention,
 * and provenance prerequisites required to acquire verified registered
 * property transaction records lawfully — without CAPTCHA bypass or synthetic
 * fabrication.
 */

export interface IgrLicensingApplicationPackage {
  packageVersion: string;
  targetAuthority: string;
  secondaryChannel: string;
  applicationStatus: 'READY_FOR_SUBMISSION_AWAITING_AUTHORISATION';
  requestedGeographicScope: string[];
  requestedAssetClasses: string[];
  requestedFields: string[];
  explicitlyExcludedPiiFields: string[];
  privacyAndRetentionControls: string[];
  licensingConstraints: string[];
  mandatoryIngestionControls: {
    nineStageResearchPipelineRequired: true;
    humanReviewerApprovalRequired: true;
    syntheticRecordsProhibited: true;
    captchaBypassProhibited: true;
    jantriAndListingsSeparatedFromGroundTruth: true;
  };
}

export const GUJARAT_IGR_APPLICATION_PACKAGE: IgrLicensingApplicationPackage = {
  packageVersion: 'PROVENTA-IGR-APP-1.0.0',
  targetAuthority:
    'Office of the Inspector General of Registration & Superintendent of Stamps, Revenue Department, Government of Gujarat (gARVI / NIC Gujarat)',
  secondaryChannel:
    'Licensed Indian real-estate registration data aggregator with verifiable downstream ML-training and analytical sub-licensing rights',
  applicationStatus: 'READY_FOR_SUBMISSION_AWAITING_AUTHORISATION',
  requestedGeographicScope: [
    'Ahmedabad District (City, West, East, Daskroi, Sanand, Bopal/Shela/SG Highway)',
    'Gandhinagar District & GIFT City SEZ/DTA',
  ],
  requestedAssetClasses: [
    'RESIDENTIAL_APARTMENT',
    'VILLA_INDEPENDENT_HOUSE',
    'COMMERCIAL_OFFICE',
    'RETAIL',
    'INDUSTRIAL_PLOT',
    'VACANT_URBAN_LAND',
  ],
  requestedFields: [
    'documentRegistrationNumber (hashed or official index reference)',
    'subRegistrarOfficeCode',
    'registrationDate',
    'articleOrDeedType (Sale Deed / Conveyance only)',
    'localityOrVillageName',
    'tpSchemeAndFinalPlotOrSurveyNo',
    'propertyType',
    'carpetAreaSqM / builtUpAreaSqM / plotAreaSqM',
    'declaredConsiderationINR',
    'jantriMarketValueINR (stored separately as statutory floor)',
    'stampDutyPaidINR',
  ],
  explicitlyExcludedPiiFields: [
    'Aadhaar number / PAN number',
    'Individual buyer/seller full residential address, phone, or email',
    'Thumbprints, photographs, or witness personal identifiers',
  ],
  privacyAndRetentionControls: [
    'Strict compliance with India Digital Personal Data Protection (DPDP) Act, 2023: zero personal buyer/seller PII stored in AVM training tables.',
    'Every ingested transaction retains sourceId, licence agreement reference, collection timestamp, effective registration date, and SHA-256 dataset lineage.',
    'Retention bound strictly to the executed MoU / commercial licence term with revocable dataset purge capability.',
  ],
  licensingConstraints: [
    'ML training requires explicit AUTHORISED_FOR_ML licensing status; DISPLAY_ONLY feeds are rejected by filterEligibleGroundTruth().',
    'Public gARVI Index-II web portal is CAPTCHA/OTP gated; automated scraping or bypass is permanently prohibited.',
  ],
  mandatoryIngestionControls: {
    nineStageResearchPipelineRequired: true,
    humanReviewerApprovalRequired: true,
    syntheticRecordsProhibited: true,
    captchaBypassProhibited: true,
    jantriAndListingsSeparatedFromGroundTruth: true,
  },
};

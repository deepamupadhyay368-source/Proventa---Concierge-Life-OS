/**
 * PROVENTA — Stage 4 Workstream C: Construction & Material Intelligence
 * Structured Source & Evidence Catalogue.
 *
 * Covers all 10 required building & material systems and strictly preserves
 * the 5-stage physical verification chain:
 *   1. SPECIFIED_MATERIAL
 *   2. PURCHASED_MATERIAL
 *   3. DELIVERED_MATERIAL
 *   4. INSTALLED_MATERIAL
 *   5. INDEPENDENTLY_TESTED_MATERIAL
 *
 * IRONCLAD RULE: A BOQ or purchase invoice alone NEVER establishes that material
 * was actually installed or that completed construction meets specification.
 */

export type ConstructionCatalogDomain =
  | 'STRUCTURAL_SYSTEMS'
  | 'CEMENT_AND_CONCRETE'
  | 'REINFORCEMENT_STEEL'
  | 'MASONRY_AND_BLOCKS'
  | 'FLOORING_AND_FINISHES'
  | 'DOORS_AND_WINDOWS'
  | 'PLUMBING'
  | 'ELECTRICAL_INSTALLATIONS'
  | 'HVAC_AND_FIRE_SAFETY'
  | 'WATERPROOFING_AND_ENVELOPE';

export type MaterialChainStage =
  | 'SPECIFIED_MATERIAL'
  | 'PURCHASED_MATERIAL'
  | 'DELIVERED_MATERIAL'
  | 'INSTALLED_MATERIAL'
  | 'INDEPENDENTLY_TESTED_MATERIAL';

export type ConstructionEvidenceSourceType =
  | 'DEVELOPER_DISCLOSURE'
  | 'APPROVED_BOQ_TENDER'
  | 'GOVT_PROCUREMENT_DOC'
  | 'CPWD_GUJARAT_RNB_SOR'
  | 'MANUFACTURER_TECH_DOC'
  | 'INDEPENDENT_LAB_REPORT';

export interface ConstructionCatalogEntry {
  domain: ConstructionCatalogDomain;
  label: string;
  keyStandards: string[];
  acceptedBenchmarkSources: ConstructionEvidenceSourceType[];
  minimumProofForInstalledCompliance: MaterialChainStage;
  requiredIndependentTests: string[];
}

export const CONSTRUCTION_MATERIAL_CATALOG: ConstructionCatalogEntry[] = [
  {
    domain: 'STRUCTURAL_SYSTEMS',
    label: 'Structural Systems (RCC Frame / Shear Wall / Foundation)',
    keyStandards: ['IS 456:2000', 'IS 1893 Seismic Zone III (Ahmedabad)', 'IS 13920 Ductile Detailing'],
    acceptedBenchmarkSources: ['CPWD_GUJARAT_RNB_SOR', 'APPROVED_BOQ_TENDER', 'INDEPENDENT_LAB_REPORT'],
    minimumProofForInstalledCompliance: 'INDEPENDENTLY_TESTED_MATERIAL',
    requiredIndependentTests: ['NDT Rebound Hammer / UPV Test', 'Certified Structural Stability Certificate'],
  },
  {
    domain: 'CEMENT_AND_CONCRETE',
    label: 'Cement & Concrete Specifications',
    keyStandards: ['IS 10262 Mix Design', 'OPC 53 / PPC IS 1489', 'RMC M25–M45'],
    acceptedBenchmarkSources: ['CPWD_GUJARAT_RNB_SOR', 'MANUFACTURER_TECH_DOC', 'INDEPENDENT_LAB_REPORT'],
    minimumProofForInstalledCompliance: 'INDEPENDENTLY_TESTED_MATERIAL',
    requiredIndependentTests: ['28-Day NABL Cube Crushing Strength Report', 'Core Cut Test'],
  },
  {
    domain: 'REINFORCEMENT_STEEL',
    label: 'Reinforcement Steel (TMT Bars)',
    keyStandards: ['IS 1786 Fe500D / Fe550D', 'CRS Corrosion Resistant Grade'],
    acceptedBenchmarkSources: ['APPROVED_BOQ_TENDER', 'MANUFACTURER_TECH_DOC', 'INDEPENDENT_LAB_REPORT'],
    minimumProofForInstalledCompliance: 'INDEPENDENTLY_TESTED_MATERIAL',
    requiredIndependentTests: ['NABL Tensile & Bend-Rebend Lab Test', 'Mill Test Certificate + Bar-Bending Site Audit'],
  },
  {
    domain: 'MASONRY_AND_BLOCKS',
    label: 'Masonry & Blocks (AAC / Fly-Ash / Clay)',
    keyStandards: ['IS 2185 Part 3 AAC Blocks', 'IS 1905 Structural Masonry'],
    acceptedBenchmarkSources: ['CPWD_GUJARAT_RNB_SOR', 'MANUFACTURER_TECH_DOC', 'INDEPENDENT_LAB_REPORT'],
    minimumProofForInstalledCompliance: 'INSTALLED_MATERIAL',
    requiredIndependentTests: ['Block Compressive Strength & Density Lab Report', 'Site Quality Inspection'],
  },
  {
    domain: 'FLOORING_AND_FINISHES',
    label: 'Flooring & Finishes (Vitrified / Stone / Plaster)',
    keyStandards: ['IS 15622 Vitrified Tiles', 'IS 1661 Cement Plaster'],
    acceptedBenchmarkSources: ['DEVELOPER_DISCLOSURE', 'APPROVED_BOQ_TENDER', 'MANUFACTURER_TECH_DOC'],
    minimumProofForInstalledCompliance: 'INSTALLED_MATERIAL',
    requiredIndependentTests: ['Physical Walk-Through & Hollowness / Adhesion Check'],
  },
  {
    domain: 'DOORS_AND_WINDOWS',
    label: 'Doors & Windows (Aluminium / uPVC / Fire-Rated)',
    keyStandards: ['IS 1948 Aluminium Windows', 'IS 3614 Fire Check Doors'],
    acceptedBenchmarkSources: ['DEVELOPER_DISCLOSURE', 'MANUFACTURER_TECH_DOC', 'INDEPENDENT_LAB_REPORT'],
    minimumProofForInstalledCompliance: 'INSTALLED_MATERIAL',
    requiredIndependentTests: ['Glazing Thickness & Wind-Load Certification', 'Fire-Door Rating Tag Inspection'],
  },
  {
    domain: 'PLUMBING',
    label: 'Plumbing (CPVC / uPVC / Sanitary & Pressure)',
    keyStandards: ['IS 15778 CPVC Pipes', 'IS 1172 Water Supply Code'],
    acceptedBenchmarkSources: ['CPWD_GUJARAT_RNB_SOR', 'MANUFACTURER_TECH_DOC', 'INDEPENDENT_LAB_REPORT'],
    minimumProofForInstalledCompliance: 'INDEPENDENTLY_TESTED_MATERIAL',
    requiredIndependentTests: ['Hydrostatic Line Pressure Test Report'],
  },
  {
    domain: 'ELECTRICAL_INSTALLATIONS',
    label: 'Electrical Installations (FRLS Wiring / Earthing / Switchgear)',
    keyStandards: ['IS 694 FRLS Cables', 'IS 732 Wiring Code', 'IS 3043 Earthing'],
    acceptedBenchmarkSources: ['CPWD_GUJARAT_RNB_SOR', 'GOVT_PROCUREMENT_DOC', 'INDEPENDENT_LAB_REPORT'],
    minimumProofForInstalledCompliance: 'INDEPENDENTLY_TESTED_MATERIAL',
    requiredIndependentTests: ['Megger Insulation Resistance & Earth Pit Test Certificate', 'Chief Electrical Inspector NOC'],
  },
  {
    domain: 'HVAC_AND_FIRE_SAFETY',
    label: 'HVAC & Fire-Safety Systems (Sprinklers / Hydrants / Smoke)',
    keyStandards: ['NBC Part 4 Fire & Life Safety', 'IS 15105 Sprinkler Systems'],
    acceptedBenchmarkSources: ['GOVT_PROCUREMENT_DOC', 'MANUFACTURER_TECH_DOC', 'INDEPENDENT_LAB_REPORT'],
    minimumProofForInstalledCompliance: 'INDEPENDENTLY_TESTED_MATERIAL',
    requiredIndependentTests: ['Municipal Fire Department Final Fire NOC & Pump Pressure Test'],
  },
  {
    domain: 'WATERPROOFING_AND_ENVELOPE',
    label: 'Waterproofing & Building-Envelope Systems',
    keyStandards: ['IS 3067 Damp-Proofing', 'IS 16471 Crystalline / Membrane Waterproofing'],
    acceptedBenchmarkSources: ['CPWD_GUJARAT_RNB_SOR', 'MANUFACTURER_TECH_DOC', 'INDEPENDENT_LAB_REPORT'],
    minimumProofForInstalledCompliance: 'INDEPENDENTLY_TESTED_MATERIAL',
    requiredIndependentTests: ['72-Hour Terrace & Sunken-Slab Ponding Test Certificate'],
  },
];

export interface MaterialEvidenceCheckInput {
  domain: ConstructionCatalogDomain;
  claimedStage: MaterialChainStage;
  sourceType: ConstructionEvidenceSourceType;
  documentReference: string | null;
}

export interface MaterialChainVerificationResult {
  domain: ConstructionCatalogDomain;
  verifiedStageAchieved: MaterialChainStage;
  provesInstalledCompliance: boolean;
  boqOrInvoiceLimitationTriggered: boolean;
  explanation: string;
}

/**
 * Enforces the 5-stage physical verification chain.
 * A BOQ/tender document caps verified stage at SPECIFIED_MATERIAL.
 * A purchase invoice / manufacturer doc caps verified stage at PURCHASED_MATERIAL.
 * Only INDEPENDENT_LAB_REPORT establishes INDEPENDENTLY_TESTED_MATERIAL.
 */
export function verifyMaterialChainStage(
  input: MaterialEvidenceCheckInput
): MaterialChainVerificationResult {
  const entry = CONSTRUCTION_MATERIAL_CATALOG.find((e) => e.domain === input.domain);
  if (!entry) {
    throw new Error(`Unknown construction catalog domain: ${input.domain}`);
  }

  let verifiedStage: MaterialChainStage = input.claimedStage;
  let boqOrInvoiceLimitationTriggered = false;

  if (
    input.sourceType === 'APPROVED_BOQ_TENDER' ||
    input.sourceType === 'DEVELOPER_DISCLOSURE' ||
    input.sourceType === 'CPWD_GUJARAT_RNB_SOR'
  ) {
    verifiedStage = 'SPECIFIED_MATERIAL';
    if (
      input.claimedStage === 'INSTALLED_MATERIAL' ||
      input.claimedStage === 'INDEPENDENTLY_TESTED_MATERIAL'
    ) {
      boqOrInvoiceLimitationTriggered = true;
    }
  } else if (
    input.sourceType === 'GOVT_PROCUREMENT_DOC' ||
    input.sourceType === 'MANUFACTURER_TECH_DOC'
  ) {
    verifiedStage = 'PURCHASED_MATERIAL';
    if (
      input.claimedStage === 'INSTALLED_MATERIAL' ||
      input.claimedStage === 'INDEPENDENTLY_TESTED_MATERIAL'
    ) {
      boqOrInvoiceLimitationTriggered = true;
    }
  } else if (input.sourceType === 'INDEPENDENT_LAB_REPORT') {
    verifiedStage = input.documentReference
      ? 'INDEPENDENTLY_TESTED_MATERIAL'
      : 'SPECIFIED_MATERIAL';
  }

  const stageRank: Record<MaterialChainStage, number> = {
    SPECIFIED_MATERIAL: 1,
    PURCHASED_MATERIAL: 2,
    DELIVERED_MATERIAL: 3,
    INSTALLED_MATERIAL: 4,
    INDEPENDENTLY_TESTED_MATERIAL: 5,
  };

  const provesInstalledCompliance =
    stageRank[verifiedStage] >= stageRank[entry.minimumProofForInstalledCompliance];

  return {
    domain: input.domain,
    verifiedStageAchieved: verifiedStage,
    provesInstalledCompliance,
    boqOrInvoiceLimitationTriggered,
    explanation: boqOrInvoiceLimitationTriggered
      ? `Source (${input.sourceType}) can only establish ${verifiedStage}; it NEVER proves installed construction quality or specification compliance for ${entry.label}.`
      : provesInstalledCompliance
        ? `Evidence (${input.sourceType}) satisfies ${verifiedStage} for ${entry.label}.`
        : `Verified stage (${verifiedStage}) is below required compliance threshold (${entry.minimumProofForInstalledCompliance}).`,
  };
}

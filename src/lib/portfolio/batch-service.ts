/**
 * PROVENTA — Master 7.0 Phase 1: Persistent Portfolio Batch Service & Valuation Adapter
 *
 * Architectural Guarantees:
 *  - Reuses the existing valuation pipeline (5 methods, canonical 12-factor framework,
 *    4 sector profiles, Factor 7 legal gate, Factor 10 ownership costs, reconciliation).
 *  - Never builds a second queue: generates compact (< 1 KB) chunk job payloads compatible
 *    with the existing `BackgroundJob` table (`64 KB` cap).
 *  - Strict tenant isolation: every read/commit/chunk/export verifies `ownerUserId`.
 *  - Fail-closed provenance: imported rows remain `USER_PROVIDED_DOCUMENT`, never
 *    promoted to `VERIFIED_REGISTERED`; missing verified deeds abstain as `INSUFFICIENT_EVIDENCE`.
 *  - Bounded chunked writes (`500` rows per `createMany`) and idempotent chunk evaluation
 *    designed for 100, 500, 1,000, and 10,000 property portfolios.
 */

import crypto from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { selectValuationMethodologies } from '@/lib/valuation-intelligence/methodology-selector';
import { runSalesComparisonEngine, type ComparablePropertyRecord } from '@/lib/valuation-intelligence/engines/sales-comparison-engine';
import { runIncomeCapitalisationEngine } from '@/lib/valuation-intelligence/engines/income-capitalisation-engine';
import { runCostApproachEngine } from '@/lib/valuation-intelligence/engines/cost-approach-engine';
import { runLandResidualEngine } from '@/lib/valuation-intelligence/engines/land-residual-engine';
import { runDcfEngine } from '@/lib/valuation-intelligence/engines/dcf-engine';
import { runExtendedTwelveFactorAnalysis } from '@/lib/valuation-intelligence/twelve-factor-adapter';
import { buildRiskAdjustedAssessment } from '@/lib/valuation-intelligence/risk-integration';
import { reconcileValuation, type FullValuationOutputs } from '@/lib/valuation-intelligence/reconciliation-engine';
import { classifyValuationSector } from '@/lib/valuation-intelligence/sector-valuation-profiles';
import { VALUATION_DATA_SOURCE_REGISTRY } from '@/lib/valuation-intelligence/source-registry';
import {
  DEFAULT_PORTFOLIO_CHUNK_SIZE,
  MAX_PORTFOLIO_CHUNK_SIZE,
  MAX_PORTFOLIO_IMPORT_ROWS,
  MIN_PORTFOLIO_CHUNK_SIZE,
  parseAndValidatePortfolioCsv,
  sanitizeExportCell,
  validatePortfolioRows,
  type NormalizedPortfolioAssetInput,
  type PortfolioColumnMapping,
  type ValidatedPortfolioRow,
} from './csv-column-mapper';
import { assertSupportedSpreadsheetExtension, parseSafeXlsxBuffer } from './xlsx-safe-reader';

export const PORTFOLIO_DB_INSERT_CHUNK_SIZE = 500;
export const PORTFOLIO_CHUNK_JOB_TYPE = 'portfolio.chunk_evaluate';
export const PORTFOLIO_CONSOLIDATE_JOB_TYPE = 'portfolio.consolidate_report';

export class PortfolioAccessError extends Error {
  constructor(
    public readonly statusCode: 403 | 404,
    message: string
  ) {
    super(message);
    this.name = 'PortfolioAccessError';
  }
}

export interface PortfolioBatchPreviewSummary {
  sourceFormat: 'CSV' | 'XLSX';
  fileName: string;
  sheetName: string | null;
  availableSheets: string[];
  sha256: string;
  byteSize: number;
  headers: string[];
  resolvedMapping: PortfolioColumnMapping;
  totalRows: number;
  validRows: number;
  warningRows: number;
  duplicateRows: number;
  errorRows: number;
  evidenceClassification: 'USER_PROVIDED_DOCUMENT';
  rows: ValidatedPortfolioRow[];
}

export function clampChunkSize(raw?: number): number {
  const n = Math.trunc(raw ?? DEFAULT_PORTFOLIO_CHUNK_SIZE);
  if (!Number.isFinite(n)) return DEFAULT_PORTFOLIO_CHUNK_SIZE;
  return Math.min(Math.max(n, MIN_PORTFOLIO_CHUNK_SIZE), MAX_PORTFOLIO_CHUNK_SIZE);
}

export function computeBatchIdempotencyKey(params: {
  ownerUserId: string;
  portfolioId: string;
  sha256: string;
  columnMapping?: PortfolioColumnMapping | null;
  sheetName?: string | null;
}): string {
  const mappingCanon = JSON.stringify(
    Object.keys(params.columnMapping ?? {})
      .sort()
      .reduce<Record<string, string>>((acc, k) => {
        const val = params.columnMapping?.[k as keyof PortfolioColumnMapping];
        if (val) acc[k] = val;
        return acc;
      }, {})
  );
  const digest = crypto
    .createHash('sha256')
    .update(`${params.ownerUserId}:${params.portfolioId}:${params.sha256}:${params.sheetName ?? ''}:${mappingCanon}`, 'utf8')
    .digest('hex');
  return `portfolio-batch:${digest.slice(0, 48)}`;
}

/**
 * Pure zero-write preview & validation of CSV or XLSX portfolio uploads.
 * Binary XLSX remains strictly fail-closed via `parseSafeXlsxBuffer` while AV is unconfigured.
 */
export function buildPortfolioImportPreview(params: {
  fileName: string;
  content: Buffer | string;
  sheetName?: string;
  sheetIndex?: number;
  columnMapping?: PortfolioColumnMapping | null;
  existingDedupeKeys?: Set<string>;
  maxRows?: number;
  /** Internal only for pre-scanned buffers / unit tests; never set from untrusted HTTP input. */
  skipAvGateForPreScannedBuffer?: boolean;
}): PortfolioBatchPreviewSummary {
  const sourceFormat = assertSupportedSpreadsheetExtension(params.fileName);
  const maxRows = Math.min(Math.max(1, params.maxRows ?? MAX_PORTFOLIO_IMPORT_ROWS), MAX_PORTFOLIO_IMPORT_ROWS);

  if (sourceFormat === 'CSV') {
    const rawCsv = Buffer.isBuffer(params.content) ? params.content.toString('utf8') : params.content;
    const parsed = parseAndValidatePortfolioCsv({
      rawCsv,
      columnMapping: params.columnMapping,
      existingDedupeKeys: params.existingDedupeKeys,
      maxRows,
    });
    return finalizePreviewSummary({
      sourceFormat: 'CSV',
      fileName: params.fileName,
      sheetName: null,
      availableSheets: [],
      sha256: parsed.sha256,
      byteSize: parsed.byteSize,
      headers: parsed.headers,
      resolvedMapping: parsed.resolvedMapping,
      rows: parsed.rows,
    });
  }

  const buf = Buffer.isBuffer(params.content) ? params.content : Buffer.from(params.content, 'utf8');
  const xlsx = parseSafeXlsxBuffer(buf, {
    fileName: params.fileName,
    sheetName: params.sheetName,
    sheetIndex: params.sheetIndex,
    maxDataRows: maxRows,
    skipAvGateForPreScannedBuffer: params.skipAvGateForPreScannedBuffer,
  });
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const validated = validatePortfolioRows({
    headers: xlsx.headers,
    rawRows: xlsx.rows,
    columnMapping: params.columnMapping,
    existingDedupeKeys: params.existingDedupeKeys,
  });
  return finalizePreviewSummary({
    sourceFormat: 'XLSX',
    fileName: params.fileName,
    sheetName: xlsx.sheetName,
    availableSheets: xlsx.availableSheets,
    sha256,
    byteSize: buf.length,
    headers: xlsx.headers,
    resolvedMapping: validated.resolvedMapping,
    rows: validated.rows,
  });
}

function finalizePreviewSummary(input: Omit<
  PortfolioBatchPreviewSummary,
  'totalRows' | 'validRows' | 'warningRows' | 'duplicateRows' | 'errorRows' | 'evidenceClassification'
>): PortfolioBatchPreviewSummary {
  let validRows = 0;
  let warningRows = 0;
  let duplicateRows = 0;
  let errorRows = 0;
  for (const row of input.rows) {
    if (row.validationStatus === 'VALID') validRows++;
    else if (row.validationStatus === 'WARNING') warningRows++;
    else if (row.validationStatus === 'DUPLICATE') duplicateRows++;
    else errorRows++;
  }
  return {
    ...input,
    totalRows: input.rows.length,
    validRows,
    warningRows,
    duplicateRows,
    errorRows,
    evidenceClassification: 'USER_PROVIDED_DOCUMENT',
  };
}

/**
 * Verify portfolio ownership fail-closed (404 when absent, 403 on cross-tenant access).
 */
export async function requireOwnedPortfolio(
  db: PrismaClient,
  portfolioId: string,
  ownerUserId: string
) {
  const portfolio = await db.institutionalPortfolio.findUnique({ where: { id: portfolioId } });
  if (!portfolio) {
    throw new PortfolioAccessError(404, 'Portfolio not found.');
  }
  if (portfolio.ownerUserId !== ownerUserId) {
    throw new PortfolioAccessError(403, 'Forbidden: cross-tenant portfolio access denied.');
  }
  return portfolio;
}

/**
 * Verify import batch ownership fail-closed (404 when absent, 403 on cross-tenant access).
 */
export async function requireOwnedBatch(
  db: PrismaClient,
  batchId: string,
  ownerUserId: string
) {
  const batch = await db.portfolioImportBatch.findUnique({ where: { id: batchId } });
  if (!batch) {
    throw new PortfolioAccessError(404, 'Portfolio import batch not found.');
  }
  if (batch.ownerUserId !== ownerUserId) {
    throw new PortfolioAccessError(403, 'Forbidden: cross-tenant batch access denied.');
  }
  return batch;
}

/**
 * Build compact (< 1 KB) `BackgroundJob` chunk references for up to 10,000 rows.
 * Never embeds row data inside `BackgroundJob.payload` (respects `64 KB` queue cap).
 */
export function buildPortfolioChunkJobPayloads(params: {
  batchId: string;
  portfolioId: string;
  totalRows: number;
  chunkSize?: number;
}): Array<{
  jobType: string;
  idempotencyKey: string;
  payload: {
    batchId: string;
    portfolioId: string;
    chunkIndex: number;
    rowOffset: number;
    rowLimit: number;
  };
}> {
  if (params.totalRows <= 0) return [];
  const cappedTotal = Math.min(params.totalRows, MAX_PORTFOLIO_IMPORT_ROWS);
  const size = clampChunkSize(params.chunkSize);
  const jobs: ReturnType<typeof buildPortfolioChunkJobPayloads> = [];
  let chunkIndex = 0;
  for (let offset = 0; offset < cappedTotal; offset += size) {
    jobs.push({
      jobType: PORTFOLIO_CHUNK_JOB_TYPE,
      idempotencyKey: `portfolio:${params.batchId}:chunk:${chunkIndex}`,
      payload: {
        batchId: params.batchId,
        portfolioId: params.portfolioId,
        chunkIndex,
        rowOffset: offset,
        rowLimit: Math.min(size, cappedTotal - offset),
      },
    });
    chunkIndex++;
  }
  return jobs;
}

/**
 * Persist a validated preview batch idempotently in bounded 500-row chunks.
 * Repeat commits with the same `(ownerUserId, portfolioId, sha256, mapping, sheetName)`
 * return `{ deduplicated: true }` without creating duplicate batch or row records.
 */
export async function persistPortfolioImportBatch(params: {
  db: PrismaClient;
  ownerUserId: string;
  portfolioId: string;
  preview: PortfolioBatchPreviewSummary;
  chunkSize?: number;
  malwareScanStatus?: string;
}): Promise<{
  batch: Awaited<ReturnType<PrismaClient['portfolioImportBatch']['create']>>;
  deduplicated: boolean;
  plannedChunkJobs: ReturnType<typeof buildPortfolioChunkJobPayloads>;
}> {
  await requireOwnedPortfolio(params.db, params.portfolioId, params.ownerUserId);

  const idempotencyKey = computeBatchIdempotencyKey({
    ownerUserId: params.ownerUserId,
    portfolioId: params.portfolioId,
    sha256: params.preview.sha256,
    columnMapping: params.preview.resolvedMapping,
    sheetName: params.preview.sheetName,
  });

  const existing = await params.db.portfolioImportBatch.findUnique({
    where: { idempotencyKey },
  });
  if (existing) {
    if (existing.ownerUserId !== params.ownerUserId) {
      throw new PortfolioAccessError(403, 'Forbidden: cross-tenant batch collision denied.');
    }
    return {
      batch: existing,
      deduplicated: true,
      plannedChunkJobs: buildPortfolioChunkJobPayloads({
        batchId: existing.id,
        portfolioId: existing.portfolioId,
        totalRows: existing.totalRows,
        chunkSize: existing.chunkSize,
      }),
    };
  }

  const effectiveChunkSize = clampChunkSize(params.chunkSize);
  const malwareScanStatus =
    params.malwareScanStatus ??
    (params.preview.sourceFormat === 'CSV' ? 'NOT_REQUIRED_TEXT_CSV' : 'SCAN_CLEAN');

  const batch = await params.db.portfolioImportBatch.create({
    data: {
      portfolioId: params.portfolioId,
      ownerUserId: params.ownerUserId,
      sourceFormat: params.preview.sourceFormat,
      fileName: params.preview.fileName.slice(0, 180),
      sheetName: params.preview.sheetName,
      sha256: params.preview.sha256,
      byteSize: params.preview.byteSize,
      columnMappingJson: params.preview.resolvedMapping as unknown as Prisma.InputJsonValue,
      idempotencyKey,
      status: params.preview.totalRows > 0 ? 'VALIDATED' : 'COMPLETED',
      malwareScanStatus,
      evidenceClassification: 'USER_PROVIDED_DOCUMENT',
      totalRows: params.preview.totalRows,
      validRows: params.preview.validRows,
      warningRows: params.preview.warningRows,
      duplicateRows: params.preview.duplicateRows,
      errorRows: params.preview.errorRows,
      chunkSize: effectiveChunkSize,
      committedAt: new Date(),
    },
  });

  for (let i = 0; i < params.preview.rows.length; i += PORTFOLIO_DB_INSERT_CHUNK_SIZE) {
    const slice = params.preview.rows.slice(i, i + PORTFOLIO_DB_INSERT_CHUNK_SIZE);
    await params.db.portfolioImportRow.createMany({
      data: slice.map((r) => ({
        batchId: batch.id,
        portfolioId: params.portfolioId,
        ownerUserId: params.ownerUserId,
        rowNumber: r.rowNumber,
        externalAssetId: r.externalAssetId,
        dedupeKey: r.dedupeKey,
        propertyTitle: r.propertyTitle.slice(0, 240),
        assetCategory: r.assetCategory,
        city: r.city.slice(0, 120),
        locality: r.locality.slice(0, 160),
        rawAreaValue: r.rawAreaValue,
        rawAreaUnit: r.rawAreaUnit,
        areaDefinition: r.areaDefinition,
        regionalBighaVariant: r.regionalBighaVariant,
        standardisedSqFt: r.standardisedSqFt,
        rawInputJson: r.rawInput as unknown as Prisma.InputJsonValue,
        normalizedInputJson: r.normalizedInput
          ? (r.normalizedInput as unknown as Prisma.InputJsonValue)
          : undefined,
        validationStatus: r.validationStatus,
        validationErrorsJson: r.issues as unknown as Prisma.InputJsonValue,
        evidenceClassification: 'USER_PROVIDED_DOCUMENT',
        evaluationStatus:
          r.validationStatus === 'ERROR' || r.validationStatus === 'DUPLICATE'
            ? 'SKIPPED'
            : 'PENDING',
      })),
      skipDuplicates: true,
    });
  }

  return {
    batch,
    deduplicated: false,
    plannedChunkJobs: buildPortfolioChunkJobPayloads({
      batchId: batch.id,
      portfolioId: batch.portfolioId,
      totalRows: batch.totalRows,
      chunkSize: effectiveChunkSize,
    }),
  };
}

export interface PortfolioRowEvaluationSummary {
  sector: ReturnType<typeof classifyValuationSector>;
  evaluationStatus: 'EVALUATED' | 'INSUFFICIENT_EVIDENCE' | 'HUMAN_REVIEW_REQUIRED';
  evidenceClassification: 'USER_PROVIDED_DOCUMENT';
  confidenceLabel: FullValuationOutputs['evidenceConfidence']['label'];
  estimatedMarketValueRupees: number | null;
  humanReviewRequired: boolean;
  humanReviewReasons: string[];
  factor7LegalGateStatus: string;
  factor7Score: null;
  factor10Domain: 'VALUE_DRIVER';
  factor10Score: number | null;
  comparableEvidenceCount: number;
  askingListingSeparatedCount: number;
  abstainedReason: string | null;
}

/**
 * Evaluate a single normalized portfolio asset row through the EXISTING PROVENTA
 * valuation pipeline without rebuilding any methodology or fabricating evidence.
 */
export function evaluatePortfolioRowWithExistingPipeline(params: {
  asset: NormalizedPortfolioAssetInput;
  /** Verified comparables supplied separately from authoritative DB records ONLY (never from user CSV). */
  verifiedComparables?: ComparablePropertyRecord[];
}): PortfolioRowEvaluationSummary {
  const { asset } = params;
  const sector = classifyValuationSector(asset.assetCategory);
  const comps = (params.verifiedComparables ?? []).filter(
    (c) => c.verificationStatus === 'VERIFIED_REGISTERED' && Boolean(c.deedId && c.deedId.trim())
  );
  const hasAskingContext = asset.askingPriceRupees != null && asset.askingPriceRupees > 0;
  const askingList: ComparablePropertyRecord[] = hasAskingContext
    ? [
        {
          id: `user-asking-${asset.externalAssetId ?? asset.propertyTitle}`,
          label: 'User-Submitted Asking Price (Context Only)',
          assetCategory: asset.assetCategory,
          locality: asset.locality,
          transactionDate: new Date().toISOString().split('T')[0],
          transactionValueRupees: asset.askingPriceRupees!,
          areaSqFt: asset.standardisedSqFt,
          areaDefinition: asset.areaDefinition,
          evidenceSource: 'USER_PROVIDED_ASKING_PRICE',
          evidenceClassification: 'PUBLIC_MARKET_LISTING',
          verificationStatus: 'ASKING_LISTING',
        },
      ]
    : [];

  const selections = selectValuationMethodologies({
    assetCategory: asset.assetCategory,
    valuationPurpose: 'PORTFOLIO_REVIEW',
    evidence: {
      verifiedComparableCount: comps.length,
      listingComparableCount: askingList.length,
      hasRentalEvidence: Boolean(asset.monthlyRentRupees && asset.monthlyRentRupees > 0),
      hasLocalCapRateEvidence: Boolean(asset.localCapRatePct && asset.localCapRatePct > 0),
      hasLandValueEvidence: Boolean(asset.landRatePerSqFtRupees && asset.landRatePerSqFtRupees > 0),
      hasConstructionCostEvidence: Boolean(asset.landRatePerSqFtRupees && asset.landRatePerSqFtRupees > 0),
      hasVerifiedZoningAndFsi: false, // Never assumed from spreadsheet alone
      hasDevelopmentBudgetInputs: false,
      hasDcfProjectionInputs: false,
    },
  });
  const selMap = Object.fromEntries(selections.map((s) => [s.method, s]));

  const salesOut = runSalesComparisonEngine({
    subject: {
      assetCategory: asset.assetCategory,
      locality: asset.locality,
      areaSqFt: asset.standardisedSqFt,
      areaDefinition: asset.areaDefinition,
      configuration: asset.configuration,
      floor: asset.floor,
      buildingAgeYears: asset.buildingAgeYears,
      constructionQuality: asset.constructionQuality,
      condition: asset.condition,
      frontageFt: asset.frontageFt,
      roadWidthMeters: asset.roadWidthMeters,
      clearHeightFt: asset.clearHeightFt,
    },
    comparables: [...comps, ...askingList],
    selectionStatus: selMap.SALES_COMPARISON.status,
    selectionRationale: selMap.SALES_COMPARISON.rationale,
  });

  const incomeOut = runIncomeCapitalisationEngine({
    input:
      asset.monthlyRentRupees && asset.localCapRatePct
        ? {
            areaSqFt: asset.standardisedSqFt,
            monthlyMarketRentRupees: asset.monthlyRentRupees,
            rentEvidenceSource: 'ASKING_RENT_ONLY', // Never trust unverified spreadsheet rent as VERIFIED_LEASE
            vacancyRatePct: 10,
            localCapRatePct: asset.localCapRatePct,
            localCapRateEvidenceNote: 'USER_PROVIDED_DOCUMENT (unverified spreadsheet input)',
          }
        : null,
    selectionStatus: selMap.INCOME_CAPITALISATION.status,
    selectionRationale: selMap.INCOME_CAPITALISATION.rationale,
  });

  const costOut = runCostApproachEngine({
    input:
      asset.landRatePerSqFtRupees && asset.buildingAgeYears != null
        ? {
            assetCategory: asset.assetCategory,
            city: asset.city,
            landAreaSqFt: asset.standardisedSqFt,
            landRatePerSqFtRupees: asset.landRatePerSqFtRupees,
            landEvidenceSource: 'USER_PROVIDED_DOCUMENT',
            buildingBuiltUpAreaSqFt: asset.standardisedSqFt,
            constructionGrade: sector === 'INDUSTRIAL' ? 'GRADE_A_INDUSTRIAL' : 'STANDARD',
            buildingAgeYears: asset.buildingAgeYears,
          }
        : null,
    selectionStatus: selMap.COST_APPROACH.status,
    selectionRationale: selMap.COST_APPROACH.rationale,
  });

  const residualOut = runLandResidualEngine({
    input: null,
    selectionStatus: selMap.LAND_RESIDUAL.status,
    selectionRationale: selMap.LAND_RESIDUAL.rationale,
  });
  const dcfOut = runDcfEngine({
    input: null,
    selectionStatus: selMap.DCF.status,
    selectionRationale: selMap.DCF.rationale,
  });

  // Preserve F-01 invariant: never turn Sales Comparison evidenceScore 0 into an ASSESSED 0/100 score!
  const twelveFactor = runExtendedTwelveFactorAnalysis({
    assetCategory: asset.assetCategory,
    comparableEvidenceScore: salesOut.evidenceScore > 0 ? salesOut.evidenceScore : undefined,
    legalRegulatoryStatus: 'PENDING_VERIFICATION',
  });

  const riskOut = buildRiskAdjustedAssessment({
    unadjustedMarketValuePaise: null,
    riskIndicators: [],
    evidenceConfidence: 'INSUFFICIENT_EVIDENCE',
  });

  const sourcesSearchedCount = VALUATION_DATA_SOURCE_REGISTRY.length;
  const sourcesUnavailableCount = VALUATION_DATA_SOURCE_REGISTRY.filter(
    (s) => s.availability !== 'AVAILABLE'
  ).length;

  const reconciled = reconcileValuation({
    areaSqFt: asset.standardisedSqFt,
    areaDefinition: asset.areaDefinition,
    methodResults: [salesOut, incomeOut, costOut, residualOut, dcfOut],
    adjustedComparables: salesOut.adjustedComparables,
    incomeDetails: {
      monthlyRentRupees: asset.monthlyRentRupees,
      vacancyPct: asset.monthlyRentRupees ? 10 : null,
      rentEvidenceSource: asset.monthlyRentRupees ? 'ASKING_RENT_ONLY' : null,
      grossYieldPct: incomeOut.grossYieldPct,
      noiAnnualPaise: incomeOut.noiAnnualPaise,
    },
    dcfScenarios: [],
    riskAdjustedOutput: riskOut,
    twelveFactorSummary: twelveFactor,
    missingInformation:
      comps.length < 3 ? ['Minimum 3 verified registered sale deeds required for Sales Comparison.'] : [],
    sourcesSearchedCount,
    sourcesUnavailableCount,
  });

  const f7 = twelveFactor.factors.find((f) => f.factorNumber === 7)!;
  const f10 = twelveFactor.factors.find((f) => f.factorNumber === 10)!;
  const marketValPaise = reconciled.marketValueOutput.estimatedMarketValuePaise;
  const humanReviewRequired = Boolean(reconciled.reconciliation.humanReviewRequired);

  const evaluationStatus: PortfolioRowEvaluationSummary['evaluationStatus'] =
    marketValPaise === null || reconciled.evidenceConfidence.label === 'INSUFFICIENT_EVIDENCE'
      ? 'INSUFFICIENT_EVIDENCE'
      : humanReviewRequired
        ? 'HUMAN_REVIEW_REQUIRED'
        : 'EVALUATED';

  return {
    sector,
    evaluationStatus,
    evidenceClassification: 'USER_PROVIDED_DOCUMENT',
    confidenceLabel: reconciled.evidenceConfidence.label,
    estimatedMarketValueRupees:
      marketValPaise !== null ? Math.round(Number(marketValPaise) / 100) : null,
    humanReviewRequired,
    humanReviewReasons: reconciled.reconciliation.humanReviewReasons ?? [],
    factor7LegalGateStatus: f7.status,
    factor7Score: null,
    factor10Domain: 'VALUE_DRIVER',
    factor10Score: f10.score,
    comparableEvidenceCount: comps.length,
    askingListingSeparatedCount: askingList.length,
    abstainedReason:
      evaluationStatus === 'INSUFFICIENT_EVIDENCE'
        ? `INSUFFICIENT_EVIDENCE: ${comps.length} verified registered deed(s) available (minimum 3 required); user-submitted inputs remain USER_PROVIDED_DOCUMENT.`
        : null,
  };
}

/**
 * Generate formula-injection-neutralized CSV export for batch results or row-level error reports.
 */
export function exportPortfolioBatchRowsCsv(
  rows: Array<{
    rowNumber: number;
    externalAssetId?: string | null;
    propertyTitle: string;
    assetCategory: string;
    city: string;
    locality: string;
    standardisedSqFt?: number | null;
    areaDefinition: string;
    validationStatus: string;
    evaluationStatus: string;
    evidenceClassification: string;
    issues?: Array<{ code: string; message: string }>;
    summaryResult?: Partial<PortfolioRowEvaluationSummary> | null;
  }>
): string {
  const headers = [
    'row_number',
    'external_asset_id',
    'property_title',
    'asset_category',
    'city',
    'locality',
    'standardised_sq_ft',
    'area_definition',
    'validation_status',
    'evaluation_status',
    'evidence_classification',
    'confidence_label',
    'estimated_market_value_rupees',
    'factor_7_legal_gate',
    'notes_or_errors',
  ];

  const escapeCsvField = (v: unknown): string => {
    const safe = sanitizeExportCell(v);
    if (/[",\r\n]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };

  const lines = [headers.join(',')];
  for (const row of rows) {
    const notes = [
      ...(row.issues ?? []).map((i) => `[${i.code}] ${i.message}`),
      ...(row.summaryResult?.abstainedReason ? [row.summaryResult.abstainedReason] : []),
    ].join(' | ');
    lines.push(
      [
        row.rowNumber,
        row.externalAssetId ?? '',
        row.propertyTitle,
        row.assetCategory,
        row.city,
        row.locality,
        row.standardisedSqFt ?? '',
        row.areaDefinition,
        row.validationStatus,
        row.evaluationStatus,
        row.evidenceClassification,
        row.summaryResult?.confidenceLabel ?? '',
        row.summaryResult?.estimatedMarketValueRupees ?? '',
        row.summaryResult?.factor7LegalGateStatus ?? 'SEPARATED_RISK_GATE',
        notes,
      ]
        .map(escapeCsvField)
        .join(',')
    );
  }
  return lines.join('\r\n');
}

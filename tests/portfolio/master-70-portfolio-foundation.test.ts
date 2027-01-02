import zlib from 'node:zlib';
import { describe, it, expect, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import {
  assertBinaryUploadAllowed,
  assertSupportedSpreadsheetExtension,
  parseSafeXlsxBuffer,
  XlsxIngestionError,
  XLSX_MAX_DATA_ROWS,
} from '@/lib/portfolio/xlsx-safe-reader';
import {
  autoDetectColumnMapping,
  MAX_PORTFOLIO_IMPORT_ROWS,
  parseAndValidatePortfolioCsv,
  sanitizeExportCell,
} from '@/lib/portfolio/csv-column-mapper';
import {
  buildPortfolioChunkJobPayloads,
  buildPortfolioImportPreview,
  evaluatePortfolioRowWithExistingPipeline,
  exportPortfolioBatchRowsCsv,
  persistPortfolioImportBatch,
  PortfolioAccessError,
  requireOwnedBatch,
  requireOwnedPortfolio,
} from '@/lib/portfolio/batch-service';
import type { ComparablePropertyRecord } from '@/lib/valuation-intelligence/engines/sales-comparison-engine';

/**
 * Minimal deterministic in-memory ZIP builder for unit-testing our hardened OOXML reader.
 * Supports optional spoofed central-directory `uncompSize` to simulate ZIP-bomb header lying.
 */
function buildTestZip(
  files: Array<{ name: string; content: string | Buffer; method?: 0 | 8; spoofUncompSize?: number }>
): Buffer {
  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBuf = Buffer.from(f.name, 'utf8');
    const rawBuf = Buffer.isBuffer(f.content) ? f.content : Buffer.from(f.content, 'utf8');
    const method = f.method ?? 8;
    const compBuf = method === 8 ? zlib.deflateRawSync(rawBuf) : rawBuf;
    const uncompHeader = f.spoofUncompSize ?? rawBuf.length;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt32LE(compBuf.length, 18);
    lfh.writeUInt32LE(uncompHeader, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    localParts.push(lfh, nameBuf, compBuf);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt32LE(compBuf.length, 20);
    cdh.writeUInt32LE(uncompHeader, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt32LE(offset, 42);
    cdParts.push(cdh, nameBuf);

    offset += lfh.length + nameBuf.length + compBuf.length;
  }

  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, cdBuf, eocd]);
}

function buildSampleXlsx(): Buffer {
  const workbook = `<?xml version="1.0" encoding="UTF-8"?>
    <workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
      <sheets>
        <sheet name="Summary" sheetId="1" r:id="rId1"/>
        <sheet name="Assets" sheetId="2" r:id="rId2"/>
      </sheets>
    </workbook>`;
  const rels = `<?xml version="1.0" encoding="UTF-8"?>
    <Relationships>
      <Relationship Id="rId1" Target="worksheets/sheet1.xml"/>
      <Relationship Id="rId2" Target="worksheets/sheet2.xml"/>
    </Relationships>`;
  const sharedStrings = `<?xml version="1.0" encoding="UTF-8"?>
    <sst>
      <si><t>property_title</t></si>
      <si><t>asset_category</t></si>
      <si><t>city</t></si>
      <si><t>locality</t></si>
      <si><t>area_value</t></si>
      <si><t>floor</t></si>
      <si><t>Shilp Corporate</t></si>
      <si><t>COMMERCIAL_OFFICE</t></si>
      <si><t>Ahmedabad</t></si>
      <si><t>Prahlad Nagar</t></si>
    </sst>`;
  const sheet1 = `<worksheet><sheetData>
    <row r="1"><c r="A1" t="inlineStr"><is><t>note</t></is></c></row>
    <row r="2"><c r="A2" t="inlineStr"><is><t>Cover page</t></is></c></row>
  </sheetData></worksheet>`;
  // Sparse cell check: D2 is omitted! F2 ("floor" = 5) MUST remain aligned to column index 5, NOT shift into D2!
  const sheet2 = `<worksheet><sheetData>
    <row r="1">
      <c r="A1" t="s"><v>0</v></c>
      <c r="B1" t="s"><v>1</v></c>
      <c r="C1" t="s"><v>2</v></c>
      <c r="D1" t="s"><v>3</v></c>
      <c r="E1" t="s"><v>4</v></c>
      <c r="F1" t="s"><v>5</v></c>
    </row>
    <row r="2">
      <c r="A2" t="s"><v>6</v></c>
      <c r="B2" t="s"><v>7</v></c>
      <c r="C2" t="s"><v>8</v></c>
      <c r="E2"><v>2500</v></c>
      <c r="F2"><v>9</v></c>
    </row>
  </sheetData></worksheet>`;
  return buildTestZip([
    { name: 'xl/workbook.xml', content: workbook },
    { name: 'xl/_rels/workbook.xml.rels', content: rels },
    { name: 'xl/sharedStrings.xml', content: sharedStrings },
    { name: 'xl/worksheets/sheet1.xml', content: sheet1 },
    { name: 'xl/worksheets/sheet2.xml', content: sheet2 },
  ]);
}

function makeVerifiedDeed(id: string, deedId: string): ComparablePropertyRecord {
  return {
    id,
    deedId,
    label: `Verified ${deedId}`,
    assetCategory: 'RESIDENTIAL_APARTMENT',
    locality: 'South Bopal',
    transactionDate: '2026-06-15',
    transactionValueRupees: 9_600_000,
    areaSqFt: 1200,
    areaDefinition: 'CARPET',
    evidenceSource: 'IGR Gujarat Index-II (Test Fixture)',
    evidenceClassification: 'VERIFIED_TRANSACTION',
    verificationStatus: 'VERIFIED_REGISTERED',
    identityResolutionStatus: 'RESOLVED',
    isLatestVersion: true,
  };
}

describe('Master 7.0 Phase 1 — Persistent Portfolio Foundation & Secure Data Ingestion', () => {
  it('1. validates CSV import, auto-maps aliases, catches duplicates/missing fields/Bigha variant errors, and downgrades verification claims', () => {
    const csv = [
      'external_asset_id,Asset Name,Property Type,city,Micro Market,area,area_unit,regional_bigha_variant,verification_status',
      'A-1,Skyline Flat 301,APARTMENT,Ahmedabad,South Bopal,1200,SQ_FT,,VERIFIED_REGISTERED',
      'A-1,Skyline Flat 301 Dup,APARTMENT,Ahmedabad,South Bopal,1200,SQ_FT,,',
      'A-3,,OFFICE,Ahmedabad,SG Highway,2500,SQ_FT,,',
      'A-4,Agricultural Plot,AGRICULTURAL_LAND,Ahmedabad,Sanand,2,BIGHA,,',
      'A-5,Valid Bigha Plot,AGRICULTURAL_LAND,Ahmedabad,Sanand,2,BIGHA,GUJARAT_STANDARD_BIGHA,',
    ].join('\r\n');

    const preview = buildPortfolioImportPreview({ fileName: 'portfolio.csv', content: csv });
    expect(preview.sourceFormat).toBe('CSV');
    expect(preview.totalRows).toBe(5);
    expect(preview.warningRows).toBe(1); // A-1 downgraded verification claim
    expect(preview.duplicateRows).toBe(1); // A-1 duplicate
    expect(preview.errorRows).toBe(2); // A-3 missing title + A-4 missing Bigha regional variant
    expect(preview.validRows).toBe(1); // A-5 valid with explicit GUJARAT_STANDARD_BIGHA
    expect(preview.evidenceClassification).toBe('USER_PROVIDED_DOCUMENT');
    expect(preview.rows[0].evidenceClassification).toBe('USER_PROVIDED_DOCUMENT');
    expect(preview.rows[0].issues.some((i) => i.code === 'VERIFICATION_CLAIM_DOWNGRADED')).toBe(true);
    expect(preview.rows[4].standardisedSqFt).toBeCloseTo(34_848, 0);
  });

  it('2. parses valid OOXML .xlsx with multi-sheet selection and preserves sparse column alignment', () => {
    const buf = buildSampleXlsx();
    const res = parseSafeXlsxBuffer(buf, {
      fileName: 'pool.xlsx',
      sheetName: 'Assets',
      skipAvGateForPreScannedBuffer: true,
    });
    expect(res.availableSheets).toEqual(['Summary', 'Assets']);
    expect(res.sheetName).toBe('Assets');
    expect(res.totalDataRows).toBe(1);
    expect(res.rows[0].property_title).toBe('Shilp Corporate');
    expect(res.rows[0].locality).toBe(''); // sparse omitted D2 MUST stay blank!
    expect(res.rows[0].area_value).toBe('2500'); // E2 aligned
    expect(res.rows[0].floor).toBe('9'); // F2 aligned (never shifted left!)
  });

  it('3. enforces fail-closed AV gate for binary XLSX uploads when PROVENTA_AV_SCANNER_URL is unconfigured', () => {
    expect(() => assertBinaryUploadAllowed({})).toThrow(XlsxIngestionError);
    expect(() =>
      buildPortfolioImportPreview({
        fileName: 'pool.xlsx',
        content: buildSampleXlsx(),
      })
    ).toThrow(/fail-closed/i);
  });

  it('4. rejects macro-enabled XLSM, legacy XLS, VBA payloads, malformed archives, XXE entities, and ZIP bombs', () => {
    expect(() => assertSupportedSpreadsheetExtension('macros.xlsm')).toThrow(/macro/i);
    expect(() => assertSupportedSpreadsheetExtension('legacy.xls')).toThrow(/not supported/i);

    const vbaZip = buildTestZip([
      { name: 'xl/vbaProject.bin', content: 'fake-macro' },
      { name: 'xl/worksheets/sheet1.xml', content: '<worksheet/>' },
    ]);
    expect(() => parseSafeXlsxBuffer(vbaZip, { skipAvGateForPreScannedBuffer: true })).toThrow(/VBA macro/i);

    const corrupt = Buffer.from('not-a-zip-file-at-all-1234567890');
    expect(() => parseSafeXlsxBuffer(corrupt, { skipAvGateForPreScannedBuffer: true })).toThrow(/magic bytes/i);

    const xxeZip = buildTestZip([
      {
        name: 'xl/worksheets/sheet1.xml',
        content: '<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><worksheet/>',
      },
    ]);
    expect(() => parseSafeXlsxBuffer(xxeZip, { skipAvGateForPreScannedBuffer: true })).toThrow(/DOCTYPE\/ENTITY/i);

    // ZIP bomb simulation: spoofed central-directory uncompSize=64 while real inflated payload > 10 MiB / ratio > 100:1
    const repetitiveBomb = Buffer.alloc(2 * 1024 * 1024, 'A'); // compresses tiny (> 1000:1 ratio!)
    const bombZip = buildTestZip([
      { name: 'xl/worksheets/sheet1.xml', content: repetitiveBomb, method: 8, spoofUncompSize: 64 },
    ]);
    expect(() => parseSafeXlsxBuffer(bombZip, { skipAvGateForPreScannedBuffer: true })).toThrow(
      /compression ratio|safe limit|budget/i
    );
  });

  it('5. neutralizes CSV formula injection payloads on export and rejects formulas in numeric input fields', () => {
    for (const payload of ['=CMD|"/C calc"!A0', '+SUM(1,2)', '-1+1', '@HYPERLINK("http://evil")', '\t=1+1', '\r=1+1']) {
      expect(sanitizeExportCell(payload).startsWith("'")).toBe(true);
    }

    const csv = [
      'property_title,asset_category,city,locality,area_value,floor',
      '=SUM(A1:A2),APARTMENT,Ahmedabad,Bopal,1200,=1+2',
    ].join('\n');
    const preview = buildPortfolioImportPreview({ fileName: 'formulas.csv', content: csv });
    expect(preview.rows[0].issues.some((i) => i.code === 'FORMULA_PREFIX_NEUTRALIZED')).toBe(true);
    expect(preview.rows[0].issues.some((i) => i.code === 'FORMULA_INJECTION_BLOCKED')).toBe(true);

    const exported = exportPortfolioBatchRowsCsv([
      {
        rowNumber: 1,
        propertyTitle: '=CMD|"/C calc"!A0',
        assetCategory: 'RESIDENTIAL_APARTMENT',
        city: 'Ahmedabad',
        locality: '@Bopal',
        standardisedSqFt: 1200,
        areaDefinition: 'CARPET',
        validationStatus: 'WARNING',
        evaluationStatus: 'INSUFFICIENT_EVIDENCE',
        evidenceClassification: 'USER_PROVIDED_DOCUMENT',
      },
    ]);
    expect(exported).toContain(`"'=CMD|""/C calc""!A0"`);
    expect(exported).toContain("'@Bopal");
  });

  it('6. enforces strict tenant isolation (403 cross-tenant, 404 missing) and idempotent batch persistence', async () => {
    const mockDb = {
      institutionalPortfolio: {
        findUnique: vi.fn().mockResolvedValue({ id: 'pf-1', ownerUserId: 'owner-a', name: 'A Pool' }),
      },
      portfolioImportBatch: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
      portfolioImportRow: {
        createMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    } as unknown as PrismaClient;

    await expect(requireOwnedPortfolio(mockDb, 'pf-1', 'owner-a')).resolves.toMatchObject({ id: 'pf-1' });
    await expect(requireOwnedPortfolio(mockDb, 'pf-1', 'owner-b')).rejects.toThrow(PortfolioAccessError);
    await expect(requireOwnedPortfolio(mockDb, 'pf-1', 'owner-b')).rejects.toMatchObject({ statusCode: 403 });

    (mockDb.institutionalPortfolio.findUnique as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null);
    await expect(requireOwnedPortfolio(mockDb, 'pf-missing', 'owner-a')).rejects.toMatchObject({ statusCode: 404 });

    (mockDb.portfolioImportBatch.findUnique as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: 'b-1',
      ownerUserId: 'owner-a',
      portfolioId: 'pf-1',
    });
    await expect(requireOwnedBatch(mockDb, 'b-1', 'owner-b')).rejects.toMatchObject({ statusCode: 403 });

    // Idempotent commit: first call creates, second call deduplicates without creating duplicate rows
    const preview = buildPortfolioImportPreview({
      fileName: 'valid.csv',
      content: 'property_title,asset_category,city,locality,area_value\nFlat 1,APARTMENT,Ahmedabad,South Bopal,1200',
    });
    (mockDb.portfolioImportBatch.findUnique as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null);
    (mockDb.portfolioImportBatch.create as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: 'b-new',
      portfolioId: 'pf-1',
      ownerUserId: 'owner-a',
      totalRows: 1,
      chunkSize: 50,
    });
    const first = await persistPortfolioImportBatch({ db: mockDb, ownerUserId: 'owner-a', portfolioId: 'pf-1', preview });
    expect(first.deduplicated).toBe(false);
    expect(mockDb.portfolioImportRow.createMany).toHaveBeenCalledTimes(1);

    (mockDb.portfolioImportBatch.findUnique as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: 'b-new',
      portfolioId: 'pf-1',
      ownerUserId: 'owner-a',
      totalRows: 1,
      chunkSize: 50,
    });
    const second = await persistPortfolioImportBatch({ db: mockDb, ownerUserId: 'owner-a', portfolioId: 'pf-1', preview });
    expect(second.deduplicated).toBe(true);
    expect(mockDb.portfolioImportBatch.create).toHaveBeenCalledTimes(1);
  });

  it('7. plans compact (< 1 KB) chunk jobs for 100, 500, 1,000, and 10,000 rows and rejects 10,001 rows', () => {
    for (const total of [100, 500, 1_000, 10_000]) {
      const jobs = buildPortfolioChunkJobPayloads({
        batchId: 'batch-scale',
        portfolioId: 'pf-scale',
        totalRows: total,
        chunkSize: 50,
      });
      expect(jobs).toHaveLength(total / 50);
      const maxPayloadBytes = Math.max(...jobs.map((j) => Buffer.byteLength(JSON.stringify(j.payload), 'utf8')));
      expect(maxPayloadBytes).toBeLessThan(1024); // strictly far below BackgroundJob 64 KB cap!
      const uniqueKeys = new Set(jobs.map((j) => j.idempotencyKey));
      expect(uniqueKeys.size).toBe(jobs.length);
    }

    const tooMany = ['property_title,asset_category,city,locality,area_value'];
    for (let i = 1; i <= MAX_PORTFOLIO_IMPORT_ROWS + 1; i++) {
      tooMany.push(`Flat ${i},APARTMENT,Ahmedabad,South Bopal,1200`);
    }
    expect(() =>
      parseAndValidatePortfolioCsv({ rawCsv: tooMany.join('\n') })
    ).toThrow(/maximum allowed data rows/i);
    expect(XLSX_MAX_DATA_ROWS).toBe(10_000);
  });

  it('8. reuses existing valuation pipeline preserving canonical Factor 7/10, USER_PROVIDED provenance, and INSUFFICIENT_EVIDENCE abstention', () => {
    const asset = buildPortfolioImportPreview({
      fileName: 'single.csv',
      content: 'property_title,asset_category,city,locality,area_value,asking_price_rupees\nFlat 1,APARTMENT,Ahmedabad,South Bopal,1200,11000000',
    }).rows[0].normalizedInput!;

    // No verified registered deeds -> MUST abstain cleanly (asking price separated, Factor 7 legal gate null, Factor 10 value driver!)
    const abstained = evaluatePortfolioRowWithExistingPipeline({ asset });
    expect(abstained.evaluationStatus).toBe('INSUFFICIENT_EVIDENCE');
    expect(abstained.estimatedMarketValueRupees).toBeNull();
    expect(abstained.evidenceClassification).toBe('USER_PROVIDED_DOCUMENT');
    expect(abstained.factor7LegalGateStatus).toBe('SEPARATED_RISK_GATE');
    expect(abstained.factor7Score).toBeNull();
    expect(abstained.factor10Domain).toBe('VALUE_DRIVER');
    expect(abstained.factor10Score).toBeNull(); // F-01 + zero fabrication preserved!
    expect(abstained.askingListingSeparatedCount).toBe(1);

    // With 3 independently supplied verified registered deeds -> produces reconciled estimate
    const evaluated = evaluatePortfolioRowWithExistingPipeline({
      asset,
      verifiedComparables: [
        makeVerifiedDeed('d1', 'DEED-1'),
        makeVerifiedDeed('d2', 'DEED-2'),
        makeVerifiedDeed('d3', 'DEED-3'),
      ],
    });
    expect(evaluated.estimatedMarketValueRupees).toBeGreaterThan(0);
    expect(evaluated.comparableEvidenceCount).toBe(3);
    expect(evaluated.evidenceClassification).toBe('USER_PROVIDED_DOCUMENT'); // never upgraded silently
    expect(evaluated.factor7Score).toBeNull();
  });

  it('9. autoDetectColumnMapping supports common institutional aliases cleanly', () => {
    const mapping = autoDetectColumnMapping([
      'Client Ref',
      'Asset Name',
      'Property Type',
      'Town',
      'Corridor',
      'Carpet Area SqFt',
      'Measurement Unit',
      'Bigha Type',
      'FP No',
    ]);
    expect(mapping.externalAssetId).toBe('Client Ref');
    expect(mapping.propertyTitle).toBe('Asset Name');
    expect(mapping.assetCategory).toBe('Property Type');
    expect(mapping.city).toBe('Town');
    expect(mapping.locality).toBe('Corridor');
    expect(mapping.areaValue).toBe('Carpet Area SqFt');
    expect(mapping.areaUnit).toBe('Measurement Unit');
    expect(mapping.regionalBighaVariant).toBe('Bigha Type');
    expect(mapping.surveyOrPlotNumber).toBe('FP No');
  });
});

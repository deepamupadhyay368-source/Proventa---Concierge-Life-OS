import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  STAGE4E_CONNECTORS,
  garviStatutoryObservationSchema,
  gujaratInfraObservationSchema,
  safeFetchDocument,
  validateConnectorUrl,
} from '@/lib/data-intelligence/connectors/connector-framework';
import { parseCpwdCostScheduleText } from '@/lib/data-intelligence/connectors/cpwd-connector';
import { parseGmrcOperationalStationsHtml } from '@/lib/data-intelligence/connectors/gmrc-connector';
import {
  detectGarviIndex2Blocker,
  parseGarviDailyRegistrationStatsHtml,
} from '@/lib/data-intelligence/connectors/garvi-connector';
import {
  discoverGujaratPublicPdfs,
  parseNhsrclStationsHtml,
} from '@/lib/data-intelligence/connectors/gujarat-infra-connector';

const { mockDb, mockSystemSetting, mockPriceObs, mockInfraAsset, mockCostBenchmark, mockAuditEvent } = vi.hoisted(() => {
  const systemSetting = {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    upsert: vi.fn(),
    update: vi.fn(),
  };
  const priceObservation = {
    findFirst: vi.fn(),
    create: vi.fn(),
  };
  const infrastructureAsset = {
    findFirst: vi.fn(),
    create: vi.fn(),
  };
  const valuationCostBenchmark = {
    findFirst: vi.fn(),
    create: vi.fn(),
  };
  const valuationAuditEvent = {
    findMany: vi.fn(),
    create: vi.fn(),
  };
  const projectCandidate = {
    findUnique: vi.fn().mockResolvedValue(null),
    update: vi.fn().mockResolvedValue({}),
  };
  const sourceDocument = {
    updateMany: vi.fn().mockResolvedValue({ count: 0 }),
  };
  const evidenceAuditLog = {
    create: vi.fn().mockResolvedValue({ id: 'ev-audit-1' }),
  };
  const db: Record<string, unknown> = {
    systemSetting,
    priceObservation,
    infrastructureAsset,
    valuationCostBenchmark,
    valuationAuditEvent,
    projectCandidate,
    sourceDocument,
    evidenceAuditLog,
  };
  db.$transaction = vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(db));
  return {
    mockDb: db,
    mockSystemSetting: systemSetting,
    mockPriceObs: priceObservation,
    mockInfraAsset: infrastructureAsset,
    mockCostBenchmark: valuationCostBenchmark,
    mockAuditEvent: valuationAuditEvent,
  };
});

vi.mock('@/lib/db', () => ({
  db: mockDb,
}));

describe('Stage 5 — Autonomous Acquisition Connectors, Classifiers & Invariants', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registers GARVI_STATUTORY & GUJARAT_INFRA alongside existing connectors with strict allowlists', () => {
    expect(Object.keys(STAGE4E_CONNECTORS)).toHaveLength(7);
    expect(validateConnectorUrl('https://garvi.gujarat.gov.in/Download/HelpFile/gARVI_SRO_Office_list.xlsx', 'GARVI_STATUTORY').allowed).toBe(true);
    expect(validateConnectorUrl('https://evil.example.com/SRO.xlsx', 'GARVI_STATUTORY').allowed).toBe(false);
    expect(validateConnectorUrl('https://api.giftgujarat.in/public/rti/RTI_Manual_06_05_26.pdf', 'GUJARAT_INFRA').allowed).toBe(true);
    expect(validateConnectorUrl('http://127.0.0.1:8080/internal', 'GUJARAT_INFRA').allowed).toBe(false);
  });

  it('rejects XLSX uploads without PK OOXML magic bytes', async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response('not a zip file', {
        status: 200,
        headers: {
          'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
      });
    const res = await safeFetchDocument({
      connectorId: 'GARVI_STATUTORY',
      url: 'https://garvi.gujarat.gov.in/Download/HelpFile/gARVI_SRO_Office_list.xlsx',
      fetchImpl: fakeFetch,
      maxAttempts: 1,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('INVALID_XLSX_MAGIC_BYTES');
    }
  });

  it('parses CPWD DSR14 concatenated basic material rates across building domains without quote/quality claims', () => {
    const dsrSample = [
      '0318Bitumen felt fibre base: As per IS 7193 Grade I sqm 70.00',
      '4001Stainless steel (Grade-304) hollow section kg 350.00',
      '4006Pressed steel door frames Profile B metre 230.00',
      '6001White marble slab Makrana 18 mm thick sqm 2000.00',
      '7004Vitreous china flat back wash basin 450x300 mm each 425.00',
    ].join('');

    const parsed = parseCpwdCostScheduleText({
      text: dsrSample,
      scheduleEdition: 'CPWD DSR14',
      scheduleYear: 2014,
      publicationDateIso: null,
      sourceDocumentUrl: 'https://cpwd.gov.in/WriteReadData/Publication/DSR14.pdf',
      documentSha256: 'a'.repeat(64),
      maxRecords: 20,
    });

    expect(parsed.validatedRecords).toHaveLength(5);
    const categories = parsed.validatedRecords.map((r) => r.payload.category);
    expect(categories).toContain('WATERPROOFING_AND_ENVELOPE');
    expect(categories).toContain('REINFORCEMENT_STEEL');
    expect(categories).toContain('DOORS_AND_WINDOWS');
    expect(categories).toContain('FLOORING_AND_FINISHES');
    expect(categories).toContain('PLUMBING');
    for (const rec of parsed.validatedRecords) {
      expect(rec.payload.isActualContractorQuote).toBe(false);
      expect(rec.payload.provesInstalledQuality).toBe(false);
      expect(rec.payload.currency).toBe('INR');
    }
  });

  it('strictly classifies GMRC stations tagged (WORK IN PROGRESS) as UNDER_CONSTRUCTION (never OPERATIONAL)', () => {
    const html = `
      <select>
        <option value="1">Vastral Gam</option>
        <option value="54">Gift City</option>
        <option value="59">Airport (WORK IN PROGRESS)</option>
        <option value="60">GIFT City House (WORK IN PROGRESS)</option>
      </select>
    `;
    const parsed = parseGmrcOperationalStationsHtml({
      html,
      sourceDocumentUrl: 'https://www.gujaratmetrorail.com/ahmedabad/route-and-fares/',
      documentSha256: 'b'.repeat(64),
      maxRecords: 80,
    });

    expect(parsed.validatedRecords).toHaveLength(4);
    const giftOp = parsed.validatedRecords.find((r) => r.payload.milestoneOrStationName === 'Gift City Metro Station');
    const airportWip = parsed.validatedRecords.find((r) => r.payload.milestoneOrStationName === 'Airport Metro Station');
    expect(giftOp?.payload.status).toBe('OPERATIONAL');
    expect(giftOp?.payload.maySupportConfirmedConnectivityClaim).toBe(true);
    expect(airportWip?.payload.status).toBe('UNDER_CONSTRUCTION');
    expect(airportWip?.payload.maySupportConfirmedConnectivityClaim).toBe(false);
  });

  it('detects CAPTCHA + OTP blocking on gARVI Index-2 lookup and extracts aggregate registration stats safely', () => {
    const blocked = detectGarviIndex2Blocker('<input name="ctl00$MainContent$BtnSendOTP" /><input name="ImageButton1" />');
    expect(blocked.blocked).toBe(true);
    expect(blocked.reason).toContain('BLOCKED_REQUIRES_HUMAN_OR_PERMISSION');

    const statsHtml = `
      <table>
        <thead><tr><th>Sr No.</th><th>Property Type</th><th>Total Applications Received</th><th>Total Number of Applications processed</th></tr></thead>
        <tbody><tr><td>1</td><td>Property Registration</td><td>5156595</td><td>5122117</td></tr></tbody>
      </table>
    `;
    const stats = parseGarviDailyRegistrationStatsHtml({
      html: statsHtml,
      sourceDocumentUrl: 'https://garvi.gujarat.gov.in/FrmDailyData_New.aspx',
      documentSha256: 'c'.repeat(64),
      asOfDateIso: '2026-12-01',
    });
    expect(stats.validatedRecords).toHaveLength(1);
    expect(stats.validatedRecords[0].payload.treatedAsIndividualTransaction).toBe(false);
    expect(stats.validatedRecords[0].payload.metricsJson.applicationsReceived).toBe(5156595);

    expect(
      garviStatutoryObservationSchema.safeParse({
        ...stats.validatedRecords[0].payload,
        treatedAsIndividualTransaction: true,
      }).success
    ).toBe(false);
  });

  it('extracts NHSRCL Bullet Train Gujarat corridor stations as UNDER_CONSTRUCTION and normalizes R&B backslash URLs', () => {
    const nhsrclHtml = `
      <div>1 Sabarmati 2 Amdavad 3 Anand-Nadiad 4 Vadodara 5 Bharuch 6 Surat 7 Bilimora 8 Vapi 9 Boisar 12 Mumbai</div>
    `;
    const parsed = parseNhsrclStationsHtml({
      html: nhsrclHtml,
      sourceDocumentUrl: 'https://www.nhsrcl.in/all-stations.aspx',
      documentSha256: 'd'.repeat(64),
      onlyGujarat: true,
    });
    expect(parsed.validatedRecords).toHaveLength(8);
    expect(parsed.validatedRecords.every((r) => r.payload.status === 'UNDER_CONSTRUCTION')).toBe(true);
    expect(parsed.validatedRecords.every((r) => r.payload.maySupportConfirmedConnectivityClaim === false)).toBe(true);

    const rnbPdfs = discoverGujaratPublicPdfs(
      `<a href="\\OtherFile\\R&B_Capital_BHMS_EAP_GuideLine_Buildings_29_09_2026_R0.pdf">Guideline</a><a href="https://untrusted.example.com/bad.pdf">Bad</a>`,
      'https://rnb.gujarat.gov.in/',
      ['rnb.gujarat.gov.in']
    );
    expect(rnbPdfs).toHaveLength(1);
    expect(rnbPdfs[0].url).toBe('https://rnb.gujarat.gov.in/OtherFile/R&B_Capital_BHMS_EAP_GuideLine_Buildings_29_09_2026_R0.pdf');

    expect(
      gujaratInfraObservationSchema.safeParse({
        datasetClass: 'PROJECT_SPECIFICATION',
        authority: 'GUJARAT_RNB',
        corridorOrProjectName: 'R&B',
        milestoneOrAssetName: 'Building SOP',
        city: 'Gujarat',
        status: 'SPECIFICATION_GUIDELINE',
        maySupportConfirmedConnectivityClaim: true,
        provesInstalledQuality: false,
        publicationOrMilestoneDateIso: null,
        sourceDocumentUrl: rnbPdfs[0].url,
        documentSha256: 'e'.repeat(64),
      }).success
    ).toBe(false);
  });

  it('routes approved non-plinth CPWD DSR material items to material_price_observations rather than val_cost_benchmarks or AVM', async () => {
    const { applyHumanReviewDecision } = await import('@/lib/data-intelligence/connectors/live-extraction-runner');
    const candPayload = {
      id: 'cpwd-dsr14-4001',
      connectorId: 'CPWD',
      sourceCode: 'STAGE4E_CPWD_COST_SCHEDULES',
      datasetClass: 'CONSTRUCTION_COST_REFERENCE',
      title: '[CPWD 4001] Stainless steel (Grade-304) hollow section',
      localityOrRegion: 'India (CPWD Schedule Reference)',
      districtOrState: 'National',
      sourceDocumentUrl: 'https://cpwd.gov.in/WriteReadData/Publication/DSR14.pdf',
      documentSha256: 'f'.repeat(64),
      retrievedAtIso: '2026-12-01T15:00:00.000Z',
      dedupeKey: 'dedupe1234',
      reviewStatus: 'HUMAN_REVIEW',
      reviewerNotes: null,
      reviewedByUserId: null,
      reviewedAtIso: null,
      ingestedTargetTable: null,
      ingestedTargetId: null,
      observation: {
        datasetClass: 'CONSTRUCTION_COST_REFERENCE',
        isActualContractorQuote: false,
        provesInstalledQuality: false,
        currency: 'INR',
        scheduleEdition: 'CPWD DSR14',
        scheduleYear: 2014,
        publicationDateIso: null,
        itemCode: '4001',
        itemDescription: 'Stainless steel (Grade-304) hollow section round/square tubes',
        category: 'REINFORCEMENT_STEEL',
        unit: 'KG',
        rateInr: 350,
        sourceDocumentUrl: 'https://cpwd.gov.in/WriteReadData/Publication/DSR14.pdf',
        documentSha256: 'f'.repeat(64),
      },
      versionHistory: [],
      reviewHistory: [],
      createdAtIso: '2026-12-01T15:00:00.000Z',
      updatedAtIso: '2026-12-01T15:00:00.000Z',
    };

    mockSystemSetting.findUnique
      .mockResolvedValueOnce({ key: 'stage4e:candidate:cpwd-dsr14-4001', value: JSON.stringify(candPayload) })
      .mockResolvedValueOnce(null);
    mockPriceObs.findFirst.mockResolvedValueOnce(null);
    mockPriceObs.create.mockResolvedValueOnce({ id: 'mpo-1' });
    mockAuditEvent.create.mockResolvedValueOnce({ id: 'audit-1' });

    const res = await applyHumanReviewDecision({
      candidateId: 'cpwd-dsr14-4001',
      action: 'APPROVE_AND_INGEST',
      reason: 'Stage 5 unit check: verified DSR14 steel material schedule rate.',
      reviewerUserId: 'admin-user-1',
    });

    expect(res.ingestedTargetTable).toBe('material_price_observations');
    expect(mockCostBenchmark.create).not.toHaveBeenCalled();
    expect(mockPriceObs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organisationId: null,
          materialCategorySlug: 'reinforcement-steel',
          sourceType: 'PUBLIC_MARKET_REF',
          unit: 'KG',
          basePriceUnitPaise: BigInt(35000),
          specificationsJson: expect.objectContaining({
            isActualContractorQuote: false,
            provesInstalledQuality: false,
            chainStage: 'SPECIFIED_SCHEDULE_BENCHMARK',
          }),
        }),
      })
    );
  });
});

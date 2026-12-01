/**
 * PROVENTA — Stage 4E Automated Fixture & Security Test Suite
 *
 * LABEL: FIXTURE TESTS (deterministic offline verification of security guards,
 * parsers, schemas, normalisation, retry/DLQ, and RBAC).
 * Live network retrieval & staging DB approval verification is executed separately
 * by scripts/stage4e-live-e2e-verification.ts and documented in the Stage 4E evidence packages.
 */

import { describe, expect, it, vi } from 'vitest';
import {
  audaPlanningObservationSchema,
  computeRetryBackoffMs,
  computeSha256,
  cpwdCostItemSchema,
  gmrcInfrastructureObservationSchema,
  gujReraDisclosureObservationSchema,
  macroMarketIndicatorSchema,
  normalizeIndianDateToIso,
  normalizeMeasurementUnit,
  safeFetchDocument,
  validateConnectorUrl,
  validateContentType,
  validatePdfSafety,
} from '@/lib/data-intelligence/connectors/connector-framework';
import {
  discoverCpwdSchedulePdfs,
  parseCpwdCostScheduleText,
} from '@/lib/data-intelligence/connectors/cpwd-connector';
import {
  discoverNhbResidexReleasePdfs,
  parseNhbResidexReleaseText,
  parseRbiHpiReleaseText,
} from '@/lib/data-intelligence/connectors/rbi-nhb-connector';
import {
  parseAudaDevelopmentPlanHtml,
  parseAudaTpSchemeHtml,
} from '@/lib/data-intelligence/connectors/auda-connector';
import {
  classifyGmrcStatusFromText,
  parseGmrcMilestonesHtml,
  parseGmrcOperationalStationsHtml,
  parseGmrcPressNoteText,
} from '@/lib/data-intelligence/connectors/gmrc-connector';
import {
  detectGujReraAccessBlocker,
  parseGujReraPublicDisclosureHtml,
} from '@/lib/data-intelligence/connectors/gujrera-connector';

const SAMPLE_SHA = computeSha256('stage4e-fixture-document');

describe('Stage 4E Fixture Tests — Security, SSRF, Redirect, MIME, Size & PDF Safety Guards', () => {
  it('blocks non-HTTPS, credentials, private/metadata IPs, and unapproved external hosts', () => {
    expect(validateConnectorUrl('http://cpwd.gov.in/doc.pdf', 'CPWD').allowed).toBe(false);
    expect(validateConnectorUrl('https://user:pass@cpwd.gov.in/doc.pdf', 'CPWD').allowed).toBe(false);
    expect(validateConnectorUrl('https://169.254.169.254/latest/meta-data', 'CPWD').allowed).toBe(false);
    expect(validateConnectorUrl('https://127.0.0.1/admin', 'AUDA').allowed).toBe(false);
    expect(validateConnectorUrl('https://localhost:3000/api', 'GMRC').allowed).toBe(false);
    expect(validateConnectorUrl('https://10.0.0.5/internal', 'RBI_NHB').allowed).toBe(false);
    expect(validateConnectorUrl('https://[::1]/secret', 'GUJRERA').allowed).toBe(false);
    expect(validateConnectorUrl('https://evil.example.com/spoof.pdf', 'CPWD').allowed).toBe(false);
    expect(validateConnectorUrl('https://www.auda.org.in/TPScheme.aspx', 'AUDA').allowed).toBe(true);
  });

  it('blocks redirect-based SSRF to metadata IP or unapproved external domain', async () => {
    const fakeRedirectToMetadata: typeof fetch = vi.fn(async () =>
      new Response(null, {
        status: 302,
        headers: { location: 'http://169.254.169.254/latest/meta-data' },
      })
    );
    const res1 = await safeFetchDocument({
      connectorId: 'CPWD',
      url: 'https://cpwd.gov.in/WriteReadData/Publication/PAR2012.pdf',
      fetchImpl: fakeRedirectToMetadata,
      sleepImpl: async () => {},
    });
    expect(res1.ok).toBe(false);
    if (!res1.ok) {
      expect(res1.errorCode).toContain('REDIRECT_');
      expect(res1.deadLettered).toBe(true);
    }

    const fakeRedirectExternal: typeof fetch = vi.fn(async () =>
      new Response(null, {
        status: 301,
        headers: { location: 'https://unapproved-tracker.example.net/file.pdf' },
      })
    );
    const res2 = await safeFetchDocument({
      connectorId: 'AUDA',
      url: 'https://www.auda.org.in/TPScheme.aspx',
      fetchImpl: fakeRedirectExternal,
      sleepImpl: async () => {},
    });
    expect(res2.ok).toBe(false);
    if (!res2.ok) {
      expect(res2.errorCode).toContain('UNAPPROVED_HOST_BLOCKED');
    }
  });

  it('enforces MIME allowlist, 10 MB payload cap, PDF magic bytes, and active-script quarantine', async () => {
    expect(validateContentType('application/pdf; charset=binary').allowed).toBe(true);
    expect(validateContentType('application/octet-stream').allowed).toBe(false);
    expect(validateContentType('application/zip').allowed).toBe(false);
    expect(validateContentType(null).allowed).toBe(false);

    // Oversized Content-Length rejected before body consumption
    const oversizedFetch: typeof fetch = vi.fn(async () =>
      new Response('tiny', {
        status: 200,
        headers: {
          'content-type': 'application/pdf',
          'content-length': String(15 * 1024 * 1024),
        },
      })
    );
    const sizeRes = await safeFetchDocument({
      connectorId: 'CPWD',
      url: 'https://cpwd.gov.in/WriteReadData/Publication/Huge.pdf',
      fetchImpl: oversizedFetch,
      sleepImpl: async () => {},
    });
    expect(sizeRes.ok).toBe(false);
    if (!sizeRes.ok) expect(sizeRes.errorCode).toBe('PAYLOAD_EXCEEDS_MAX_BYTES');

    // Invalid PDF magic bytes rejected
    expect(validatePdfSafety(Buffer.from('<html>Not a PDF</html>')).valid).toBe(false);
    // Active /JavaScript PDF quarantined
    expect(validatePdfSafety(Buffer.from('%PDF-1.7\n1 0 obj << /JavaScript (app.alert(1)) >> endobj')).valid).toBe(false);
    expect(validatePdfSafety(Buffer.from('%PDF-1.7\n1 0 obj << /Launch /F (cmd.exe) >> endobj')).valid).toBe(false);
    // Clean minimal PDF passes
    expect(validatePdfSafety(Buffer.from('%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\n%%EOF')).valid).toBe(true);
  });

  it('retries transient HTTP 503 with exponential backoff and dead-letters when retries are exhausted', async () => {
    expect(computeRetryBackoffMs(1)).toBe(500);
    expect(computeRetryBackoffMs(2)).toBe(1000);
    expect(computeRetryBackoffMs(3)).toBe(2000);

    let calls = 0;
    const flakyFetch: typeof fetch = vi.fn(async () => {
      calls++;
      if (calls === 1) return new Response('Service Unavailable', { status: 503 });
      return new Response('<html><body>Recovered</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    });
    const okRes = await safeFetchDocument({
      connectorId: 'AUDA',
      url: 'https://www.auda.org.in/TPScheme.aspx',
      fetchImpl: flakyFetch,
      sleepImpl: async () => {},
      maxAttempts: 3,
    });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.attemptsUsed).toBe(2);
      expect(okRes.sha256).toHaveLength(64);
    }

    const always503: typeof fetch = vi.fn(async () => new Response('Down', { status: 503 }));
    const dlqRes = await safeFetchDocument({
      connectorId: 'GMRC',
      url: 'https://www.gujaratmetrorail.com/ahmedabad/',
      fetchImpl: always503,
      sleepImpl: async () => {},
      maxAttempts: 2,
    });
    expect(dlqRes.ok).toBe(false);
    if (!dlqRes.ok) {
      expect(dlqRes.attemptsUsed).toBe(2);
      expect(dlqRes.deadLettered).toBe(true);
      expect(dlqRes.errorCode).toBe('HTTP_TRANSIENT_503');
    }
  });

  it('normalises Indian dates and units deterministically and preserves null for invalid inputs', () => {
    expect(normalizeIndianDateToIso('04/12/2019')).toBe('2019-12-04');
    expect(normalizeIndianDateToIso('27.11.2026')).toBe('2026-11-27');
    expect(normalizeIndianDateToIso('28th November 2026')).toBe('2026-11-28');
    expect(normalizeIndianDateToIso('March 14, 2015')).toBe('2015-03-14');
    expect(normalizeIndianDateToIso('')).toBeNull();
    expect(normalizeIndianDateToIso('N/A')).toBeNull();
    expect(normalizeIndianDateToIso('99/99/2099')).toBeNull();

    expect(normalizeMeasurementUnit('Sq.m.')).toBe('SQ_M');
    expect(normalizeMeasurementUnit('per sq. ft')).toBe('SQ_FT');
    expect(normalizeMeasurementUnit('Cum')).toBe('CU_M');
    expect(normalizeMeasurementUnit('meter')).toBe('RUNNING_M');
    expect(normalizeMeasurementUnit('')).toBeNull();
  });
});

describe('Stage 4E Fixture Tests — Five Source-Specific Deterministic Parsers & Invariants', () => {
  it('A. CPWD connector discovers PAR/DSR PDFs, parses INR rates, collapses duplicates, and rejects malformed rows', () => {
    const html = `
      <a href="/WriteReadData/Publication/PAR2012.pdf">2012</a>
      <a href="/WriteReadData/Publication/SupplementPAR14_SplEnM.pdf">2014</a>
      <a href="/WriteReadData/Publication/DSR_Vol_1_Hindi_2018.pdf">Hindi</a>
    `;
    const pdfs = discoverCpwdSchedulePdfs(html);
    expect(pdfs.length).toBe(2); // Hindi skipped
    expect(pdfs[0].url).toContain('PAR2012.pdf');

    const scheduleText = [
      '5.1 Supplying installation testing and commissioning of online UPS system with 30 minutes backup i/c batteries. 20000/- per KVA',
      '5.1 Supplying installation testing and commissioning of online UPS system with 30 minutes backup i/c batteries. 20000/- per KVA',
      '6.1 Supplying installation testing and commissioning of Energy Efficient Central AC Plants 75000/- per TR',
      '9.1 | Malformed non-numeric rate item | Sqm | TBD',
    ].join('\n');

    const parsed = parseCpwdCostScheduleText({
      text: scheduleText,
      scheduleEdition: 'CPWD SupplementPAR12_SplEnM',
      scheduleYear: 2012,
      publicationDateIso: null,
      sourceDocumentUrl: 'https://cpwd.gov.in/WriteReadData/Publication/SupplementPAR12_SplEnM.pdf',
      documentSha256: SAMPLE_SHA,
    });

    expect(parsed.validatedRecords.length).toBe(2);
    expect(parsed.duplicatesCollapsed).toBe(1);
    expect(parsed.rejectedRecords.length).toBe(1);
    expect(parsed.validatedRecords[0].payload.currency).toBe('INR');
    expect(parsed.validatedRecords[0].payload.isActualContractorQuote).toBe(false);
    expect(parsed.validatedRecords[0].payload.provesInstalledQuality).toBe(false);
    expect(parsed.validatedRecords[0].payload.publicationDateIso).toBeNull();
    expect(cpwdCostItemSchema.safeParse(parsed.validatedRecords[0].payload).success).toBe(true);
  });

  it('B. RBI HPI & NHB RESIDEX parsers keep national vs city separate and never treat macro indices as transactions', () => {
    const nhbHtml = `<a href="/DataUploadFormats/PressRelease_English/Press Release April-June 2026.pdf">April-June, 2026</a>`;
    const discovered = discoverNhbResidexReleasePdfs(nhbHtml);
    expect(discovered[0].url).toBe('https://residex.nhbonline.org.in/DataUploadFormats/PressRelease_English/Press%20Release%20April-June%202026.pdf');

    const nhbFixtureText = `
      The 50 city HPI based on valuation prices recorded an annual increase (Y-o-Y) of 7.0% during Q1 FY 2026-27.
      Ahmedabad (7.9%), Bengaluru (21.5%), Pune (3.7%) recorded increase in the index on an annual basis.
      On a sequential (Q-o-Q) basis, the 50-city index registered an expansion of 2.7% in Apr-Jun 2026.
      During Q1 FY27, significant sequential increase is observed for Bengaluru (7.2%).
    `;
    const nhbParsed = parseNhbResidexReleaseText({
      text: nhbFixtureText,
      quarterLabelHint: 'April-June 2026',
      sourceDocumentUrl: discovered[0].url,
      documentSha256: SAMPLE_SHA,
    });

    const composite = nhbParsed.validatedRecords.find((r) => r.payload.geographicLevel === 'NATIONAL_COMPOSITE');
    const ahmedabad = nhbParsed.validatedRecords.find((r) => r.payload.regionName === 'Ahmedabad');
    const bengaluru = nhbParsed.validatedRecords.find((r) => r.payload.regionName === 'Bengaluru');

    expect(composite?.payload.yoyChangePct).toBe(7.0);
    expect(composite?.payload.qoqChangePct).toBe(2.7);
    expect(ahmedabad?.payload.geographicLevel).toBe('CITY');
    expect(ahmedabad?.payload.yoyChangePct).toBe(7.9);
    expect(ahmedabad?.payload.qoqChangePct).toBeNull();
    expect(bengaluru?.payload.yoyChangePct).toBe(21.5);
    expect(bengaluru?.payload.qoqChangePct).toBe(7.2);
    expect(ahmedabad?.payload.treatedAsIndividualTransaction).toBe(false);

    const rbiText =
      'November 30, 2026: All-India House Price Index (HPI) for Q2:2026-27 (base year: 2022-23) stood at 120.50, registering annual growth of 5.5 per cent and sequential increase of 1.9 per cent.';
    const rbiParsed = parseRbiHpiReleaseText({
      text: rbiText,
      sourceDocumentUrl: 'https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=99999',
      documentSha256: SAMPLE_SHA,
    });
    expect(rbiParsed.validatedRecords).toHaveLength(1);
    expect(rbiParsed.validatedRecords[0].payload.indexValue).toBe(120.5);
    expect(rbiParsed.validatedRecords[0].payload.yoyChangePct).toBe(5.5);
    expect(rbiParsed.validatedRecords[0].payload.qoqChangePct).toBe(1.9);
    expect(macroMarketIndicatorSchema.safeParse(rbiParsed.validatedRecords[0].payload).success).toBe(true);
  });

  it('C. AUDA parser strictly separates PROPOSED_DRAFT vs PRELIMINARY vs APPROVED_EFFECTIVE schemes', () => {
    const tpHtml = `
      <table>
        <tr><th>Sr. No.</th><th>T.P.S. No</th><th>Area/Village</th><th>Date of Sanction of Draft T.P. Scheme</th><th>Date of Sanction of Preliminary Scheme</th><th>Date of Sanction of Final Scheme</th><th>"F" Form</th></tr>
        <tr><td>1</td><td>419</td><td>ASLALI</td><td>04/12/2019</td><td></td><td></td><td><a href="/uploads/TPScheme/419.pdf">Click</a></td></tr>
        <tr><td>2</td><td>116</td><td>BOPAL</td><td>12/05/2010</td><td>18/08/2015</td><td>22/03/2021</td><td><a href="/uploads/TPScheme/116.pdf">Click</a></td></tr>
      </table>
    `;
    const tpParsed = parseAudaTpSchemeHtml({
      html: tpHtml,
      sourceDocumentUrl: 'https://www.auda.org.in/TPScheme.aspx',
      documentSha256: SAMPLE_SHA,
    });
    expect(tpParsed.validatedRecords).toHaveLength(2);
    const draft = tpParsed.validatedRecords.find((r) => r.payload.schemeOrZoneIdentifier === 'TPS-419')!;
    const approved = tpParsed.validatedRecords.find((r) => r.payload.schemeOrZoneIdentifier === 'TPS-116')!;
    expect(draft.payload.statutoryStatus).toBe('PROPOSED_DRAFT');
    expect(draft.payload.isApprovedEffective).toBe(false);
    expect(draft.payload.finalSanctionDateIso).toBeNull();
    expect(approved.payload.statutoryStatus).toBe('APPROVED_EFFECTIVE');
    expect(approved.payload.isApprovedEffective).toBe(true);
    expect(approved.payload.finalSanctionDateIso).toBe('2021-03-22');

    // Schema invariant blocks marking PROPOSED_DRAFT as isApprovedEffective=true
    const illegal = audaPlanningObservationSchema.safeParse({
      ...draft.payload,
      isApprovedEffective: true,
    });
    expect(illegal.success).toBe(false);

    const dpHtml = `
      <table>
        <tr><th></th><th>Zones</th><th>Codes</th><th>Area in Sq Km</th></tr>
        <tr><td>1</td><td>Residential Zone I</td><td>R1</td><td>249.5</td></tr>
      </table>
    `;
    const dpParsed = parseAudaDevelopmentPlanHtml({
      html: dpHtml,
      sourceDocumentUrl: 'https://www.auda.org.in/Content/development-46',
      documentSha256: SAMPLE_SHA,
    });
    expect(dpParsed.validatedRecords).toHaveLength(1);
    expect(dpParsed.validatedRecords[0].payload.areaValue).toBe(249.5);
    expect(dpParsed.validatedRecords[0].payload.areaUnit).toBe('SQ_KM');
  });

  it('D. GMRC parser strictly classifies ANNOUNCED / UNDER_CONSTRUCTION / TRIAL_RUN vs OPERATIONAL', () => {
    expect(classifyGmrcStatusFromText('Bhoomi Poojan of East West Corridor')).toBe('UNDER_CONSTRUCTION');
    expect(classifyGmrcStatusFromText('Part Loan agreement signed with JICA')).toBe('APPROVED');
    expect(classifyGmrcStatusFromText('Phase-2 metro trial run next month')).toBe('TRIAL_RUN');
    expect(classifyGmrcStatusFromText('Sabarmati Railway Metro Station will become operational')).toBe('OPERATIONAL');

    const noteParsed = parseGmrcPressNoteText({
      text: 'Press Note 27.11.2026 GMRC announces that from 28th November 2026, Sabarmati Railway Metro Station will become operational serving APMC and Gift City.',
      sourceDocumentUrl: 'https://www.gujaratmetrorail.com/ahmedabad/wp-content/uploads/2026/06/Press-Note-Eng-on-27.11.2026.pdf',
      documentSha256: SAMPLE_SHA,
    });
    expect(noteParsed.validatedRecords[0].payload.status).toBe('OPERATIONAL');
    expect(noteParsed.validatedRecords[0].payload.maySupportConfirmedConnectivityClaim).toBe(true);
    expect(noteParsed.validatedRecords[0].payload.effectiveOrMilestoneDateIso).toBe('2026-11-28');

    const stationHtml = `<select><option value="1">Vastral Gam</option><option value="1">Vastral Gam</option><option value="2">Thaltej Gam</option></select>`;
    const stationParsed = parseGmrcOperationalStationsHtml({
      html: stationHtml,
      sourceDocumentUrl: 'https://www.gujaratmetrorail.com/ahmedabad/route-and-fares/',
      documentSha256: SAMPLE_SHA,
    });
    expect(stationParsed.validatedRecords).toHaveLength(2);
    expect(stationParsed.duplicatesCollapsed).toBe(1);

    const msHtml = `<p>March 14, 2015 01 Ahmedabad Phase-I Bhoomi Poojan of East West Corridor by Hon'ble Chief Minister March 6, 2019 05 Ahmedabad Phase-I Inauguration of metro rail services from Vastral Gam Station</p>`;
    const msParsed = parseGmrcMilestonesHtml({
      html: msHtml,
      sourceDocumentUrl: 'https://www.gujaratmetrorail.com/milestones2/',
      documentSha256: SAMPLE_SHA,
    });
    expect(msParsed.validatedRecords.some((r) => r.payload.status === 'UNDER_CONSTRUCTION' && !r.payload.maySupportConfirmedConnectivityClaim)).toBe(true);
    expect(msParsed.validatedRecords.some((r) => r.payload.status === 'OPERATIONAL' && r.payload.maySupportConfirmedConnectivityClaim)).toBe(true);

    // Schema invariant forbids non-operational claim of confirmed connectivity
    const badInfra = gmrcInfrastructureObservationSchema.safeParse({
      ...noteParsed.validatedRecords[0].payload,
      status: 'ANNOUNCED',
      maySupportConfirmedConnectivityClaim: true,
    });
    expect(badInfra.success).toBe(false);
  });

  it('E. GujRERA connector detects SPA/CAPTCHA gates honestly and enforces zero escrow/title inference on fixtures', () => {
    const spaShell = '<!doctype html><html><body><app-root></app-root><script src="main.js"></script></body></html>';
    const spaCheck = detectGujReraAccessBlocker(spaShell);
    expect(spaCheck.blocked).toBe(true);
    expect(spaCheck.reason).toContain('BLOCKED_CLIENT_ONLY_SPA');

    const captchaHtml = '<html><body><div class="g-recaptcha">Verify</div></body></html>';
    const capCheck = detectGujReraAccessBlocker(captchaHtml);
    expect(capCheck.blocked).toBe(true);
    expect(capCheck.reason).toContain('CAPTCHA');

    // Public static table fixture test (clearly labeled fixture)
    const publicFixtureHtml = `
      <table>
        <tr><th>RERA Registration No</th><th>Project Name</th><th>Promoter</th><th>District</th><th>Status</th><th>Valid Until</th></tr>
        <tr><td>PR/GJ/AHMEDABAD/AHMEDABAD CITY/AUDA/RAA00001/010124</td><td>Fixture Residency</td><td>Fixture Developers LLP</td><td>Ahmedabad</td><td>Registered</td><td>31/12/2027</td></tr>
      </table>
    `;
    const parsed = parseGujReraPublicDisclosureHtml({
      html: publicFixtureHtml,
      sourceDocumentUrl: 'https://gujrera.gujarat.gov.in/',
      documentSha256: SAMPLE_SHA,
    });
    expect(parsed.validatedRecords).toHaveLength(1);
    const p = parsed.validatedRecords[0].payload;
    expect(p.provesTitleClearance).toBe(false);
    expect(p.provesLiveEscrowBalance).toBe(false);
    expect(p.infersFraudOrDiversion).toBe(false);
    expect(p.validUntilDateIso).toBe('2027-12-31');
    expect(gujReraDisclosureObservationSchema.safeParse(p).success).toBe(true);
  });
});

describe('Stage 4E Fixture Tests — Admin RBAC & Human-Only Review Boundary', () => {
  it('blocks unauthenticated requests (401) on Stage 4E connector & review API routes', async () => {
    vi.doMock('@/lib/auth/session', () => ({ getSession: vi.fn().mockResolvedValue(null) }));
    const { GET: connectorsGet, POST: connectorsPost } = await import('@/app/api/admin/research-lab/connectors/route');
    const { POST: reviewPost } = await import('@/app/api/admin/research-lab/review/route');

    expect((await connectorsGet()).status).toBe(401);
    expect(
      (
        await connectorsPost(
          new Request('http://localhost/api/admin/research-lab/connectors', {
            method: 'POST',
            body: JSON.stringify({ connectorId: 'AUDA' }),
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await reviewPost(
          new Request('http://localhost/api/admin/research-lab/review', {
            method: 'POST',
            body: JSON.stringify({ candidateId: 'abc123', action: 'APPROVE_AND_INGEST', reason: 'test' }),
          })
        )
      ).status
    ).toBe(401);
    vi.doUnmock('@/lib/auth/session');
  });
});

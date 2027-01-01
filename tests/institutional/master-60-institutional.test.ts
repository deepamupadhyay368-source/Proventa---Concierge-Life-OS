import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  EVIDENCE_STATUS_META,
  HONEST_DATA_COVERAGE_MATRIX,
  INSTITUTIONAL_LEGAL_DISCLAIMER,
  INSTITUTIONAL_PRICING_PACKAGES,
  INSTITUTIONAL_SEGMENTS,
} from '@/lib/institutional/config';
import {
  buildInstitutionalPortfolioDossierPdf,
  buildInstitutionalSamplePropertyDossierPdf,
} from '@/lib/institutional/dossier-pdf';

vi.mock('@/lib/audit', () => ({
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

import { POST as demoRequestPost } from '@/app/api/institutional/demo-request/route';
import { GET as sampleDossierGet, POST as sampleDossierPost } from '@/app/api/institutional/sample-dossier/route';

describe('Master 6.0 — Institutional B2B Transformation Regression Suite', () => {
  it('1. defines all 5 institutional customer pathways with unique slugs and valid evidence statuses', () => {
    expect(INSTITUTIONAL_SEGMENTS).toHaveLength(5);
    const slugs = new Set(INSTITUTIONAL_SEGMENTS.map((s) => s.slug));
    expect(slugs.size).toBe(5);
    for (const seg of INSTITUTIONAL_SEGMENTS) {
      expect(seg.capabilities.length).toBeGreaterThanOrEqual(6);
      for (const cap of seg.capabilities) {
        expect(cap.status in EVIDENCE_STATUS_META).toBe(true);
      }
    }
    expect(HONEST_DATA_COVERAGE_MATRIX.every((r) => r.status in EVIDENCE_STATUS_META)).toBe(true);
    expect(INSTITUTIONAL_LEGAL_DISCLAIMER).toMatch(/NOT.*IBBI/i);
  });

  it('2. defines exact proposed institutional commercial pricing tiers (excl. GST)', () => {
    const byId = Object.fromEntries(INSTITUTIONAL_PRICING_PACKAGES.map((p) => [p.id, p]));
    expect(byId['inst-single-dossier']?.priceInr).toBe(7500);
    expect(byId['inst-pilot-5']?.priceInr).toBe(25000);
    expect(byId['inst-pack-10']?.priceInr).toBe(45000);
    expect(byId['inst-pack-25']?.priceInr).toBe(95000);
    expect(byId['inst-sub-pro']?.priceInr).toBe(15000);
    expect(byId['inst-sub-inst']?.priceInr).toBe(40000);
    expect(byId['inst-enterprise']?.priceInr).toBeNull();
  });

  it('3. generates valid PDF 1.4 sample property & portfolio dossiers stamped DEMONSTRATION with SHA-256', () => {
    const propPdf = buildInstitutionalSamplePropertyDossierPdf();
    expect(propPdf.pdfBuffer.subarray(0, 8).toString('utf8')).toContain('%PDF-1.4');
    expect(propPdf.reportId).toMatch(/^PRV-DEMO-PROP-/);
    expect(propPdf.sha256).toHaveLength(64);
    expect(propPdf.pdfBuffer.toString('latin1')).toContain('DEMONSTRATION');

    const portPdf = buildInstitutionalPortfolioDossierPdf({
      portfolioName: 'Test Pool',
      isDemonstration: true,
      properties: [
        {
          id: 'p1',
          title: 'Asset 1',
          locality: 'Sanand',
          city: 'Ahmedabad',
          assetCategory: 'INDUSTRIAL_BUILDING',
          promoter: 'Shared Dev',
          valuationMidLakhs: 200,
          valuationMinLakhs: 184,
          valuationMaxLakhs: 216,
          confidenceLabel: 'DEMONSTRATION',
          riskStatus: 'PENDING_VERIFICATION',
          evidenceStatus: 'DEMONSTRATION',
          unresolvedIssues: ['Pending EC'],
        },
        {
          id: 'p2',
          title: 'Asset 2',
          locality: 'Prahlad Nagar',
          city: 'Ahmedabad',
          assetCategory: 'COMMERCIAL_OFFICE',
          promoter: 'Shared Dev',
          valuationMidLakhs: 300,
          valuationMinLakhs: 276,
          valuationMaxLakhs: 324,
          confidenceLabel: 'DEMONSTRATION',
          riskStatus: 'NOT_LOCATED',
          evidenceStatus: 'DEMONSTRATION',
          unresolvedIssues: ['Pending BU'],
        },
      ],
    });
    expect(portPdf.pdfBuffer.subarray(0, 8).toString('utf8')).toContain('%PDF-1.4');
    expect(portPdf.reportId).toMatch(/^PRV-DEMO-PORT-/);
    expect(portPdf.pdfBuffer.toString('latin1')).toContain('Shared Dev \\(2 assets\\)');
  });

  it('4. serves GET /api/institutional/sample-dossier PDFs and POST portfolio dossier export', async () => {
    const getProp = await sampleDossierGet(
      new NextRequest('http://localhost/api/institutional/sample-dossier?type=property')
    );
    expect(getProp.status).toBe(200);
    expect(getProp.headers.get('Content-Type')).toBe('application/pdf');
    expect(getProp.headers.get('X-Proventa-Report-Classification')).toBe('DEMONSTRATION');

    const getPort = await sampleDossierGet(
      new NextRequest('http://localhost/api/institutional/sample-dossier?type=portfolio')
    );
    expect(getPort.status).toBe(200);
    expect(getPort.headers.get('X-Proventa-Report-Id')).toMatch(/^PRV-DEMO-PORT-/);

    const postBad = await sampleDossierPost(
      new NextRequest('http://localhost/api/institutional/sample-dossier', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ portfolioName: '', properties: [] }),
      })
    );
    expect(postBad.status).toBe(400);
  });

  it('5. validates institutional demo requests, enforces consent, and silently traps honeypot bots', async () => {
    const badConsent = await demoRequestPost(
      new NextRequest('http://localhost/api/institutional/demo-request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          organisation: 'Demo NBFC Ltd',
          organisationType: 'BANK_NBFC_HFC',
          contactPerson: 'Test Officer',
          businessEmail: 'officer@example.in',
          designation: 'VP Credit',
          phone: '+91 98250 12345',
          intendedUseCase: 'Collateral screening',
          estimatedPortfolioSize: '6_TO_25',
          consentToContact: false,
        }),
      })
    );
    expect(badConsent.status).toBe(400);

    const bot = await demoRequestPost(
      new NextRequest('http://localhost/api/institutional/demo-request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          organisation: 'Bot Corp',
          websiteUrl: 'http://spam.example',
        }),
      })
    );
    expect(bot.status).toBe(202);

    const ok = await demoRequestPost(
      new NextRequest('http://localhost/api/institutional/demo-request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          organisation: 'Gujarat Test Bank',
          organisationType: 'BANK_NBFC_HFC',
          contactPerson: 'Test Lead',
          businessEmail: 'lead@example.in',
          designation: 'Head of Collateral',
          phone: '+91 98250 12345',
          intendedUseCase: 'Collateral screening across Ahmedabad and GIFT City',
          estimatedPortfolioSize: '26_TO_100',
          consentToContact: true,
        }),
      })
    );
    expect(ok.status).toBe(201);
    const json = await ok.json();
    expect(json.referenceId).toMatch(/^PRV-DEMO-/);
    expect(json.success).toBe(true);
  });
});

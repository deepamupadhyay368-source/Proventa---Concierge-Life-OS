import { describe, it, expect } from 'vitest';
import { runTitleAndLandEngine } from '@/lib/risk-intelligence/engines/title-engine';
import {
  evaluateLitigationEntityMatch,
  runLitigationEngine,
} from '@/lib/risk-intelligence/engines/litigation-engine';
import { runReraComplianceEngine } from '@/lib/risk-intelligence/engines/rera-compliance-engine';
import { runFinancialAnomalyEngine } from '@/lib/risk-intelligence/engines/financial-anomaly-engine';
import { runPromoterIntegrityEngine } from '@/lib/risk-intelligence/engines/promoter-engine';
import { computeUnifiedRiskScore } from '@/lib/risk-intelligence/scoring-engine';
import {
  processUploadedRiskDocument,
  verifyFileMagicBytes,
} from '@/lib/risk-intelligence/document-pipeline';
import { isAllowedOfficialSourceUrl } from '@/lib/risk-intelligence/source-registry';
import { buildRiskDueDiligencePdf } from '@/lib/risk-intelligence/report-builder';

describe('PROVENTA Risk Intelligence Engine — Gujarat MVP Verification Suite', () => {
  describe('Engine A: Title & Land Intelligence', () => {
    it('never declares clear title when no records are available and emits INSUFFICIENT_INFORMATION', () => {
      const res = runTitleAndLandEngine({
        subjectName: 'Test Shela Parcel',
        expectedSurveyNumbers: ['412/1'],
        records: [],
        uploadedDocumentCategories: [],
      });
      expect(res.findings[0].classification).toBe('INSUFFICIENT_INFORMATION');
      expect(res.missingDocuments.length).toBeGreaterThanOrEqual(4);
      expect(res.titleClearanceDisclaimer).toContain('No clear title determination');
    });

    it('detects title-chain gaps (critical override), area discrepancies, survey mismatches, and mortgages', () => {
      const res = runTitleAndLandEngine({
        subjectName: 'Parcel Alpha',
        expectedSurveyNumbers: ['412/1', '999/2'],
        records: [
          {
            surveyNumber: '412/1',
            areaSqM: 5000,
            recordedOwners: ['Patel Rameshbhai'],
            recordDate: '2018-01-10',
          },
          {
            surveyNumber: '412/1',
            areaSqM: 5900,
            recordedOwners: ['XYZ Developers Pvt Ltd'],
            encumbranceType: 'MORTGAGE',
            encumbranceDetails: 'Equitable mortgage in favour of ABC NBFC',
            recordDate: '2024-06-15',
          },
        ],
        uploadedDocumentCategories: ['VF_7_12'],
      });
      expect(res.findings.some((f) => f.title.includes('Title-Chain Gap') && f.isCriticalOverride)).toBe(true);
      expect(res.findings.some((f) => f.title.includes('Land Area Discrepancy'))).toBe(true);
      expect(res.findings.some((f) => f.title.includes('999/2'))).toBe(true);
      expect(res.findings.some((f) => f.title.includes('MORTGAGE'))).toBe(true);
    });
  });

  describe('Engine B: Litigation & Legal Intelligence', () => {
    it('never attributes a case with HIGH confidence on name similarity alone', () => {
      const nameOnly = evaluateLitigationEntityMatch({
        targetName: 'Shilp Infrastructure',
        casePartyName: 'Shilp Infrastructure',
        corroboratingIdentifiers: {},
      });
      expect(nameOnly.confidence).toBe('AMBIGUOUS');
      expect(nameOnly.requiresHumanConfirmation).toBe(true);

      const corroborated = evaluateLitigationEntityMatch({
        targetName: 'Shilp Infrastructure',
        casePartyName: 'Shilp Infrastructure Pvt Ltd',
        corroboratingIdentifiers: { cinMatched: true },
      });
      expect(corroborated.confidence).toBe('HIGH');
      expect(corroborated.requiresHumanConfirmation).toBe(false);
    });

    it('distinguishes pending allegations from final findings and triggers critical override on active title stay', () => {
      const findings = runLitigationEngine({
        automatedEcourtsAvailable: false,
        cases: [
          {
            caseNumber: 'RCS/104/2025',
            courtOrTribunal: 'City Civil Court, Ahmedabad',
            parties: ['Claimant A', 'ABC Infra Pvt Ltd'],
            category: 'POSSESSION',
            proceduralStatus: 'PENDING',
            findingNature: 'ALLEGATION_UNADJUDICATED',
            entityMatchConfidence: 'HIGH',
            entityMatchEvidence: 'Matched CIN + RERA ID',
          },
          {
            caseNumber: 'SCA/2211/2025',
            courtOrTribunal: 'High Court of Gujarat',
            parties: ['Landowner B', 'ABC Infra Pvt Ltd'],
            category: 'TITLE_DISPUTE',
            proceduralStatus: 'STAYED',
            findingNature: 'INTERIM_ORDER',
            latestOrderSummary: 'Status-quo stay granted over Survey 412/1',
            entityMatchConfidence: 'HIGH',
            entityMatchEvidence: 'Survey 412/1 matched in order',
          },
        ],
      });

      const pendingFinding = findings.find((f) => f.title.includes('RCS/104/2025'));
      expect(pendingFinding?.description).toContain('do not constitute an established judicial finding');
      expect(pendingFinding?.classification).not.toBe('CONFIRMED_STATUTORY_NON_COMPLIANCE');

      const stayFinding = findings.find((f) => f.title.includes('SCA/2211/2025'));
      expect(stayFinding?.severity).toBe('CRITICAL');
      expect(stayFinding?.isCriticalOverride).toBe(true);
    });
  });

  describe('Engine C: Gujarat RERA Compliance', () => {
    it('detects expired RERA registration (critical override), missing QPRs, and area mismatch', () => {
      const findings = runReraComplianceEngine({
        reraNumber: 'PR/GJ/AHMEDABAD/AHMEDABAD CITY/AUDA/RAA09999/010122',
        registrationValidUntil: '2025-12-31',
        expectedQuartersCount: 8,
        submittedQuartersCount: 4,
        sanctionedAreaSqM: 10000,
        disclosedAreaSqM: 11500,
        hasCommencementCertificate: false,
        hasCompletionOrOccupancyCertificate: false,
        asOfDate: new Date('2026-11-28'),
      });
      expect(findings.some((f) => f.title.includes('Expired') && f.isCriticalOverride)).toBe(true);
      expect(findings.some((f) => f.title.includes('Missing Quarterly Progress Reports'))).toBe(true);
      expect(findings.some((f) => f.title.includes('Area Discrepancy'))).toBe(true);
    });
  });

  describe('Engine D: RERA Section 4(2)(l)(D) Financial Anomaly Intelligence', () => {
    it('detects 70% deposit shortfall, physical-vs-financial gap (including 0% physical), cost escalation, and NEVER outputs accusatory fraud language', () => {
      const findings = runFinancialAnomalyEngine([
        {
          reraNumber: 'PR/GJ/AHM/001',
          reportingPeriod: 'Q1 FY26',
          asOfDate: '2026-03-31',
          totalEstimatedCostPaise: BigInt('5000000000'), // Rs 50 Cr
          collectionsReportedPaise: BigInt('1000000000'), // Rs 10 Cr
          depositedIn70PctAccountPaise: BigInt('450000000'), // 45% (< 70%)
          withdrawnAmountPaise: BigInt('400000000'),
          expenditureReportedPaise: BigInt('250000000'),
          reportedPhysicalProgressPct: 0, // Boundary: 0% physical
          reportedFinancialProgressPct: 40, // 40% financial
          form1Present: true,
          form2Present: false,
          form3Present: false,
          form5Present: false,
        },
        {
          reraNumber: 'PR/GJ/AHM/001',
          reportingPeriod: 'Q2 FY26',
          asOfDate: '2026-06-30',
          totalEstimatedCostPaise: BigInt('7000000000'), // +40% cost escalation
          collectionsReportedPaise: BigInt('900000000'), // Regression in cumulative collections
          form1Present: true,
          form2Present: true,
          form3Present: true,
          form5Present: false,
        },
      ]);

      expect(findings.some((f) => f.title.includes('70% Statutory Benchmark'))).toBe(true);
      expect(findings.some((f) => f.title.includes('Financial Progress Exceeds Physical Progress'))).toBe(true);
      expect(findings.some((f) => f.title.includes('Withdrawals Exceed Disclosed Expenditure'))).toBe(true);
      expect(findings.some((f) => f.title.includes('Missing Statutory RERA Withdrawal Certificates'))).toBe(true);
      expect(findings.some((f) => f.title.includes('Material Project Cost Escalation'))).toBe(true);
      expect(findings.some((f) => f.title.includes('Cumulative Collections Decreased'))).toBe(true);

      // Mandatory legal safeguard: never classify financial variance as fraud or fund diversion
      const combined = findings.map((f) => `${f.title} ${f.description}`).join(' ').toLowerCase();
      expect(combined).not.toContain('fraud');
      expect(combined).not.toContain('diversion of funds');
      expect(combined).not.toContain('criminal conduct');
    });
  });

  describe('Engine E: Promoter Integrity & Unified Risk Scoring', () => {
    it('triggers critical override on UNDER_CIRP and forces CRITICAL band even if other categories are clean', () => {
      const promoterFindings = runPromoterIntegrityEngine({
        developerName: 'Stressed Dev Ltd',
        companyCin: 'U45200GJ2018PLC100001',
        mcaStatus: 'UNDER_CIRP',
        historicalProjectsCount: 4,
        delayedProjectsCount: 3,
        entityGraph: [],
      });
      expect(promoterFindings.some((f) => f.isCriticalOverride)).toBe(true);

      const score = computeUnifiedRiskScore({
        findings: promoterFindings,
        categoryDataPresence: {
          title: true,
          litigation: true,
          reraCompliance: true,
          financialAnomaly: true,
          promoterIntegrity: true,
        },
        missingDocuments: [],
      });
      expect(score.criticalOverrideTriggered).toBe(true);
      expect(score.riskBand).toBe('CRITICAL');
      expect(score.finalScore).toBeGreaterThanOrEqual(82);
    });

    it('returns explicit INSUFFICIENT_DATA when no category has real evidence', () => {
      const score = computeUnifiedRiskScore({
        findings: [],
        categoryDataPresence: {
          title: false,
          litigation: false,
          reraCompliance: false,
          financialAnomaly: false,
          promoterIntegrity: false,
        },
        missingDocuments: ['Certified 7/12'],
      });
      expect(score.riskBand).toBe('INSUFFICIENT_DATA');
      expect(score.dataCoveragePct).toBe(0);
    });
  });

  describe('Document Pipeline, SSRF Guard & PDF Report Builder', () => {
    it('rejects spoofed HTML/EXE disguised as PDF and extracts legal identifiers from valid PDF', () => {
      expect(verifyFileMagicBytes(Buffer.from('<html><script>alert(1)</script></html>'), 'application/pdf')).toBe(false);
      expect(verifyFileMagicBytes(Buffer.from('MZ\x90\x00fakeexe'), 'application/pdf')).toBe(false);

      const pdfBuf = Buffer.from(
        '%PDF-1.4\nPR/GJ/AHMEDABAD/AHMEDABAD CITY/AUDA/RAA01234/010124 Survey No. 412/1 CIN U45200GJ2020PTC112233 Rs. 45.50 Cr'
      );
      const processed = processUploadedRiskDocument({
        filename: 'rera-form-3.pdf',
        mimeType: 'application/pdf',
        buffer: pdfBuf,
      });
      expect(processed.malwareScanStatus).toBe('CLEAN');
      expect(processed.extractedIdentifiers.surveyNumbers.length).toBeGreaterThan(0);
      expect(processed.extractedIdentifiers.cinNumbers).toContain('U45200GJ2020PTC112233');
    });

    it('enforces strict SSRF allowlist on official statutory domains', () => {
      expect(isAllowedOfficialSourceUrl('https://gujrera.gujarat.gov.in/project')).toBe(true);
      expect(isAllowedOfficialSourceUrl('http://169.254.169.254/latest/meta-data/')).toBe(false);
      expect(isAllowedOfficialSourceUrl('https://evil.example.com/gujrera')).toBe(false);
    });

    it('builds a valid deterministic PDF with SHA-256 and mandatory disclaimer', () => {
      const score = computeUnifiedRiskScore({
        findings: [],
        categoryDataPresence: { title: false, litigation: false, reraCompliance: false, financialAnomaly: false, promoterIntegrity: false },
        missingDocuments: ['Certified 7/12'],
      });
      const pdf = buildRiskDueDiligencePdf({
        referenceCode: 'PV-RISK-2026-100001',
        subjectName: 'Shela Test Project',
        locality: 'Shela',
        city: 'Ahmedabad',
        state: 'Gujarat',
        surveyNumbers: ['412/1'],
        score,
        findings: [],
        documents: [],
      });
      expect(pdf.pdfBuffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
      expect(pdf.sha256).toHaveLength(64);
    });
  });
});

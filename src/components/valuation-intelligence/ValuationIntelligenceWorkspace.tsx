'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import {
  Building2,
  Calculator,
  CheckCircle2,
  Download,
  FileText,
  History,
  Layers,
  Scale,
  ShieldAlert,
  TrendingUp,
  Bell,
  Plus,
} from 'lucide-react';
import {
  createSessionLoadGuard,
  type SessionRequestToken,
} from './session-load-guard';
import {
  ALL_ASSET_CATEGORIES,
  VALUATION_STATUTORY_DISCLAIMER,
  type AreaDefinition,
  type AssetCategory,
  type MeasurementUnit,
  type ValuationPurpose,
} from '@/lib/valuation-intelligence/types';
import {
  DataTable,
  ExecutiveBanner,
  InstitutionalCard,
  InstitutionalCardContent,
  InstitutionalCardHeader,
  MetricDisplay,
  StatusBadge,
  UnderlineTabBar,
} from '@/components/ui/institutional';

type TabKey =
  | 'new'
  | 'dashboard'
  | 'market'
  | 'rental'
  | 'investment'
  | 'risk'
  | 'comps'
  | 'history'
  | 'monitoring'
  | 'reports';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'new', label: 'New Valuation' },
  { key: 'dashboard', label: 'Valuation Dashboard' },
  { key: 'market', label: 'Market Value' },
  { key: 'rental', label: 'Rental Valuation' },
  { key: 'investment', label: 'Investment Valuation' },
  { key: 'risk', label: 'Risk-Adjusted Assessment' },
  { key: 'comps', label: 'Comparable Properties' },
  { key: 'history', label: 'Valuation History' },
  { key: 'monitoring', label: 'Market Monitoring' },
  { key: 'reports', label: 'Reports' },
];

const PURPOSES: ValuationPurpose[] = [
  'MARKET_SALE',
  'PURCHASE_DECISION',
  'RENTAL_ASSESSMENT',
  'INVESTMENT_ANALYSIS',
  'DEVELOPMENT_FEASIBILITY',
  'PORTFOLIO_REVIEW',
  'INTERNAL_UNDERWRITING',
];

const UNITS: MeasurementUnit[] = ['SQ_FT', 'SQ_M', 'SQ_YD', 'ACRE', 'HECTARE', 'BIGHA'];
const AREA_DEFS: AreaDefinition[] = ['CARPET', 'BUILT_UP', 'SUPER_BUILT_UP', 'PLOT', 'LAND_RECORD'];

function fmtPaiseStr(paiseStr?: string | null): string {
  if (!paiseStr) return 'Insufficient Evidence';
  const rupees = Number(paiseStr) / 100;
  if (!Number.isFinite(rupees)) return 'Insufficient Evidence';
  const abs = Math.abs(rupees);
  const sign = rupees < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}INR ${(abs / 10000000).toFixed(2)} Cr`;
  if (abs >= 100000) return `${sign}INR ${(abs / 100000).toFixed(2)} Lakhs`;
  return `${sign}INR ${Math.round(abs).toLocaleString('en-IN')}`;
}

function parseOptionalPositive(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseOptionalNonNegative(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function ValuationIntelligenceWorkspace() {
  const { data: session, status: sessionStatus } = useSession();
  const sessionUserId = session?.user?.id ?? null;
  const sessionGuardRef = useRef(createSessionLoadGuard());
  const [activeTab, setActiveTab] = useState<TabKey>('new');
  const [cases, setCases] = useState<Array<Record<string, unknown>>>([]);
  const [selectedCase, setSelectedCase] = useState<Record<string, unknown> | null>(null);
  const [evalResult, setEvalResult] = useState<Record<string, unknown> | null>(null);
  const [sources, setSources] = useState<Array<Record<string, unknown>>>([]);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);

  // 10-Step Structured Intake State
  const [assetCategory, setAssetCategory] = useState<AssetCategory>('COMMERCIAL_OFFICE');
  const [propertySubtype, setPropertySubtype] = useState('Grade-A Corporate Office');
  const [valuationPurpose, setValuationPurpose] = useState<ValuationPurpose>('INVESTMENT_ANALYSIS');
  const [propertyTitle, setPropertyTitle] = useState('SG Highway Grade-A Office Suite');
  const [city, setCity] = useState('Ahmedabad');
  const [locality, setLocality] = useState('SG Highway');
  const [areaValue, setAreaValue] = useState('2500');
  const [areaUnit, setAreaUnit] = useState<MeasurementUnit>('SQ_FT');
  const [areaDefinition, setAreaDefinition] = useState<AreaDefinition>('CARPET');
  const [monthlyRent, setMonthlyRent] = useState('');
  const [localCapRate, setLocalCapRate] = useState('');
  const [landRateSqFt, setLandRateSqFt] = useState('');
  const [buildingAgeYears, setBuildingAgeYears] = useState('');
  const [jantriValue, setJantriValue] = useState('');
  const [amendReason, setAmendReason] = useState('');
  const [reportInfo, setReportInfo] = useState<{ reportReference: string; downloadUrl: string; sha256: string } | null>(null);
  const [persistedReports, setPersistedReports] = useState<Array<Record<string, unknown>>>([]);
  const [showReportPreview, setShowReportPreview] = useState(false);

  const resetUserScopedState = useCallback(() => {
    setCases([]);
    setSelectedCase(null);
    setEvalResult(null);
    setSources([]);
    setPersistedReports([]);
    setReportInfo(null);
    setShowReportPreview(false);
    setStatusMsg(null);
    setErrorMsg(null);
    setAmendReason('');
    setBusy(false);
    setActiveTab('new');
  }, []);

  const loadCasesAndSources = useCallback(async (expectedToken?: SessionRequestToken) => {
    const guard = sessionGuardRef.current;
    const loadToken = guard.beginLoad(expectedToken);
    if (!loadToken) return;
    try {
      const [cRes, sRes, rRes] = await Promise.all([
        fetch('/api/real-estate/valuation/cases', { signal: loadToken.signal }),
        fetch('/api/real-estate/valuation/sources', { signal: loadToken.signal }),
        fetch('/api/real-estate/reports', { signal: loadToken.signal }),
      ]);
      if (!guard.isLoadCurrent(loadToken)) return;
      if (cRes.status === 401 || sRes.status === 401 || rRes.status === 401) {
        setAuthRequired(true);
        setCases([]);
        setSelectedCase(null);
        setEvalResult(null);
        setSources([]);
        setPersistedReports([]);
        setReportInfo(null);
        setShowReportPreview(false);
        return;
      }
      setAuthRequired(false);
      if (cRes.ok) {
        const cj = await cRes.json();
        if (!guard.isLoadCurrent(loadToken)) return;
        setCases(cj.cases ?? []);
      }
      if (sRes.ok) {
        const sj = await sRes.json();
        if (!guard.isLoadCurrent(loadToken)) return;
        setSources(sj.sources ?? []);
      }
      if (rRes.ok) {
        const rj = await rRes.json();
        if (!guard.isLoadCurrent(loadToken)) return;
        setPersistedReports(rj.reports ?? []);
      }
    } catch {
      // ignore abort or transient load failure
    }
  }, []);

  async function handleSelectHistoryCase(caseId: string) {
    const guard = sessionGuardRef.current;
    const requestToken = guard.captureRequest();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/real-estate/valuation/cases/${caseId}`, {
        signal: requestToken.signal ?? undefined,
      });
      const json = await res.json();
      if (!guard.isCurrent(requestToken)) return;
      if (!res.ok || !json.valuationCase) {
        throw new Error(json.error || 'Failed to load saved valuation case.');
      }
      const vc = json.valuationCase as Record<string, any>;
      const latestRec = Array.isArray(vc.reconciliations) ? vc.reconciliations[0] : null;
      setSelectedCase(vc);
      setEvalResult(
        latestRec
          ? {
              reconciliationId: latestRec.id,
              versionNumber: latestRec.versionNumber,
              methodResults: vc.methodOutputs ?? [],
              dcfScenarios: vc.dcfScenarios ?? [],
              adjustedComparables: [],
              outputs: {
                reconciliation: {
                  weights: latestRec.weightsJson ?? [],
                  singleApproachReliance: latestRec.singleApproachReliance,
                  singleApproachNote: latestRec.singleApproachNote,
                  interMethodVariancePct: latestRec.interMethodVariancePct,
                  varianceWarning: latestRec.varianceWarning,
                },
                marketValueOutput: latestRec.marketOutputJson ?? {},
                rentalValueOutput: latestRec.rentalOutputJson ?? {},
                investmentValueOutput: latestRec.investmentOutputJson ?? {},
                riskAdjustedOutput: latestRec.riskAdjustedOutputJson ?? {},
                twelveFactorSummary: latestRec.twelveFactorJson ?? {},
                evidenceConfidence: latestRec.confidenceJson ?? {},
              },
            }
          : null
      );
      setStatusMsg(`Loaded saved case ${String(vc.referenceCode)}.`);
      setActiveTab('dashboard');
    } catch (err) {
      if (!guard.isCurrent(requestToken)) return;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to open valuation case.');
    } finally {
      if (guard.isCurrent(requestToken)) {
        setBusy(false);
      }
    }
  }

  useEffect(() => {
    const guard = sessionGuardRef.current;
    return () => {
      guard.dispose();
    };
  }, []);

  useEffect(() => {
    const guard = sessionGuardRef.current;
    const transition = guard.transition(sessionStatus, sessionUserId);
    if (transition.action === 'wait' || transition.action === 'noop') {
      return;
    }
    if (transition.action === 'clear') {
      resetUserScopedState();
      setAuthRequired(true);
      return;
    }
    if (transition.resetPrevious) {
      resetUserScopedState();
    }
    setAuthRequired(false);
    void loadCasesAndSources(transition.token);
  }, [sessionStatus, sessionUserId, loadCasesAndSources, resetUserScopedState]);

  async function handleCreateAndEvaluate(e: React.FormEvent) {
    e.preventDefault();
    const guard = sessionGuardRef.current;
    const requestToken = guard.captureRequest();
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const createRes = await fetch('/api/real-estate/valuation/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: requestToken.signal ?? undefined,
        body: JSON.stringify({
          assetCategory,
          propertySubtype,
          valuationPurpose,
          propertyTitle,
          state: 'Gujarat',
          city,
          locality,
          areaSpec: {
            areaDefinition,
            originalValue: Number(areaValue) || 1000,
            originalUnit: areaUnit,
          },
        }),
      });
      if (!guard.isCurrent(requestToken)) return;
      if (createRes.status === 401) {
        setAuthRequired(true);
        throw new Error('Please sign in to create and evaluate a Valuation Intelligence case.');
      }
      const createJson = await createRes.json();
      if (!guard.isCurrent(requestToken)) return;
      if (!createRes.ok) throw new Error(createJson.error || 'Failed to create valuation case.');

      const createdCase = createJson.valuationCase;
      const areaSqFt = createdCase.areaSpecs?.[0]?.standardisedSqFt || Number(areaValue) || 1000;
      const rentVal = parseOptionalPositive(monthlyRent);
      const capVal = parseOptionalPositive(localCapRate);
      const landVal = parseOptionalPositive(landRateSqFt);
      const ageVal = parseOptionalNonNegative(buildingAgeYears);
      const jantriVal = parseOptionalPositive(jantriValue);

      // Never inject hardcoded/synthetic comparable deeds or listings, and never
      // coerce blank optional assumptions into zero or plausible fallback rates.
      // Only methods with explicit inputs are populated; missing inputs remain null.
      const incomeInput =
        rentVal !== null && capVal !== null
          ? {
              monthlyMarketRentRupees: rentVal,
              rentEvidenceSource: 'MARKET_RENTAL_COMPS',
              vacancyRatePct: 7,
              localCapRatePct: capVal,
              localCapRateEvidenceNote: `${city} ${locality} user-supplied cap-rate input (unverified)`,
            }
          : null;
      const costInput =
        landVal !== null && ageVal !== null
          ? {
              landAreaSqFt: areaSqFt,
              landRatePerSqFtRupees: landVal,
              landEvidenceSource: `${locality} user-supplied land rate input (unverified)`,
              buildingBuiltUpAreaSqFt: areaSqFt,
              constructionGrade: assetCategory.includes('INDUSTRIAL') || assetCategory.includes('WAREHOUSE') ? 'GRADE_A_INDUSTRIAL' : 'PREMIUM',
              buildingAgeYears: ageVal,
            }
          : null;
      const dcfInput =
        rentVal !== null && capVal !== null && landVal !== null
          ? {
              initialAcquisitionPriceRupees: Math.round(areaSqFt * landVal),
              acquisitionCostsPct: 6,
              year1GrossRentRupees: rentVal * 12,
              rentalGrowthPct: 5,
              vacancyPct: 7,
              opexPctOfEgi: 15,
              annualCapexPctOfEgi: 2,
              holdingPeriodYears: 7,
              discountRatePct: 11,
              terminalCapRatePct: capVal + 0.5,
              financing: { ltvPct: 60, interestRatePct: 9.25, loanTenureYears: 15 },
            }
          : null;

      const evalRes = await fetch(`/api/real-estate/valuation/cases/${createdCase.id}/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: requestToken.signal ?? undefined,
        body: JSON.stringify({
          comparables: [],
          incomeInput,
          costInput,
          dcfInput,
          jantriValueRupees: jantriVal,
          infrastructureStage: 'OPERATIONAL',
          riskIndicators: [],
        }),
      });
      const evalJson = await evalRes.json();
      if (!guard.isCurrent(requestToken)) return;
      if (!evalRes.ok) throw new Error(evalJson.error || 'Evaluation failed.');

      setSelectedCase(createdCase);
      setEvalResult(evalJson);
      const salesMethod = Array.isArray(evalJson?.methodResults)
        ? evalJson.methodResults.find((m: Record<string, unknown>) => m.method === 'SALES_COMPARISON')
        : null;
      const salesAbstained =
        salesMethod?.selectionStatus === 'INSUFFICIENT_EVIDENCE' ||
        salesMethod?.selectionStatus === 'INSUFFICIENT_DATA';
      setStatusMsg(
        salesAbstained
          ? `Evaluated ${createdCase.referenceCode}. Sales Comparison abstained (${String(salesMethod?.selectionStatus)}) because no verified registered comparables were attached.`
          : `Evaluated ${createdCase.referenceCode} across all applicable engines.`
      );
      setActiveTab('dashboard');
      await loadCasesAndSources(requestToken);
    } catch (err) {
      if (!guard.isCurrent(requestToken)) return;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to evaluate valuation case.');
    } finally {
      if (guard.isCurrent(requestToken)) {
        setBusy(false);
      }
    }
  }

  async function handleGenerateReport() {
    if (!selectedCase?.id) return;
    const guard = sessionGuardRef.current;
    const requestToken = guard.captureRequest();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/real-estate/valuation/cases/${selectedCase.id}/report`, {
        method: 'POST',
        signal: requestToken.signal ?? undefined,
      });
      const data = await res.json();
      if (!guard.isCurrent(requestToken)) return;
      if (!res.ok) throw new Error(data.error || 'Report generation failed.');
      setReportInfo(data);
      setShowReportPreview(true);
      setStatusMsg(`Generated free institutional PDF report ${data.reportReference}.`);
      await loadCasesAndSources(requestToken);
    } catch (err) {
      if (!guard.isCurrent(requestToken)) return;
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate report.');
    } finally {
      if (guard.isCurrent(requestToken)) {
        setBusy(false);
      }
    }
  }

  async function handleEnableMonitoring() {
    if (!selectedCase?.id) return;
    const guard = sessionGuardRef.current;
    const requestToken = guard.captureRequest();
    setBusy(true);
    try {
      const res = await fetch(`/api/real-estate/valuation/cases/${selectedCase.id}/monitor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: requestToken.signal ?? undefined,
        body: JSON.stringify({ alertFrequency: 'MONTHLY', materialChangePct: 5, isActive: true }),
      });
      const data = await res.json();
      if (!guard.isCurrent(requestToken)) return;
      if (!res.ok) throw new Error(data.error || 'Monitoring update failed.');
      setStatusMsg(data.cadenceNotice || 'Monitoring enabled.');
    } catch (err) {
      if (!guard.isCurrent(requestToken)) return;
      setErrorMsg(err instanceof Error ? err.message : 'Failed to enable monitoring.');
    } finally {
      if (guard.isCurrent(requestToken)) {
        setBusy(false);
      }
    }
  }

  async function handleReviewerApprove() {
    if (!selectedCase?.id || amendReason.trim().length < 5) {
      setErrorMsg('Please enter a documented reviewer reason (min 5 characters).');
      return;
    }
    const guard = sessionGuardRef.current;
    const requestToken = guard.captureRequest();
    setBusy(true);
    try {
      const res = await fetch(`/api/real-estate/valuation/cases/${selectedCase.id}/amend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: requestToken.signal ?? undefined,
        body: JSON.stringify({ action: 'APPROVED', reason: amendReason.trim() }),
      });
      const data = await res.json();
      if (!guard.isCurrent(requestToken)) return;
      if (!res.ok) throw new Error(data.error || 'Reviewer approval failed.');
      setStatusMsg('Reviewer approval recorded with immutable version history.');
      setAmendReason('');
      await loadCasesAndSources(requestToken);
    } catch (err) {
      if (!guard.isCurrent(requestToken)) return;
      setErrorMsg(err instanceof Error ? err.message : 'Reviewer action failed.');
    } finally {
      if (guard.isCurrent(requestToken)) {
        setBusy(false);
      }
    }
  }

  const outputs = (evalResult?.outputs ?? null) as Record<string, Record<string, unknown>> | null;
  const methodResults = (evalResult?.methodResults ?? []) as Array<Record<string, unknown>>;
  const comps = (evalResult?.adjustedComparables ?? []) as Array<Record<string, unknown>>;
  const dcfScenarios = (evalResult?.dcfScenarios ?? []) as Array<Record<string, unknown>>;

  return (
    <div className="space-y-6">
      {/* Executive Valuation Workstation Masthead */}
      <ExecutiveBanner
        eyebrow="PROVENTA Valuation Intelligence Engine · Gujarat & Pan-India"
        title="Multi-Method Property Valuation & Investment Intelligence"
        description="Evaluate any of 11 asset classes using 5 independent methodologies — separating Market Value, Rental Income, Investor IRR, and Non-Clearance Risk Flags."
        badges={<StatusBadge tone="accent">Valuation Reports Currently Free</StatusBadge>}
        actions={
          <button
            type="button"
            onClick={() => setActiveTab('new')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold rounded-[3px] shrink-0 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>New Multi-Method Valuation</span>
          </button>
        }
        metrics={[
          { label: 'Asset Categories', value: '11 Supported' },
          { label: 'Calculation Engines', value: '5 Independent' },
          { label: 'Outputs Produced', value: '4 Distinct' },
          { label: 'Fee Policy', value: '₹0 · Waived' },
        ]}
      />

      {/* Clean Single-Row Horizontal Underline Tabs */}
      <UnderlineTabBar
        tabs={TABS.map((t) => ({ id: t.key, label: t.label }))}
        activeId={activeTab}
        onSelect={setActiveTab}
      />

      {authRequired && (
        <div className="bg-[#A66A20]/10 border border-[#A66A20]/30 rounded-[4px] p-4 text-xs text-[#F4EFE6] flex items-center justify-between gap-4">
          <span>Sign in to save valuation cases, upload documents, run all 5 engines, and export free institutional PDF reports.</span>
          <a href="/login?callbackUrl=/price" className="px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] font-bold rounded-[3px] shrink-0">
            Sign In
          </a>
        </div>
      )}

      {errorMsg && (
        <div className="bg-[#B44343]/10 border border-[#B44343]/30 rounded-[4px] p-3.5 text-xs text-[#B44343] font-medium">{errorMsg}</div>
      )}
      {statusMsg && (
        <div className="bg-[#28734D]/10 border border-[#28734D]/30 rounded-[4px] p-3.5 text-xs text-[#28734D] font-medium">{statusMsg}</div>
      )}

      {/* TAB 1: NEW VALUATION — 2-COLUMN WORKSTATION */}
      {activeTab === 'new' && (
        <form onSubmit={handleCreateAndEvaluate} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Columns: Structured Parameter Panels */}
          <InstitutionalCard className="lg:col-span-8 overflow-hidden">
            <div className="divide-y divide-[#1E2736]">
              {/* Group 01 */}
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#C8A96E]">
                    01 &middot; Asset Classification &amp; Purpose
                  </span>
                  <span className="text-[10px] font-mono text-[#C4BCB0]">11 Categories</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">1. Asset Category *</label>
                    <select
                      value={assetCategory}
                      onChange={(e) => setAssetCategory(e.target.value as AssetCategory)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722]"
                    >
                      {ALL_ASSET_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">2. Property Subtype</label>
                    <input
                      value={propertySubtype}
                      onChange={(e) => setPropertySubtype(e.target.value)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">10. Valuation Purpose</label>
                    <select
                      value={valuationPurpose}
                      onChange={(e) => setValuationPurpose(e.target.value as ValuationPurpose)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722]"
                    >
                      {PURPOSES.map((p) => (
                        <option key={p} value={p}>
                          {p.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Group 02 */}
              <div className="p-5 sm:p-6 space-y-4 bg-[#0D131D]/40">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#C8A96E]">
                    02 &middot; Property Identity &amp; Carpet Measurement
                  </span>
                  <span className="text-[10px] font-mono text-[#C4BCB0]">RERA Normalized</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">Property Title / Identifier *</label>
                    <input
                      required
                      value={propertyTitle}
                      onChange={(e) => setPropertyTitle(e.target.value)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">3. City (Gujarat / Pan-India) *</label>
                    <input
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">Locality / Micro-Market *</label>
                    <input
                      required
                      value={locality}
                      onChange={(e) => setLocality(e.target.value)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">5. Area Measurement *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={areaValue}
                      onChange={(e) => setAreaValue(e.target.value)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">Measurement Unit</label>
                    <select
                      value={areaUnit}
                      onChange={(e) => setAreaUnit(e.target.value as MeasurementUnit)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722]"
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">Area Definition (Strict)</label>
                    <select
                      value={areaDefinition}
                      onChange={(e) => setAreaDefinition(e.target.value as AreaDefinition)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722]"
                    >
                      {AREA_DEFS.map((a) => (
                        <option key={a} value={a}>
                          {a.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Group 03 */}
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#C8A96E]">
                    03 &middot; Optional User-Supplied Assumptions (Unverified) &amp; Statutory Ref
                  </span>
                  <span className="text-[10px] font-mono text-[#C4BCB0]">Blank fields remain missing (never 0)</span>
                </div>
                <p className="text-[11px] text-[#C4BCB0] leading-relaxed">
                  <strong>Provenance rule:</strong> Values entered below are treated as <em>user-supplied (unverified)</em> unless backed by an independently verified record or official statutory Jantri schedule. Leaving a field blank keeps it missing; Sales Comparison abstains with <code className="font-mono">INSUFFICIENT_EVIDENCE</code> without verified registered comparables. Income Capitalisation requires both Monthly Rent and Local Cap Rate; Cost Approach requires both Land Rate and Building Age.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">Monthly Rent (INR)</label>
                    <input
                      type="number"
                      min="1"
                      placeholder="Optional"
                      value={monthlyRent}
                      onChange={(e) => setMonthlyRent(e.target.value)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">Local Cap Rate (%)</label>
                    <input
                      type="number"
                      min="0.1"
                      step="0.1"
                      placeholder="Optional"
                      value={localCapRate}
                      onChange={(e) => setLocalCapRate(e.target.value)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">Land Rate (INR/sq.ft)</label>
                    <input
                      type="number"
                      min="1"
                      placeholder="Optional"
                      value={landRateSqFt}
                      onChange={(e) => setLandRateSqFt(e.target.value)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">Building Age (Years)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="Optional"
                      value={buildingAgeYears}
                      onChange={(e) => setBuildingAgeYears(e.target.value)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">Gujarat Jantri Ref (INR)</label>
                    <input
                      type="number"
                      min="1"
                      placeholder="Optional statutory"
                      value={jantriValue}
                      onChange={(e) => setJantriValue(e.target.value)}
                      className="w-full h-10 px-3 border border-[#1E2736] rounded-[3px] text-xs text-[#F4EFE6] bg-[#111722] font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>
          </InstitutionalCard>

          {/* Right 4 Columns: Live Valuation Specification & Execute Panel */}
          <InstitutionalCard className="lg:col-span-4 border-t-2 border-t-[#C8A96E] overflow-hidden lg:sticky lg:top-24">
            <InstitutionalCardHeader className="bg-[#0D131D]/80">
              <div>
                <p className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#C8A96E]">
                  Execution Mandate
                </p>
                <h3 className="text-sm font-bold text-[#F4EFE6]">Live Subject Summary</h3>
              </div>
              <StatusBadge tone="success">Free Run</StatusBadge>
            </InstitutionalCardHeader>

            <InstitutionalCardContent className="space-y-4">
              <div className="space-y-2.5 text-xs font-mono border-b border-[#1E2736] pb-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#C4BCB0]">Asset Class</span>
                  <span className="font-semibold text-[#F4EFE6] truncate">{assetCategory.replace(/_/g, ' ')}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#C4BCB0]">Location</span>
                  <span className="font-semibold text-[#F4EFE6] truncate">{locality}, {city}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#C4BCB0]">Normalized Area</span>
                  <span className="font-semibold text-[#C8A96E]">{areaValue} {areaUnit} ({areaDefinition})</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#C4BCB0]">Purpose</span>
                  <span className="font-semibold text-[#F4EFE6]">{valuationPurpose.replace(/_/g, ' ')}</span>
                </div>
              </div>

              <div className="p-3 bg-[#0D131D] border border-[#1E2736] rounded-[3px] space-y-1.5 text-[11px] text-[#C4BCB0]">
                <div className="font-semibold text-[#F4EFE6] flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5 text-[#C8A96E]" />
                  <span>Integer-Paise Precision &amp; Abstention</span>
                </div>
                <p className="leading-relaxed">
                  All calculations preserve immutable snapshots and generate downloadable institutional reports without payment verification.
                </p>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 px-5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-wider rounded-[3px] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {busy ? 'Evaluating 5 Engines...' : 'Run Multi-Method Valuation →'}
              </button>
            </InstitutionalCardContent>
          </InstitutionalCard>
        </form>
      )}

      {/* TAB 2: VALUATION DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {!outputs ? (
            <InstitutionalCard className="p-10 text-center space-y-3">
              <Calculator className="w-7 h-7 text-[#C8A96E] mx-auto" />
              <p className="text-sm font-semibold text-[#F4EFE6]">No Active Evaluation Loaded</p>
              <p className="text-xs text-[#C4BCB0] max-w-md mx-auto">
                Run a multi-method valuation in the New Valuation studio or select a saved case in Valuation History to inspect all 4 outputs and engine weights.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('new')}
                className="px-4 py-2 bg-[#C8A96E] hover:bg-[#0D131D] text-[#0A0E14] text-xs font-semibold rounded-[3px] cursor-pointer"
              >
                Go to New Valuation
              </button>
            </InstitutionalCard>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricDisplay
                  label="Output 1 · Market Value"
                  value={fmtPaiseStr(outputs.marketValueOutput?.estimatedMarketValuePaise as string)}
                  subtext={`Confidence: ${String(outputs.evidenceConfidence?.label || 'INSUFFICIENT_EVIDENCE')}`}
                  accent="forest"
                />
                <MetricDisplay
                  label="Output 2 · Rental Value"
                  value={`${fmtPaiseStr(outputs.rentalValueOutput?.estimatedMonthlyRentPaise as string)} / mo`}
                  subtext={`Gross: ${String(outputs.rentalValueOutput?.grossRentalYieldPct ?? 'N/A')}% · Net: ${String(outputs.rentalValueOutput?.netRentalYieldPct ?? 'N/A')}%`}
                  accent="brass"
                />
                <MetricDisplay
                  label="Output 3 · Investment Value"
                  value={fmtPaiseStr(outputs.investmentValueOutput?.investorAcquisitionValuePaise as string)}
                  subtext={`Prop IRR: ${String(outputs.investmentValueOutput?.basePropertyIrrPct ?? 'N/A')}% · Eq IRR: ${String(outputs.investmentValueOutput?.baseLeveragedEquityIrrPct ?? 'N/A')}%`}
                  accent="success"
                />
                <MetricDisplay
                  label="Output 4 · Risk-Adjusted"
                  value={`${Array.isArray(outputs.riskAdjustedOutput?.criticalUnresolvedIssues) ? (outputs.riskAdjustedOutput.criticalUnresolvedIssues as unknown[]).length : 0} Flags`}
                  subtext="Zero arbitrary % deduction"
                  accent="warning"
                />
              </div>

              <InstitutionalCard className="overflow-hidden border-t-2 border-t-[#C8A96E]">
                <InstitutionalCardHeader className="bg-[#0D131D]/60">
                  <h3 className="text-sm font-bold text-[#F4EFE6]">
                    Automatic Methodology Selection &amp; Independent Engine Outputs
                  </h3>
                </InstitutionalCardHeader>
                <DataTable className="border-0 rounded-none">
                  <thead>
                    <tr className="border-b border-[#1E2736] bg-[#111722] text-[10px] font-mono font-semibold uppercase tracking-wider text-[#C4BCB0]">
                      <th className="py-3 px-4">Methodology</th>
                      <th className="py-3 px-4">Selection Status</th>
                      <th className="py-3 px-4">Indicated Value</th>
                      <th className="py-3 px-4">Evidence Score</th>
                      <th className="py-3 px-4">Rationale</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2736] text-xs">
                    {methodResults.map((m) => (
                      <tr key={String(m.method)} className="hover:bg-[#0D131D]">
                        <td className="py-3 px-4 font-semibold text-[#F4EFE6]">{String(m.method).replace(/_/g, ' ')}</td>
                        <td className="py-3 px-4">
                          <StatusBadge tone="primary">{String(m.selectionStatus)}</StatusBadge>
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold tabular-nums">{fmtPaiseStr(m.indicatedValuePaise as string)}</td>
                        <td className="py-3 px-4 font-mono tabular-nums">{String(m.evidenceScore ?? 0)} / 100</td>
                        <td className="py-3 px-4 text-[#C4BCB0]">{String(m.selectionRationale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </InstitutionalCard>
            </>
          )}
        </div>
      )}

      {/* TAB 3: MARKET VALUE */}
      {activeTab === 'market' && (
        <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#F4EFE6]">Reconciled Market Value &amp; Gujarat Jantri Distinction</h3>
          {outputs ? (
            <div className="space-y-3 text-xs">
              <p><strong>Midpoint:</strong> {fmtPaiseStr(outputs.marketValueOutput?.estimatedMarketValuePaise as string)}</p>
              <p><strong>Range:</strong> {fmtPaiseStr(outputs.marketValueOutput?.rangeMinPaise as string)} — {fmtPaiseStr(outputs.marketValueOutput?.rangeMaxPaise as string)}</p>
              <p><strong>Gujarat Jantri Statutory Reference (Non-Market):</strong> {fmtPaiseStr(outputs.marketValueOutput?.jantriReferencePaise as string)}</p>
              <p className="text-[#C4BCB0]">{String(outputs.marketValueOutput?.jantriDisclaimer || '')}</p>
              {Boolean(outputs.reconciliation?.varianceWarning) && (
                <div className="p-3 bg-amber-950/35 border border-[#C8A96E]/40 text-amber-300">
                  {String(outputs.reconciliation.varianceWarning)}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#C4BCB0]">Evaluate a case to inspect Market Value reconciliation.</p>
          )}
        </div>
      )}

      {/* TAB 4: RENTAL VALUATION */}
      {activeTab === 'rental' && (
        <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-[#F4EFE6]">Rental Valuation &amp; NOI Capitalisation</h3>
          {outputs ? (
            <>
              <p><strong>Indicative Monthly Rent:</strong> {fmtPaiseStr(outputs.rentalValueOutput?.estimatedMonthlyRentPaise as string)}</p>
              <p><strong>Annual Rental Income:</strong> {fmtPaiseStr(outputs.rentalValueOutput?.annualRentalIncomePaise as string)}</p>
              <p><strong>Gross Rental Yield:</strong> {String(outputs.rentalValueOutput?.grossRentalYieldPct ?? 'N/A')}% | <strong>Net Rental Yield:</strong> {String(outputs.rentalValueOutput?.netRentalYieldPct ?? 'N/A')}%</p>
              <p className="text-[#C4BCB0]">{String(outputs.rentalValueOutput?.disclaimer || '')}</p>
            </>
          ) : (
            <p className="text-[#C4BCB0]">Evaluate a case with rental inputs to inspect Income Capitalisation.</p>
          )}
        </div>
      )}

      {/* TAB 5: INVESTMENT VALUATION */}
      {activeTab === 'investment' && (
        <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#F4EFE6]">Investor-Specific DCF Scenarios (Distinct From Market Value)</h3>
            <p className="text-[11px] text-[#C4BCB0] mt-0.5">
              Property-level unlevered IRR is strictly separated from Leveraged Equity IRR.
            </p>
          </div>
          {dcfScenarios.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1E2736] text-[#C4BCB0]">
                    <th className="py-2 pr-4">Scenario</th>
                    <th className="py-2 pr-4">Discount / Exit Cap</th>
                    <th className="py-2 pr-4">NPV</th>
                    <th className="py-2 pr-4">Property IRR</th>
                    <th className="py-2 pr-4">Leveraged Equity IRR</th>
                    <th className="py-2">Terminal Value</th>
                  </tr>
                </thead>
                <tbody>
                  {dcfScenarios.map((s) => (
                    <tr key={String(s.scenarioName)} className="border-b border-[#1E2736]">
                      <td className="py-2 pr-4 font-semibold">{String(s.scenarioName)}</td>
                      <td className="py-2 pr-4">{String(s.discountRatePct)}% / {String(s.terminalCapRatePct)}%</td>
                      <td className="py-2 pr-4">{fmtPaiseStr(s.npvPaise as string)}</td>
                      <td className="py-2 pr-4">{String(s.propertyIrrPct ?? 'N/A')}%</td>
                      <td className="py-2 pr-4">{String(s.leveragedEquityIrrPct ?? 'N/A')}%</td>
                      <td className="py-2">{fmtPaiseStr(s.terminalValuePaise as string)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-[#C4BCB0]">No DCF scenarios evaluated yet.</p>
          )}
        </div>
      )}

      {/* TAB 6: RISK-ADJUSTED ASSESSMENT */}
      {activeTab === 'risk' && (
        <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-[#F4EFE6]">Risk-Adjusted Assessment (Legal, Title &amp; RERA Integration)</h3>
          {outputs ? (
            <>
              <p><strong>Unadjusted Market Value:</strong> {fmtPaiseStr(outputs.riskAdjustedOutput?.unadjustedMarketValuePaise as string)}</p>
              <p className="text-[#F4EFE6]">{String(outputs.riskAdjustedOutput?.qualitativeAssessmentSummary || '')}</p>
              <ul className="list-disc pl-5 text-[#C4BCB0] space-y-1">
                {((outputs.riskAdjustedOutput?.requiredProfessionalVerification as string[]) || []).map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-[#C4BCB0]">Evaluate a case to inspect Risk-Adjusted Assessment.</p>
          )}
        </div>
      )}

      {/* TAB 7: COMPARABLE PROPERTIES */}
      {activeTab === 'comps' && (
        <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-3">
          <h3 className="text-sm font-bold text-[#F4EFE6]">Comparable Properties &amp; Transparent Adjustment Ledger</h3>
          {comps.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1E2736] text-[#C4BCB0]">
                    <th className="py-2 pr-4">Comparable</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Original Rate</th>
                    <th className="py-2 pr-4">Net Adj %</th>
                    <th className="py-2 pr-4">Adjusted Rate</th>
                    <th className="py-2">Relevance</th>
                  </tr>
                </thead>
                <tbody>
                  {comps.map((c) => (
                    <tr key={String(c.id)} className="border-b border-[#1E2736]">
                      <td className="py-2 pr-4 font-medium">{String(c.label)}</td>
                      <td className="py-2 pr-4">{String(c.verificationStatus)}</td>
                      <td className="py-2 pr-4">INR {Number(c.originalRatePerSqFtRupees).toLocaleString('en-IN')}/sq.ft</td>
                      <td className="py-2 pr-4">{String((c.adjustmentsPct as Record<string, unknown>)?.totalNetAdjustmentPct ?? 0)}%</td>
                      <td className="py-2 pr-4 font-semibold">INR {Number(c.adjustedRatePerSqFtRupees).toLocaleString('en-IN')}/sq.ft</td>
                      <td className="py-2">{String(c.relevanceScore)} / 100</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-[#C4BCB0]">No comparable properties evaluated yet.</p>
          )}
        </div>
      )}

      {/* TAB 8: VALUATION HISTORY & REVIEWER WORKFLOW */}
      {activeTab === 'history' && (
        <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#F4EFE6]">Valuation History &amp; Reviewer Sign-Off</h3>
          {selectedCase && (
            <div className="p-4 bg-[#0D131D] border border-[#1E2736] space-y-2">
              <p className="text-xs font-semibold text-[#F4EFE6]">
                Record Professional Reviewer Approval for {String(selectedCase.referenceCode)}
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={amendReason}
                  onChange={(e) => setAmendReason(e.target.value)}
                  placeholder="Documented reviewer reason (retains original calculation & audit trail)..."
                  className="flex-1 h-9 px-3 border border-[#1E2736] text-xs bg-[#111722]"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleReviewerApprove}
                  className="px-4 h-9 bg-[#C8A96E] text-[#0A0E14] text-xs font-semibold rounded-xs"
                >
                  Approve Reconciliation
                </button>
              </div>
            </div>
          )}
          <div className="space-y-2">
            {cases.length === 0 ? (
              <p className="text-xs text-[#C4BCB0]">No persisted valuation cases yet.</p>
            ) : (
              cases.map((c) => (
                <div key={String(c.id)} className="p-3 border border-[#1E2736] flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-[#F4EFE6]">{String(c.propertyTitle)} ({String(c.referenceCode)})</p>
                    <p className="text-[#C4BCB0]">{String(c.assetCategory).replace(/_/g, ' ')} · {String(c.locality)}, {String(c.city)} · Status: {String(c.status)}</p>
                  </div>
                  <div className="flex items-center gap-3 text-right">
                    <div>
                      <p className="font-semibold text-[#F4EFE6]">{fmtPaiseStr(c.marketValueMidPaise as string)}</p>
                      <p className="text-[11px] text-[#C4BCB0]">{String(c.confidenceLabel)}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSelectHistoryCase(String(c.id))}
                      className="px-3 py-1.5 bg-[#C8A96E] text-[#0A0E14] text-[11px] font-semibold rounded-xs hover:bg-[#0D131D] disabled:opacity-50"
                    >
                      Open Report
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 9: MARKET MONITORING */}
      {activeTab === 'monitoring' && (
        <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-[#F4EFE6]">Continuous Valuation Monitoring (Periodic Source Refresh)</h3>
          <p className="text-[#C4BCB0]">
            Receive alerts when material changes (&ge; 5%) occur in comparable transactions, market rates, rentals, infrastructure status, or property risk indicators.
          </p>
          <button
            type="button"
            disabled={!selectedCase || busy}
            onClick={handleEnableMonitoring}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#C8A96E] text-[#0A0E14] text-xs font-semibold rounded-xs disabled:opacity-50"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>Enable Monthly Valuation Monitoring</span>
          </button>
        </div>
      )}

      {/* TAB 10: REPORTS & SOURCE REGISTRY */}
      {activeTab === 'reports' && (
        <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-4">
          <div className="p-3 bg-emerald-950/40 border border-emerald-700/50 text-xs text-emerald-300 flex items-center justify-between gap-3">
            <span>
              <strong>Free Access Active:</strong> Valuation reports, interactive previews, and PDF downloads are currently free for all signed-in Customer and Admin accounts (no payment required).
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#F4EFE6]">Institutional Valuation Intelligence Report</h3>
              <p className="text-xs text-[#C4BCB0]">Includes methodology selection, reconciliation, all 4 outputs, source register, and statutory disclaimer.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!selectedCase || !evalResult}
                onClick={() => setShowReportPreview((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 border border-[#1E2736] bg-[#0D131D] text-[#F4EFE6] text-xs font-semibold rounded-xs disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{showReportPreview ? 'Hide Report Preview' : 'Preview Report'}</span>
              </button>
              <button
                type="button"
                disabled={!selectedCase || !evalResult || busy}
                onClick={handleGenerateReport}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#C8A96E] text-[#0A0E14] text-xs font-semibold rounded-xs disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Generate Free PDF Report</span>
              </button>
            </div>
          </div>

          {showReportPreview && selectedCase && outputs && (
            <div className="p-4 bg-[#0D131D] border border-[#1E2736] space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-[#1E2736] pb-2">
                <span className="font-bold text-[#F4EFE6]">
                  Report Preview · {String(selectedCase.propertyTitle)} ({String(selectedCase.referenceCode)})
                </span>
                <span className="font-mono text-[11px] text-[#C8A96E] font-semibold">
                  FREE ACCESS PREVIEW
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="p-2.5 bg-[#111722] border border-[#1E2736]">
                  <p className="text-[10px] uppercase text-[#C4BCB0]">Market Value</p>
                  <p className="font-bold text-[#F4EFE6] mt-0.5">{fmtPaiseStr(outputs.marketValueOutput?.estimatedMarketValuePaise as string)}</p>
                </div>
                <div className="p-2.5 bg-[#111722] border border-[#1E2736]">
                  <p className="text-[10px] uppercase text-[#C4BCB0]">Rental Value</p>
                  <p className="font-bold text-[#F4EFE6] mt-0.5">{fmtPaiseStr(outputs.rentalValueOutput?.estimatedMonthlyRentPaise as string)} / mo</p>
                </div>
                <div className="p-2.5 bg-[#111722] border border-[#1E2736]">
                  <p className="text-[10px] uppercase text-[#C4BCB0]">Investment Value</p>
                  <p className="font-bold text-[#F4EFE6] mt-0.5">{fmtPaiseStr(outputs.investmentValueOutput?.investorAcquisitionValuePaise as string)}</p>
                </div>
                <div className="p-2.5 bg-[#111722] border border-[#1E2736]">
                  <p className="text-[10px] uppercase text-[#C4BCB0]">Confidence</p>
                  <p className="font-bold text-[#F4EFE6] mt-0.5">{String(outputs.evidenceConfidence?.label || 'MODERATE')}</p>
                </div>
              </div>
              <p className="text-[#C4BCB0]">{String(outputs.riskAdjustedOutput?.qualitativeAssessmentSummary || '')}</p>
            </div>
          )}

          {reportInfo && (
            <div className="p-3 bg-emerald-950/40 border border-emerald-700/50 flex items-center justify-between text-xs">
              <span>Report Ready: <strong>{reportInfo.reportReference}</strong> (SHA-256: {reportInfo.sha256.slice(0, 16)}...)</span>
              <a
                href={reportInfo.downloadUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#C8A96E] text-[#0A0E14] font-semibold rounded-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </a>
            </div>
          )}

          {persistedReports.length > 0 && (
            <div className="pt-2 border-t border-[#1E2736] space-y-2">
              <h4 className="text-xs font-bold text-[#F4EFE6]">Your Completed Valuation PDF Reports ({persistedReports.length})</h4>
              <div className="space-y-2">
                {persistedReports.map((r) => (
                  <div key={String(r.id)} className="p-3 border border-[#1E2736] flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#F4EFE6]">{String(r.subjectTitle)}</p>
                      <p className="text-[11px] font-mono text-[#C4BCB0]">
                        {String(r.reportReference)} · {String(r.confidenceLevel)} · {String(r.pageCount)} page(s)
                      </p>
                    </div>
                    <a
                      href={String(r.downloadUrl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#C8A96E] text-[#0A0E14] font-semibold rounded-xs shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download PDF</span>
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-[#1E2736]">
            <h4 className="text-xs font-bold text-[#F4EFE6] mb-2">Gujarat &amp; Pan-India Data-Source Registry ({sources.length})</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {sources.map((s) => (
                <div key={String(s.id)} className="p-2.5 border border-[#1E2736] text-[11px]">
                  <p className="font-semibold text-[#F4EFE6]">{String(s.sourceName)}</p>
                  <p className="text-[#C4BCB0]">{String(s.evidenceClassification)} · {String(s.availability)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Part R Statutory Disclaimer */}
      <div className="bg-[#0D131D] border border-[#1E2736] p-4 text-[11px] leading-relaxed text-[#C4BCB0]">
        {VALUATION_STATUTORY_DISCLAIMER}
      </div>
    </div>
  );
}

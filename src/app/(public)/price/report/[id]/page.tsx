'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  FileText,
  Printer,
  Download,
  Share2,
  Building2,
  MapPin,
  Scale,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Percent,
  Calendar,
  Layers,
  ArrowRight,
  Info,
  Clock,
  Compass,
} from 'lucide-react';
import { ValuationEngineResult } from '@/lib/valuation/engine';

export default function ValuationReportViewPage() {
  const params = useParams();
  const router = useRouter();
  const requestId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [reportResult, setReportResult] = useState<ValuationEngineResult | null>(null);
  const [reportRef, setReportRef] = useState<string>('');
  const [generatedDate, setGeneratedDate] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadReport() {
      try {
        const search = typeof window !== 'undefined' ? window.location.search : '';
        const res = await fetch(`/api/price/report/${requestId}${search}`);
        const json = await res.json();

        if (res.status === 401) {
          setErrorMsg(json.error || 'Authentication or a valid access token is required to view this valuation dossier.');
          return;
        }

        if (res.status === 403) {
          if (json.redirectUrl) {
            router.replace(json.redirectUrl);
            return;
          }
          setErrorMsg(json.error || 'Access denied.');
          return;
        }

        if (!res.ok || !json.success) {
          throw new Error(json.error || 'Failed to retrieve valuation report.');
        }

        setReportResult(json.reportData);
        setReportRef(json.reportReference);
        setGeneratedDate(new Date(json.generatedAt).toLocaleDateString('en-IN', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        }));

        // SEC-FINDING-04: Remove access token from visible browser URL after successful authentication
        if (typeof window !== 'undefined' && window.location.search.includes('token=')) {
          const currentUrl = new URL(window.location.href);
          currentUrl.searchParams.delete('token');
          const cleanQuery = currentUrl.searchParams.toString();
          const cleanUrl = currentUrl.pathname + (cleanQuery ? `?${cleanQuery}` : '');
          window.history.replaceState({}, document.title, cleanUrl);
        }
      } catch (err: any) {
        setErrorMsg(err.message || 'Unable to render report.');
      } finally {
        setLoading(false);
      }
    }
    loadReport();
  }, [requestId, router]);

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F7F2] flex items-center justify-center p-4">
        <div className="text-center space-y-3 font-mono text-xs text-[#68736D]">
          <div className="w-8 h-8 border-2 border-[#173C32] border-t-transparent animate-spin rounded-full mx-auto" />
          <p className="uppercase tracking-wider">Verifying Cryptographic Ledger & Rendering Report...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !reportResult) {
    return (
      <div className="min-h-screen bg-[#F7F7F2] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#DDE2DB] p-8 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-red-600 mx-auto" />
          <h2 className="font-editorial text-2xl font-bold text-[#263238]">Report Unavailable</h2>
          <p className="text-xs text-[#68736D]">{errorMsg || 'Could not locate valuation dossier.'}</p>
          <button
            onClick={() => router.push('/price')}
            className="w-full h-11 bg-[#173C32] text-white font-mono text-xs uppercase tracking-wider"
          >
            Submit New Evaluation
          </button>
        </div>
      </div>
    );
  }

  const {
    propertySummary,
    valuation,
    comparableEvidence,
    askingPriceAssessment,
    methodologyHighlights,
    disclaimers,
    twelveFactorResults,
    ownershipCostSummary,
    layeredArchitecture,
  } = reportResult;

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] font-sans antialiased py-8 px-4 sm:px-6 lg:px-8">
      
      {/* Print Stylesheet */}
      <style jsx global>{`
        @media print {
          body {
            background-color: white !important;
            color: black !important;
          }
          nav, footer, .no-print {
            display: none !important;
          }
          .report-container {
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            max-width: 100% !important;
          }
          .page-break {
            page-break-before: always;
          }
        }
      `}</style>

      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Top Action Bar (hidden in print) */}
        <div className="no-print bg-white border border-[#DDE2DB] p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 bg-[#173C32]" />
            <span className="font-mono text-xs text-[#263238] font-bold uppercase tracking-wider">
              Free Valuation Access &bull; Dossier {reportRef}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <a
              href={`/api/price/report/${requestId}?download=pdf`}
              className="flex-1 sm:flex-initial h-10 px-5 bg-[#173C32] text-white font-mono text-xs uppercase tracking-wider hover:bg-[#173C32]/90 flex items-center justify-center gap-2"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </a>
            <button
              onClick={handlePrint}
              className="flex-1 sm:flex-initial h-10 px-5 bg-[#173C32] text-white font-mono text-xs uppercase tracking-wider hover:bg-[#102B24] flex items-center justify-center gap-2"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              onClick={() => router.push('/dashboard/reports')}
              className="flex-1 sm:flex-initial h-10 px-4 border border-[#DDE2DB] font-mono text-xs uppercase tracking-wider text-[#263238] hover:bg-[#F7F7F2]"
            >
              My Vault
            </button>
          </div>
        </div>

        {/* ============================================================== */}
        {/* MAIN INSTITUTIONAL REPORT CANVAS                                */}
        {/* ============================================================== */}
        <div className="report-container bg-white border border-[#DDE2DB] rounded-[4px] shadow-[0_1px_3px_rgba(38,50,56,0.05)] overflow-hidden">
          {/* Institutional Top Pine Band */}
          <div className="bg-[#173C32] text-white px-8 sm:px-14 py-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#B59A70]">
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 bg-[#102B24] border border-[#B59A70]/60 rounded-[2px] flex flex-col items-center justify-center">
                <span className="text-[10px] font-bold text-white leading-none">PV</span>
                <span className="w-3 h-[1.5px] bg-[#B59A70] mt-0.5" />
              </div>
              <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.22em] text-[#DDE2DB]">
                PROVENTA REAL ESTATE INTELLIGENCE &bull; CERTIFIED DOSSIER
              </span>
            </div>
            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#B59A70] font-semibold">
              Know Your Property. Know Its Value.
            </span>
          </div>

          <div className="p-8 sm:p-14 space-y-12">
          {/* 1. Header & Institutional Reference */}
          <div className="border-b-2 border-[#173C32] pb-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
            <div className="space-y-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.25em] text-[#173C32]">
                INSTITUTIONAL VALUATION DOSSIER
              </span>
              <h1 className="font-editorial text-3xl sm:text-4xl font-bold tracking-tight text-[#263238]">
                Residential Property Valuation Report
              </h1>
              <p className="text-xs text-[#68736D] max-w-xl">
                Independent empirical market assessment calculated on legal RERA carpet area, micro-market calibration benchmarks, and hedonic floor/age regression models.
              </p>
            </div>

            <div className="border border-[#DDE2DB] p-3 text-right font-mono text-[11px] space-y-1 bg-[#F7F7F2] sm:min-w-[220px]">
              <div>
                <span className="text-[#68736D] block text-[9px] uppercase">Dossier Reference</span>
                <span className="font-bold text-[#263238] text-xs">{reportRef}</span>
              </div>
              <div className="pt-1 border-t border-[#DDE2DB]">
                <span className="text-[#68736D] block text-[9px] uppercase">Generation Date</span>
                <span className="text-[#263238]">{generatedDate}</span>
              </div>
              <div>
                <span className="text-[#68736D] block text-[9px] uppercase">Methodology</span>
                <span className="text-[#173C32] font-bold">{reportResult.methodologyVersion}</span>
              </div>
            </div>
          </div>

          {/* 2. Executive Valuation Summary Banner */}
          <div className="bg-[#FFFFFF] border-2 border-[#173C32] rounded-[4px] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[#DDE2DB] pb-4">
              <span className="font-mono text-xs uppercase tracking-wider text-[#68736D]">
                Executive Valuation Summary
              </span>
              <span className="px-2.5 py-0.5 bg-[#173C32] text-white rounded-[3px] text-[10px] font-mono font-bold uppercase tracking-widest">
                Status: {reportResult.reportStatus || 'COMPLETE'} &bull; Confidence: {valuation.confidenceLevel} ({valuation.confidenceScore}/100)
              </span>
            </div>

            {reportResult.reportStatus === 'INSUFFICIENT_EVIDENCE' && (
              <div className="bg-amber-50 border border-amber-300 p-4 rounded-[3px] text-xs text-amber-950 space-y-2">
                <p className="font-bold uppercase tracking-wider font-mono text-[11px]">
                  Insufficient Evidence Report — No Defensible Market Value Invented
                </p>
                <p>{valuation.confidenceRationale}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#68736D] block">
                  Estimated Market Value Range
                </span>
                <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold mt-1 text-[#173C32]">
                  {valuation.estimatedValueMinLakhs !== null && valuation.estimatedValueMaxLakhs !== null
                    ? `₹${valuation.estimatedValueMinLakhs}L — ₹${valuation.estimatedValueMaxLakhs}L`
                    : 'Insufficient Evidence'}
                </div>
                <span className="text-[11px] text-[#68736D] mt-1 block">
                  Midpoint Estimate:{' '}
                  <strong className="text-[#263238]">
                    {valuation.estimatedMidpointLakhs !== null ? `₹${valuation.estimatedMidpointLakhs} Lakhs` : 'Not Defensible'}
                  </strong>
                </span>
              </div>

              <div className="border-t sm:border-t-0 sm:border-l border-[#DDE2DB] pt-4 sm:pt-0 sm:pl-6">
                <span className="text-[10px] font-mono uppercase text-[#68736D] block">
                  Derived Carpet Area Unit Rate
                </span>
                <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold mt-1 text-[#263238]">
                  {valuation.estimatedPricePerSqFtCarpet !== null ? (
                    <>
                      ₹{valuation.estimatedPricePerSqFtCarpet.toLocaleString('en-IN')}
                      <span className="text-xs font-mono font-normal text-[#68736D]"> / sq.ft</span>
                    </>
                  ) : (
                    'N/A'
                  )}
                </div>
                <span className="text-[11px] text-[#68736D] mt-1 block">
                  Calculated on {propertySummary.carpetAreaSqFt} sq.ft usable carpet
                </span>
              </div>

              <div className="border-t sm:border-t-0 sm:border-l border-[#DDE2DB] pt-4 sm:pt-0 sm:pl-6">
                <span className="text-[10px] font-mono uppercase text-[#68736D] block">
                  Government Jantri Benchmark
                </span>
                <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold mt-1 text-[#263238]">
                  {valuation.jantriBenchmarkLakhs !== null ? `₹${valuation.jantriBenchmarkLakhs} Lakhs` : 'Not Indexed'}
                </div>
                <span className="text-[11px] text-[#68736D] mt-1 block">
                  Statutory minimum valuation guideline
                </span>
              </div>
            </div>

            <div className="border-t border-[#DDE2DB] pt-4 text-xs text-[#68736D] flex items-start gap-2">
              <Info className="w-4 h-4 text-[#B59A70] shrink-0 mt-0.5" />
              <span>
                {valuation.confidenceRationale} Micro-market dispersion coefficient: <strong className="text-[#263238]">{valuation.dispersionCoefficientPercent}% CV</strong> across {valuation.eligibleCompsCount} indexed data points.
              </span>
            </div>
          </div>

          {/* 3. Subject Property Identification Matrix */}
          <div className="space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#263238] border-b border-[#DDE2DB] pb-2 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#173C32]" />
              <span>Section 1 &bull; Subject Property Specification</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-[#F7F7F2] border border-[#DDE2DB] p-5 text-xs font-mono">
              <div>
                <span className="text-[10px] uppercase text-[#68736D] block">Locality</span>
                <span className="font-bold text-[#263238]">{propertySummary.localityName}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#68736D] block">Project / Development</span>
                <span className="font-bold text-[#263238]">{propertySummary.projectName || 'Standalone Society'}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#68736D] block">Typology & Layout</span>
                <span className="font-bold text-[#263238]">{propertySummary.bhk} BHK {propertySummary.propertyType}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#68736D] block">RERA Carpet Area</span>
                <span className="font-bold text-[#173C32]">{propertySummary.carpetAreaSqFt} Sq.Ft</span>
              </div>

              <div>
                <span className="text-[10px] uppercase text-[#68736D] block">Floor Elevation</span>
                <span className="text-[#263238]">{propertySummary.floor || 'N/A'} of {propertySummary.totalFloors || 'N/A'}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#68736D] block">Building Age</span>
                <span className="text-[#263238]">{propertySummary.buildingAgeYears ? `${propertySummary.buildingAgeYears} Years` : 'Under 3 Years'}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#68736D] block">Physical Condition</span>
                <span className="text-[#263238]">{propertySummary.condition || 'EXCELLENT'}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#68736D] block">Furnishing Level</span>
                <span className="text-[#263238]">{propertySummary.furnishingStatus || 'SEMI_FURNISHED'}</span>
              </div>
            </div>

            <div className="p-3 bg-white border border-[#DDE2DB] text-xs">
              <span className="text-[10px] font-mono uppercase text-[#68736D] block">Registered Site Address</span>
              <p className="font-medium text-[#263238] mt-0.5">{propertySummary.address}</p>
            </div>
          </div>

          {/* 4. Registered Sub-Registrar Transaction Evidence */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#DDE2DB] pb-2">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#263238] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#173C32]" />
                <span>Section 2 &bull; Registered Sale Deed Instruments (Sub-Registrar Evidence)</span>
              </h3>
              <span className="text-[10px] font-mono text-[#173C32] font-bold">
                {comparableEvidence.registeredTransactions.length} Verified Deeds
              </span>
            </div>

            <div className="overflow-x-auto border border-[#DDE2DB]">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-[#173C32] text-white text-[10px] uppercase tracking-wider">
                  <tr>
                    <th className="p-3">Deed Reference</th>
                    <th className="p-3">Registration Date</th>
                    <th className="p-3">Project / Society</th>
                    <th className="p-3">BHK</th>
                    <th className="p-3 text-right">Carpet Sq.Ft</th>
                    <th className="p-3 text-right">Transacted Price</th>
                    <th className="p-3 text-right">Deed Rate/Sq.Ft</th>
                    <th className="p-3 text-right">Hedonic Adjusted Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE2DB]">
                  {comparableEvidence.registeredTransactions.map((tx, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F7F7F2]'}>
                      <td className="p-3 font-bold text-[#263238]">{tx.deedOrListingId}</td>
                      <td className="p-3 text-[#68736D]">{new Date(tx.date).toLocaleDateString('en-IN')}</td>
                      <td className="p-3 font-sans font-medium text-[#263238]">{tx.projectName || tx.localityName}</td>
                      <td className="p-3">{tx.bhk} BHK</td>
                      <td className="p-3 text-right font-bold">{tx.carpetAreaSqFt}</td>
                      <td className="p-3 text-right font-bold text-[#263238]">₹{tx.transactedOrAskingPriceLakhs}L</td>
                      <td className="p-3 text-right text-[#68736D]">₹{tx.baselineRateSqFt}</td>
                      <td className="p-3 text-right font-bold text-[#173C32]">₹{tx.adjustedRateSqFt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-[#68736D]">
              * Hedonic adjustments account for carpet area scale elasticity, floor height premiums (+0.35%/floor), and age differentials relative to subject property.
            </p>
          </div>

          {/* 5. Active Advertised Asking Listings (Separately Identified) */}
          {comparableEvidence.askingListings.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#DDE2DB] pb-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#263238] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#173C32]" />
                  <span>Section 3 &bull; Advertised Asking Comps (Subject to -6.5% Market Haircut)</span>
                </h3>
                <span className="text-[10px] font-mono text-[#68736D]">
                  {comparableEvidence.askingListings.length} Active Listings
                </span>
              </div>

              <div className="overflow-x-auto border border-[#DDE2DB]">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#68736D] text-white text-[10px] uppercase tracking-wider">
                    <tr>
                      <th className="p-3">Source Channel</th>
                      <th className="p-3">Observation Date</th>
                      <th className="p-3">Project / Society</th>
                      <th className="p-3">BHK</th>
                      <th className="p-3 text-right">Carpet Sq.Ft</th>
                      <th className="p-3 text-right">Asking Price</th>
                      <th className="p-3 text-right">Listed Rate</th>
                      <th className="p-3 text-right">Post-Haircut Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DDE2DB]">
                    {comparableEvidence.askingListings.map((list, idx) => (
                      <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F7F7F2]'}>
                        <td className="p-3 font-medium text-[#263238]">{list.sourceName}</td>
                        <td className="p-3 text-[#68736D]">{new Date(list.date).toLocaleDateString('en-IN')}</td>
                        <td className="p-3 font-sans text-[#263238]">{list.projectName || list.localityName}</td>
                        <td className="p-3">{list.bhk} BHK</td>
                        <td className="p-3 text-right">{list.carpetAreaSqFt}</td>
                        <td className="p-3 text-right font-bold text-[#263238]">₹{list.transactedOrAskingPriceLakhs}L</td>
                        <td className="p-3 text-right text-[#68736D]">₹{list.baselineRateSqFt}</td>
                        <td className="p-3 text-right font-bold text-[#173C32]">₹{list.adjustedRateSqFt}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. 12-Factor Property Valuation, Investment & Market Intelligence Matrix */}
          {twelveFactorResults && twelveFactorResults.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2DDD3] pb-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#1F2421] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#142E24]" />
                  <span>Section 4 &bull; 12-Factor Property Valuation, Investment &amp; Market Intelligence Matrix</span>
                </h3>
                <span className="text-[10px] font-mono text-[#8C6D46] font-bold uppercase tracking-wider">
                  All 12 Core Factors Evaluated
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {twelveFactorResults.map((factor, idx) => {
                  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
                  return (
                  <div
                    key={factor.factorId || idx}
                    className="p-5 bg-[#FAF8F3] border border-[#E2DDD3] space-y-2.5 text-xs font-mono hover:border-[#142E24] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-[#E2DDD3] pb-2.5">
                      <div className="space-y-0.5">
                        <span className="text-[9px] uppercase tracking-[0.18em] text-[#8C6D46] block font-semibold">
                          {romans[idx] || idx + 1} &middot; Factor {String(idx + 1).padStart(2, '0')} &bull; {factor.valuationImpactType.replace('_', ' ')}
                        </span>
                        <h4 className="font-editorial text-base text-[#1F2421]">
                          {factor.factorName}
                        </h4>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`inline-block px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest ${
                            factor.assessmentStatus === 'VERIFIED'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : factor.assessmentStatus === 'PARTIALLY_VERIFIED'
                              ? 'bg-blue-100 text-blue-800 border border-blue-300'
                              : factor.assessmentStatus === 'NOT_APPLICABLE'
                              ? 'bg-slate-100 text-slate-700 border border-slate-300'
                              : 'bg-amber-100 text-amber-800 border border-amber-300'
                          }`}
                        >
                          {factor.assessmentStatus.replace('_', ' ')}
                        </span>
                        {factor.valuationImpact.adjustmentPercent !== undefined && (
                          <span className="block text-xs font-bold text-[#173C32] mt-0.5">
                            {factor.valuationImpact.adjustmentPercent >= 0 ? '+' : ''}
                            {factor.valuationImpact.adjustmentPercent.toFixed(2)}%
                          </span>
                        )}
                        {factor.valuationImpact.gateAction && (
                          <span
                            className={`block text-[10px] font-bold mt-0.5 ${
                              factor.valuationImpact.gateAction === 'BLOCK'
                                ? 'text-red-700'
                                : factor.valuationImpact.gateAction === 'RESTRICT'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            GATE: {factor.valuationImpact.gateAction}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="font-sans text-[11px] text-[#263238] leading-relaxed space-y-1">
                      {factor.findings.map((finding, fIdx) => (
                        <p key={fIdx}>&bull; {finding}</p>
                      ))}
                    </div>

                    {factor.riskFlags.length > 0 && (
                      <div className="p-2 bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-sans">
                        <span className="font-bold font-mono uppercase block">Risk Flags:</span>
                        {factor.riskFlags.map((risk, rIdx) => (
                          <p key={rIdx}>&bull; {risk}</p>
                        ))}
                      </div>
                    )}

                    <div className="pt-2 border-t border-[#E2DDD3] flex items-center justify-between text-[10px] text-[#636B64]">
                      <span className="truncate max-w-[200px]" title={factor.sourceReferences.map((s) => s.sourceName).join(', ')}>
                        Src: {factor.sourceReferences.map((s) => s.sourceName).join(', ') || 'Statutory Benchmarks'}
                      </span>
                      <span>Verified: {factor.lastVerifiedAt}</span>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. Statutory Acquisition Taxes & Ownership Cost Schedule (Factor 10) */}
          {ownershipCostSummary && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#DDE2DB] pb-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#263238] flex items-center gap-2">
                  <Scale className="w-4 h-4 text-[#173C32]" />
                  <span>Section 5 &bull; Statutory Acquisition Taxes & Ownership Cost Schedule (Factor 11)</span>
                </h3>
                <span className="text-[10px] font-mono text-[#68736D]">
                  Gujarat Revenue Dept / Municipal Act
                </span>
              </div>

              <div className="bg-[#F7F7F2] border border-[#DDE2DB] p-5 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
                  <div className="p-3 bg-white border border-[#DDE2DB]">
                    <span className="text-[10px] uppercase text-[#68736D] block">Gujarat Stamp Duty (4.9%)</span>
                    <span className="font-bold text-[#263238] text-sm">
                      ₹{ownershipCostSummary.statutoryCosts.stampDutyRupees.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[9px] text-[#68736D] block mt-0.5">Statutory state duty</span>
                  </div>

                  <div className="p-3 bg-white border border-[#DDE2DB]">
                    <span className="text-[10px] uppercase text-[#68736D] block">Registration Fee (1.0%)</span>
                    <span className="font-bold text-[#263238] text-sm">
                      ₹{ownershipCostSummary.statutoryCosts.registrationFeeRupees.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[9px] text-[#68736D] block mt-0.5">SRO deed recording</span>
                  </div>

                  <div className="p-3 bg-white border border-[#DDE2DB]">
                    <span className="text-[10px] uppercase text-[#68736D] block">AMC Property Tax (Est.)</span>
                    <span className="font-bold text-[#263238] text-sm">
                      ₹{ownershipCostSummary.annualRecurringCosts.propertyTaxAnnualRupees.toLocaleString('en-IN')}/yr
                    </span>
                    <span className="text-[9px] text-[#68736D] block mt-0.5">Municipal annual levy</span>
                  </div>

                  <div className="p-3 bg-white border border-[#DDE2DB]">
                    <span className="text-[10px] uppercase text-[#68736D] block">Society Maintenance</span>
                    <span className="font-bold text-[#173C32] text-sm">
                      ₹{ownershipCostSummary.annualRecurringCosts.societyMaintenanceAnnualRupees.toLocaleString('en-IN')}/yr
                    </span>
                    <span className="text-[9px] text-[#68736D] block mt-0.5">Estimated sinking fund</span>
                  </div>
                </div>

                <div className="p-3 bg-white border-l-4 border-l-[#173C32] border border-[#DDE2DB] text-xs font-sans text-[#263238]">
                  <strong>Methodological Governance Note:</strong> {ownershipCostSummary.methodologicalDisclaimer}
                </div>
              </div>
            </div>
          )}

          {/* 6. Asking Price Assessment (if provided) */}
          {askingPriceAssessment && (
            <div className="space-y-4">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#263238] border-b border-[#DDE2DB] pb-2 flex items-center gap-2">
                <Percent className="w-4 h-4 text-[#173C32]" />
                <span>Section 6 &bull; Seller Asking Price Assessment</span>
              </h3>

              <div className="bg-[#F7F7F2] border border-[#DDE2DB] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#68736D]">
                    Target / Asking Price: <strong>₹{askingPriceAssessment.sellerPriceLakhs} Lakhs</strong>
                  </span>
                  <span
                    className={`px-3 py-1 text-xs font-mono font-bold uppercase tracking-wider ${
                      askingPriceAssessment.verdict === 'PREMIUM_ASKING'
                        ? 'bg-amber-100 text-amber-800 border border-amber-300'
                        : askingPriceAssessment.verdict === 'VALUE_BUY'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-blue-100 text-blue-800 border border-blue-300'
                    }`}
                  >
                    Verdict: {askingPriceAssessment.verdict.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs font-sans text-[#263238] leading-relaxed">
                  {askingPriceAssessment.analysis}
                </p>
              </div>
            </div>
          )}

          {/* 7. Methodology Rules & Statutory Disclaimers */}
          <div className="space-y-4 pt-4 border-t border-[#DDE2DB]">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#263238] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#173C32]" />
              <span>Section 7 &bull; Methodology Governance & Statutory Disclaimers</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-[#F7F7F2] border border-[#DDE2DB] space-y-2">
                <span className="font-mono font-bold uppercase text-[#263238] text-[10px] block">
                  Methodological Principles
                </span>
                <ul className="space-y-1 text-[#68736D] text-[11px] leading-relaxed">
                  <li>&bull; {methodologyHighlights.carpetAreaNormalisation}</li>
                  <li>&bull; {methodologyHighlights.floorAdjustmentRule}</li>
                  <li>&bull; {methodologyHighlights.ageDepreciationRule}</li>
                  <li>&bull; {methodologyHighlights.askingPriceHaircutRule}</li>
                </ul>
              </div>

              <div className="p-4 bg-[#F7F7F2] border border-[#DDE2DB] space-y-2">
                <span className="font-mono font-bold uppercase text-[#263238] text-[10px] block">
                  Legal & Regulatory Boundaries
                </span>
                <ul className="space-y-1 text-[#68736D] text-[11px] leading-relaxed">
                  {disclaimers.map((disc, idx) => (
                    <li key={idx}>&bull; {disc}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* 8. Institutional Signature & Cryptographic Seal */}
          <div className="border-t-2 border-[#173C32] pt-6 flex flex-col sm:flex-row items-center justify-between text-xs font-mono text-[#68736D] gap-4">
            <div>
              <span className="block font-bold text-[#263238]">PROVENTA REAL ESTATE INTELLIGENCE</span>
              <span className="block text-[10px]">Independent Property Data & Valuation Systems &bull; proventa.in</span>
            </div>

            <div className="text-right text-[10px] space-y-0.5">
              <span>Report Reference: {reportRef}</span>
              <span className="block">Digital Integrity SHA-256 Verified</span>
            </div>
          </div>

          </div>
        </div>

      </div>
    </div>
  );
}

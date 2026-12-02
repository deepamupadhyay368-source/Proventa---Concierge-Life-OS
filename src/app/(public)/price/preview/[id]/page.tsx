'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  CheckCircle2,
  FileText,
  AlertCircle,
  Clock,
  Database,
  Layers,
  Building2,
  MapPin,
  ArrowRight,
  HelpCircle,
  RefreshCw,
  Award,
  Scale,
  Sparkles,
} from 'lucide-react';

interface PreviewData {
  requestId: string;
  referenceNo: string;
  isPaid: boolean;
  isReportReady?: boolean;
  freeAccess?: boolean;
  status: string;
  propertySummary: {
    address: string;
    localityName: string;
    projectName?: string;
    city: string;
    state: string;
    pincode: string;
    propertyType: string;
    bhk: number;
    carpetAreaSqFt: number;
    builtUpAreaSqFt?: number;
    floor?: number;
    totalFloors?: number;
    propertyAgeYears?: number;
    condition?: string;
    furnishingStatus?: string;
    parkingSpaces: number;
    transactionContext: string;
    createdAt: string;
  };
  coverage: {
    localityName: string;
    coverageLevel: string;
    valuationReady: boolean;
    registeredDeedsCount: number;
    activeListingsCount: number;
    microMarketTotalTransactions: number;
    dataSources: string[];
  };
  pricing: {
    reportType: string;
    name: string;
    priceRupees: number;
    standardPriceRupees?: number;
    discountedPriceRupees: number;
    currency: string;
    gstPercent: number;
    totalAmountPaise: number;
    isFree?: boolean;
  };
  deliveryExpectations: {
    deliveryMethod: string;
    deliveryTime: string;
    guarantee: string;
    cancellationPolicy: string;
  };
}


export default function ValuationPreviewPage() {
  const params = useParams();
  const router = useRouter();
  const requestId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<PreviewData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  // Load preview data
  useEffect(() => {
    async function loadPreview() {
      try {
        const res = await fetch(`/api/price/preview/${requestId}`);
        const json = await res.json();
        if (res.status === 401) {
          setAuthRequired(true);
          throw new Error(json.error || 'Please sign in to view your valuation preview.');
        }
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'Failed to retrieve valuation preview.');
        }

        // If report is already generated, automatically open completed dossier
        if (json.isReportReady) {
          router.replace(`/price/report/${requestId}`);
          return;
        }

        setData(json);
      } catch (err: any) {
        setErrorMsg(err.message || 'Unable to load valuation preview.');
      } finally {
        setLoading(false);
      }
    }
    loadPreview();
  }, [requestId, router]);

  const handleGenerateFreeReport = async () => {
    if (!data) return;
    setGenerating(true);
    setGenerationError(null);

    try {
      const genRes = await fetch(`/api/price/report/${data.requestId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      const genJson = await genRes.json();
      if (!genRes.ok || !genJson.success) {
        throw new Error(genJson.error || 'Failed to generate valuation report.');
      }

      router.push(genJson.reportUrl || `/price/report/${data.requestId}`);
    } catch (err: any) {
      setGenerationError(err.message || 'Valuation report generation failed.');
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F3ED] flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <RefreshCw className="w-6 h-6 animate-spin text-[#547568] mx-auto" />
          <p className="font-mono text-xs text-[#69717B] uppercase tracking-wider">
            Loading Evidence Coverage Preview...
          </p>
        </div>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-h-screen bg-[#F5F3ED] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#C8C4BA] p-6 text-center space-y-4 shadow-xs">
          <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
          <h2 className="font-editorial text-xl font-bold text-[#202B3C]">
            {authRequired ? 'Sign In Required' : 'Preview Unavailable'}
          </h2>
          <p className="text-xs text-[#69717B]">{errorMsg || 'The requested valuation request was not found.'}</p>
          {authRequired ? (
            <Link
              href={`/login?callbackUrl=${encodeURIComponent(`/price/preview/${requestId}`)}`}
              className="w-full h-10 bg-[#202B3C] text-white font-mono text-xs uppercase tracking-wider inline-flex items-center justify-center"
            >
              Sign In to Continue
            </Link>
          ) : (
            <button
              onClick={() => router.push('/price')}
              className="w-full h-10 bg-[#202B3C] text-white font-mono text-xs uppercase tracking-wider"
            >
              Return to Valuation Engine
            </button>
          )}
        </div>
      </div>
    );
  }

  const { propertySummary, coverage, pricing, deliveryExpectations } = data;

  return (
    <div className="min-h-screen bg-[#F5F3ED] text-[#202B3C] font-sans antialiased py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Header Breadcrumb & Status */}
        <div className="border-b border-[#C8C4BA] pb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="inline-block w-2.5 h-2.5 bg-[#547568]" />
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-[#547568]">
                REPORT PREVIEW &bull; COVERAGE VERIFIED
              </span>
            </div>
            <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-[#202B3C] tracking-tight">
              Evidence Coverage Preview
            </h1>
            <p className="text-xs font-mono text-[#69717B] mt-1">
              Reference: <strong className="text-[#202B3C]">{data.referenceNo}</strong> &bull; Micro-Market: {coverage.localityName}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <span className="px-3 py-1 bg-[#547568] text-white text-[10px] font-mono uppercase tracking-wider font-bold">
              Free Report Access
            </span>
            <span className="px-3 py-1 bg-[#547568]/10 text-[#547568] border border-[#547568]/30 text-[10px] font-mono font-bold uppercase tracking-wider">
              Coverage: {coverage.coverageLevel}
            </span>
          </div>
        </div>

        {generationError && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-3">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{generationError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column (8 cols): Property Summary & Evidence Coverage */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Property Parameters Card */}
            <div className="bg-white border border-[#C8C4BA] p-6 shadow-xs space-y-4">
              <div className="border-b border-[#E2DFD8] pb-3 flex items-center justify-between">
                <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-[#202B3C] flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#547568]" />
                  <span>Submitted Property Parameters</span>
                </h2>
                <span className="text-[10px] font-mono text-[#69717B]">Verified Snapshot</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs font-mono">
                <div>
                  <span className="text-[#69717B] text-[10px] uppercase block">Locality</span>
                  <span className="font-bold text-[#202B3C]">{propertySummary.localityName}</span>
                </div>
                <div>
                  <span className="text-[#69717B] text-[10px] uppercase block">Typology</span>
                  <span className="font-bold text-[#202B3C]">{propertySummary.propertyType}</span>
                </div>
                <div>
                  <span className="text-[#69717B] text-[10px] uppercase block">Configuration</span>
                  <span className="font-bold text-[#202B3C]">{propertySummary.bhk} BHK</span>
                </div>
                <div>
                  <span className="text-[#69717B] text-[10px] uppercase block">Carpet Area</span>
                  <span className="font-bold text-[#547568]">{propertySummary.carpetAreaSqFt} Sq.Ft</span>
                </div>
                <div>
                  <span className="text-[#69717B] text-[10px] uppercase block">Floor Level</span>
                  <span className="text-[#202B3C]">{propertySummary.floor || 'N/A'} of {propertySummary.totalFloors || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-[#69717B] text-[10px] uppercase block">Dedicated Parking</span>
                  <span className="text-[#202B3C]">{propertySummary.parkingSpaces} Covered</span>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E2DFD8] text-xs">
                <span className="text-[#69717B] text-[10px] font-mono uppercase block">Address</span>
                <p className="font-sans text-[#202B3C] font-medium mt-0.5">{propertySummary.address}</p>
              </div>
            </div>

            {/* Evidence Coverage Card */}
            <div className="bg-white border border-[#C8C4BA] p-6 shadow-xs space-y-4">
              <div className="border-b border-[#E2DFD8] pb-3 flex items-center justify-between">
                <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-[#202B3C] flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#547568]" />
                  <span>Available Calibration Coverage in {coverage.localityName}</span>
                </h2>
                <span className="text-[10px] font-mono text-[#547568] font-bold">Calibration Benchmark</span>
              </div>

              {/* Staging Calibration Notice Banner */}
              <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-mono text-[10px] uppercase font-bold text-amber-900 block">
                    Calibration Staging Notice &bull; Ahmedabad & Gandhinagar
                  </span>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    Automated valuation coverage is currently operating in micro-market calibration staging across South Bopal, Shela, Gota, and Science City. Official Gujarat sub-registrar deed archives are being indexed; records reflect empirical research calibrations.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-[#F5F3ED] border border-[#C8C4BA]">
                  <span className="text-[10px] font-mono uppercase text-[#69717B] block">
                    Calibrated Benchmark Transactions
                  </span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="font-editorial text-2xl sm:text-3xl font-bold text-[#202B3C]">
                      {coverage.registeredDeedsCount}
                    </span>
                    <span className="text-[10px] font-mono text-[#547568]">Sample Comps</span>
                  </div>
                  <p className="text-[11px] text-[#69717B] mt-1">
                    Empirical benchmark records indexed within &plusmn;30% carpet area tolerance in this micro-market.
                  </p>
                </div>

                <div className="p-4 bg-[#F5F3ED] border border-[#C8C4BA]">
                  <span className="text-[10px] font-mono uppercase text-[#69717B] block">
                    Active Advertised Listings
                  </span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="font-editorial text-2xl sm:text-3xl font-bold text-[#202B3C]">
                      {coverage.activeListingsCount}
                    </span>
                    <span className="text-[10px] font-mono text-[#69717B]">Asking Comps</span>
                  </div>
                  <p className="text-[11px] text-[#69717B] mt-1">
                    Observed portal listings subjected to empirical negotiation spread haircuts.
                  </p>
                </div>
              </div>

              <div className="pt-2 text-xs space-y-2">
                <span className="text-[10px] font-mono uppercase text-[#69717B] block font-bold">
                  Data Sources Indexed for this Valuation:
                </span>
                <ul className="space-y-1.5 text-[#202B3C]">
                  {coverage.dataSources.map((ds, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#547568] shrink-0 mt-0.5" />
                      <span>{ds}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Methodology & Free Access Notice */}
            <div className="bg-[#202B3C]/5 border border-[#202B3C]/20 p-5 space-y-3 text-xs">
              <div className="flex items-center gap-2 font-bold text-[#202B3C]">
                <Scale className="w-4 h-4 text-[#547568]" />
                <span>Deterministic Valuation Methodology (v1.0.0)</span>
              </div>
              <p className="text-[#69717B] leading-relaxed">
                PROVENTA does not utilize generative AI or speculative pricing heuristics. The valuation engine normalises all transactions onto RERA Carpet Area rates, applies hedonic regression adjustments for floor elevation (+0.35%/floor) and age depreciation (-0.5%/year), and determines defensible statistical confidence bands.
              </p>
              <div className="flex items-center gap-2 text-[#202B3C] font-semibold text-[11px]">
                <Sparkles className="w-3.5 h-3.5 text-[#547568]" />
                <span>Valuation reports are currently free — full valuation range and comparable evidence generate immediately for your signed-in account.</span>
              </div>
            </div>

          </div>

          {/* Right Column (5 cols): Free Report Access Summary & Generation CTA */}
          <div className="lg:col-span-5 space-y-6">
            
            <div className="bg-white border-2 border-[#202B3C] p-6 sm:p-8 shadow-sm space-y-6">
              
              <div className="border-b border-[#C8C4BA] pb-4">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#547568] block">
                  Free Report Access Active
                </span>
                <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#202B3C] mt-1">
                  Valuation Report Dossier
                </h3>
                <p className="text-xs text-[#69717B] mt-1">
                  Single property full analytical dossier with downloadable institutional PDF at zero cost.
                </p>
              </div>

              {/* Price Breakdown */}
              <div className="space-y-3 font-mono text-xs border-b border-[#E2DFD8] pb-4">
                <div className="flex items-center justify-between text-[#69717B]">
                  <span>Standard Report Fee</span>
                  <span className="line-through">₹{pricing.standardPriceRupees || pricing.discountedPriceRupees}</span>
                </div>
                <div className="flex items-center justify-between font-bold text-[#547568]">
                  <span>Current Plan Access</span>
                  <span>FREE FOR SIGNED-IN USERS</span>
                </div>
                <div className="pt-2 border-t border-[#E2DFD8] flex items-baseline justify-between text-base font-bold text-[#202B3C]">
                  <span>Total Payable</span>
                  <span className="font-editorial text-2xl text-[#547568]">₹0 (Free)</span>
                </div>
              </div>

              {/* Inclusions Checklist */}
              <div className="space-y-2 text-xs">
                <span className="text-[10px] font-mono uppercase font-bold text-[#69717B] block">
                  Report Inclusions:
                </span>
                <ul className="space-y-1.5 text-xs text-[#202B3C]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#547568] shrink-0" />
                    <span>Estimated Market Value Range (Min, Mid, Max)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#547568] shrink-0" />
                    <span>Carpet Area Unit Rate &amp; Rental Yield Calculation</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#547568] shrink-0" />
                    <span>Full Calibrated Comps &amp; Benchmark Ledger</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#547568] shrink-0" />
                    <span>Active Asking Listings Contrast</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#547568] shrink-0" />
                    <span>Government Jantri Benchmark Analysis</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#547568] shrink-0" />
                    <span>Institutional PDF Download with Reference ID</span>
                  </li>
                </ul>
              </div>

              {/* Free Generation CTA */}
              <button
                type="button"
                onClick={handleGenerateFreeReport}
                disabled={generating}
                className="w-full h-12 bg-[#547568] text-white font-mono text-xs uppercase tracking-wider font-bold hover:bg-[#547568]/90 transition-all shadow-xs flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Generating Valuation Report...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>Generate Free Valuation Report</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-3 text-[11px] text-[#69717B] font-mono">
                <ShieldCheck className="w-4 h-4 text-[#547568]" />
                <span>Authenticated account access · No payment required</span>
              </div>

              {/* Delivery & Coverage Note */}
              <div className="p-3 bg-[#F5F3ED] border border-[#C8C4BA] text-[11px] text-[#69717B] space-y-1 leading-relaxed">
                <span className="font-bold text-[#202B3C] block font-mono uppercase text-[10px]">
                  Coverage &amp; Review Policy
                </span>
                <p>
                  {deliveryExpectations.cancellationPolicy}
                </p>
              </div>

            </div>

          </div>

        </div>

      </div>
    </div>
  );
}

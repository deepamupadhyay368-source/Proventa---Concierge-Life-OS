'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  Download,
  Calendar,
  ArrowUpRight,
  ShieldCheck,
  Building2,
  Clock,
  Lock,
  PlusCircle,
  RefreshCw,
} from 'lucide-react';

interface ValuationItem {
  id: string;
  referenceNo: string;
  locality: string;
  projectName?: string;
  address: string;
  bhk: number;
  carpetAreaSqFt: number;
  status: string;
  paymentStatus: string;
  createdAt: string;
  reportUrl: string;
  pdfDownloadUrl?: string | null;
  estimatedMidpointLakhs?: number;
  estimatedRange?: string;
  confidenceScore?: number;
  confidenceLevel?: string;
  downloadCount: number;
}

interface RealEstatePdfReport {
  id: string;
  reportReference: string;
  reportType: string;
  subjectTitle: string;
  geography: string;
  confidenceLevel: string;
  pageCount: number;
  sha256Checksum: string;
  createdAt: string;
  downloadUrl: string;
}

export default function SavedReportsPage() {
  const [valuations, setValuations] = useState<ValuationItem[]>([]);
  const [pdfReports, setPdfReports] = useState<RealEstatePdfReport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadValuations() {
      try {
        const [vRes, rRes] = await Promise.all([
          fetch('/api/customer/valuations'),
          fetch('/api/real-estate/reports'),
        ]);
        const json = await vRes.json();
        if (json.success && json.items) {
          setValuations(json.items);
        }
        if (rRes.ok) {
          const rJson = await rRes.json();
          setPdfReports(rJson.reports || []);
        }
      } catch (err) {
        console.error('Failed to load valuations:', err);
      } finally {
        setLoading(false);
      }
    }
    loadValuations();
  }, []);

  return (
    <div className="space-y-8 font-sans">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E8EBEF] pb-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#29465F] font-bold">
            PROVENTA PRICE &bull; Research &amp; Valuation Vault
          </span>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#202B38]">
            Property Valuation &amp; Intelligence Reports
          </h1>
          <p className="text-xs text-[#547568] font-medium mt-1">
            Valuation reports are currently free for all signed-in accounts — generate, preview, and download reports without payment.
          </p>
        </div>

        <Link
          href="/price"
          className="h-10 px-5 bg-[#29465F] text-white text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2 hover:bg-[#29465F]/90 shadow-xs"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          <span>New Free Property Valuation</span>
        </Link>
      </div>

      {/* Institutional PDF Reports (Multi-Method Valuation & Real Estate Intelligence) */}
      <div className="space-y-4">
        <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-[#202B38] flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#29465F]" />
          <span>Generated Institutional PDF Reports ({pdfReports.length})</span>
        </h2>
        {!loading && pdfReports.length > 0 && (
          <div className="bg-white border border-[#E8EBEF] divide-y divide-[#E2DFD8]">
            {pdfReports.map((r) => (
              <div key={r.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-mono text-[10px]">
                    <span className="font-bold text-[#202B38]">{r.reportReference}</span>
                    <span className="text-[#C8C4BA]">&bull;</span>
                    <span className="text-[#697586]">{new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
                    <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 uppercase font-bold">
                      {r.confidenceLevel}
                    </span>
                  </div>
                  <h3 className="font-editorial text-base font-bold text-[#202B38]">{r.subjectTitle}</h3>
                  <p className="text-xs text-[#697586]">{r.geography} &bull; {r.pageCount} page PDF</p>
                </div>
                <a
                  href={r.downloadUrl}
                  className="h-9 px-4 bg-[#29465F] text-white text-xs font-mono uppercase tracking-wider font-bold inline-flex items-center gap-1.5 hover:bg-[#29465F]/90 self-start sm:self-center"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PDF</span>
                </a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Valuations Section */}
      <div className="space-y-4">
        <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-[#202B38] flex items-center gap-2">
          <Building2 className="w-4 h-4 text-[#29465F]" />
          <span>My Valuation Dossiers ({valuations.length})</span>
        </h2>

        {loading ? (
          <div className="p-8 text-center bg-white border border-[#E8EBEF] font-mono text-xs text-[#697586] flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-[#29465F]" />
            <span>Loading Vault Records...</span>
          </div>
        ) : valuations.length === 0 ? (
          <div className="p-8 text-center bg-white border border-[#E8EBEF] space-y-3">
            <Building2 className="w-8 h-8 text-[#C8C4BA] mx-auto" />
            <h3 className="font-editorial text-base font-bold text-[#202B38]">No 12-Factor Valuation Dossiers Yet</h3>
            <p className="text-xs text-[#697586] max-w-md mx-auto">
              Generate free, evidence-backed property valuation reports across all supported categories without payment.
            </p>
            <Link
              href="/price"
              className="inline-flex items-center mt-2 h-9 px-4 bg-[#29465F] text-white font-mono text-xs uppercase tracking-wider font-bold hover:bg-[#29465F]/90"
            >
              Generate Free Valuation Report
            </Link>
          </div>
        ) : (
          <div className="bg-white border border-[#E8EBEF] divide-y divide-[#E2DFD8]">
            {valuations.map((v) => (
              <div
                key={v.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F7F8FA]/40 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-mono text-[10px]">
                    <span className="font-bold text-[#202B38]">{v.referenceNo}</span>
                    <span className="text-[#C8C4BA]">&bull;</span>
                    <span className="text-[#697586]">{new Date(v.createdAt).toLocaleDateString('en-IN')}</span>
                    <span className="text-[#C8C4BA]">&bull;</span>
                    <span
                      className={`px-1.5 py-0.5 uppercase tracking-wider font-bold ${
                        v.status === 'COMPLETED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {v.status}
                    </span>
                  </div>

                  <h3 className="font-editorial text-base font-bold text-[#202B38]">
                    {v.bhk} BHK {v.projectName ? `${v.projectName}, ` : ''}{v.locality} ({v.carpetAreaSqFt} Sq.Ft)
                  </h3>

                  <p className="text-xs text-[#697586] font-sans truncate max-w-xl">
                    {v.address}
                  </p>

                  {v.estimatedRange && (
                    <div className="flex items-center gap-3 pt-1 text-xs font-mono">
                      <span className="text-[#29465F] font-bold">Valuation: {v.estimatedRange}</span>
                      <span className="text-[#697586]">(Midpoint: ₹{v.estimatedMidpointLakhs}L)</span>
                      <span className="text-[#697586]">Confidence: {v.confidenceLevel}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 self-start sm:self-center">
                  {v.pdfDownloadUrl && (
                    <a
                      href={v.pdfDownloadUrl}
                      className="h-9 px-3 border border-[#C8C4BA] text-[#202B38] text-xs font-mono uppercase tracking-wider font-bold inline-flex items-center gap-1.5 hover:bg-[#F5F3ED]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PDF</span>
                    </a>
                  )}
                  <Link
                    href={v.reportUrl}
                    className="h-9 px-4 bg-[#29465F] text-white text-xs font-mono uppercase tracking-wider font-bold inline-flex items-center gap-1.5 hover:bg-[#29465F]/90"
                  >
                    <span>{v.status === 'COMPLETED' ? 'View Report' : 'Generate Report'}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}

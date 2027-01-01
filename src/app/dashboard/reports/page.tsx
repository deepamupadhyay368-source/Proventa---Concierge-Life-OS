'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  Download,
  Building2,
  PlusCircle,
  ArrowUpRight,
} from 'lucide-react';
import {
  ExecutiveBanner,
  InstitutionalCard,
  LoadingState,
  EmptyState,
  StatusBadge,
} from '@/components/ui/institutional';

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
      <ExecutiveBanner
        eyebrow="PROVENTA PRICE · Research & Valuation Vault"
        title="Property Valuation & Intelligence Reports"
        description="Valuation reports, multi-method previews, and PDF dossiers are completely free for signed-in accounts without payment verification."
        badges={<StatusBadge tone="accent">Free Download Active</StatusBadge>}
        actions={
          <Link
            href="/price"
            className="h-10 px-5 bg-[#111722] hover:bg-[#161E2B] text-[#C8A96E] text-xs font-mono font-bold uppercase tracking-wider rounded-[3px] inline-flex items-center gap-2 transition-colors"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>New Free Property Valuation</span>
          </Link>
        }
      />

      {/* Institutional PDF Reports */}
      <InstitutionalCard className="overflow-hidden border-t-2 border-t-[#C8A96E]">
        <div className="px-5 py-4 border-b border-[#1E2736] bg-[#0A0E14]/60 flex items-center justify-between">
          <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-[#F4EFE6] flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#C8A96E]" />
            <span>Generated Institutional PDF Reports ({pdfReports.length})</span>
          </h2>
          <StatusBadge tone="primary">SHA-256 Verified</StatusBadge>
        </div>

        {loading ? (
          <LoadingState label="Loading institutional PDF reports…" className="border-0 rounded-none" />
        ) : pdfReports.length === 0 ? (
          <EmptyState
            title="No Generated PDF Dossiers Yet"
            description="Generate an institutional valuation report from /price to create downloadable multi-page PDF records."
            icon={<FileText className="w-5 h-5" />}
            className="border-0 rounded-none"
          />
        ) : (
          <div className="divide-y divide-[#1E2736]">
            {pdfReports.map((r) => (
              <div
                key={r.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#161E2B]/70 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                    <span className="font-bold text-[#F4EFE6]">{r.reportReference}</span>
                    <span className="text-[#DDE2DB]">&bull;</span>
                    <span className="text-[#C4BCB0]">{new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
                    <StatusBadge
                      tone={
                        r.confidenceLevel === 'INSUFFICIENT_DATA'
                          ? 'warning'
                          : r.confidenceLevel === 'LOW'
                          ? 'warning'
                          : 'success'
                      }
                    >
                      {r.confidenceLevel}
                    </StatusBadge>
                  </div>
                  <h3 className="font-editorial text-base font-bold text-[#F4EFE6]">{r.subjectTitle}</h3>
                  <p className="text-xs text-[#C4BCB0]">
                    {r.geography} &bull; <span className="font-mono">{r.pageCount} page PDF</span>
                  </p>
                </div>
                <a
                  href={r.downloadUrl}
                  className="h-9 px-4 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-mono uppercase tracking-wider font-semibold rounded-[3px] inline-flex items-center gap-1.5 self-start sm:self-center transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PDF</span>
                </a>
              </div>
            ))}
          </div>
        )}
      </InstitutionalCard>

      {/* 12-Factor Valuation Dossiers */}
      <InstitutionalCard className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1E2736] bg-[#0A0E14]/60 flex items-center justify-between">
          <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-[#F4EFE6] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#C8A96E]" />
            <span>12-Factor Valuation Dossiers ({valuations.length})</span>
          </h2>
        </div>

        {loading ? (
          <LoadingState label="Loading 12-factor dossiers…" className="border-0 rounded-none" />
        ) : valuations.length === 0 ? (
          <EmptyState
            title="No 12-Factor Valuation Dossiers Yet"
            description="Generate free, evidence-backed 12-Factor property valuation reports across supported asset classes without payment."
            icon={<Building2 className="w-5 h-5" />}
            action={
              <Link
                href="/price"
                className="inline-flex items-center h-9 px-4 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] font-mono text-xs uppercase tracking-wider font-semibold rounded-[3px]"
              >
                Generate Free Valuation Report
              </Link>
            }
            className="border-0 rounded-none"
          />
        ) : (
          <div className="divide-y divide-[#1E2736]">
            {valuations.map((v) => (
              <div
                key={v.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#161E2B]/60 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                    <span className="font-bold text-[#F4EFE6]">{v.referenceNo}</span>
                    <span className="text-[#DDE2DB]">&bull;</span>
                    <span className="text-[#C4BCB0]">{new Date(v.createdAt).toLocaleDateString('en-IN')}</span>
                    <StatusBadge tone={v.status === 'COMPLETED' ? 'success' : 'warning'}>
                      {v.status}
                    </StatusBadge>
                  </div>

                  <h3 className="font-editorial text-base font-bold text-[#F4EFE6]">
                    {v.bhk} BHK {v.projectName ? `${v.projectName}, ` : ''}{v.locality} ({v.carpetAreaSqFt} Sq.Ft)
                  </h3>

                  <p className="text-xs text-[#C4BCB0] font-sans truncate max-w-xl">
                    {v.address}
                  </p>

                  {v.estimatedRange && (
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono">
                      <span className="text-[#C8A96E] font-bold">Valuation: {v.estimatedRange}</span>
                      <span className="text-[#C4BCB0]">(Midpoint: ₹{v.estimatedMidpointLakhs}L)</span>
                      <span className="text-[#C4BCB0]">Confidence: {v.confidenceLevel}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 self-start sm:self-center">
                  {v.pdfDownloadUrl && (
                    <a
                      href={v.pdfDownloadUrl}
                      className="h-9 px-3 border border-[#1E2736] bg-[#111722] hover:bg-[#161E2B] text-[#F4EFE6] text-xs font-mono uppercase tracking-wider font-semibold rounded-[3px] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PDF</span>
                    </a>
                  )}
                  <Link
                    href={v.reportUrl}
                    className="h-9 px-4 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-mono uppercase tracking-wider font-semibold rounded-[3px] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>{v.status === 'COMPLETED' ? 'View Report' : 'Generate Report'}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </InstitutionalCard>

    </div>
  );
}

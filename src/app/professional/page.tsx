'use client';

import Link from 'next/link';
import { ArrowRight, FileDown } from 'lucide-react';
import { PortfolioScreeningWorkspace } from '@/components/institutional/PortfolioScreeningWorkspace';

export default function ProfessionalOverviewPage() {
  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] space-y-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8A96E]">
            Institutional Workspace · Zero Placeholder Client Records
          </span>
          <h1 className="font-editorial text-2xl sm:text-3xl font-normal text-[#F4EFE6] mt-1">
            Professional Advisory &amp; Portfolio Console
          </h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/sample-dossier"
            className="px-4 py-2 border border-[#2B3648] hover:border-[#C8A96E] text-[#F4EFE6] text-xs font-semibold rounded-[3px] inline-flex items-center gap-1.5"
          >
            <FileDown className="w-3.5 h-3.5 text-[#C8A96E]" />
            <span>Sample Dossier</span>
          </Link>
          <Link
            href="/price"
            className="px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-wider rounded-[3px] inline-flex items-center gap-1.5"
          >
            <span>Valuation Engine</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <PortfolioScreeningWorkspace />
    </div>
  );
}

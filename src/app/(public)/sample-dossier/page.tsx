import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, FileDown, Layers, ShieldAlert } from 'lucide-react';
import { INSTITUTIONAL_LEGAL_DISCLAIMER } from '@/lib/institutional/config';
import { EvidenceStatusBadge } from '@/components/institutional/EvidenceStatusBadge';

export const metadata: Metadata = {
  title: 'Sample Institutional Property Intelligence Dossier (DEMONSTRATION)',
  description:
    'Inspect PROVENTA Institutional Property & Portfolio Intelligence Dossier PDFs. Clearly labelled DEMONSTRATION format previews with SHA-256 checksums and provenance structure.',
  alternates: { canonical: 'https://www.proventa.in/sample-dossier' },
};

export default function SampleDossierPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <header className="space-y-4 border-b border-[#1E2736] pb-8">
        <div className="flex flex-wrap items-center gap-3">
          <EvidenceStatusBadge status="DEMONSTRATION" />
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8A96E]">
            Institutional White-Paper Format Preview
          </span>
        </div>
        <h1 className="font-editorial text-4xl sm:text-5xl font-normal text-[#F4EFE6]">
          Institutional Property Intelligence Dossier
        </h1>
        <p className="text-base text-[#C4BCB0] max-w-3xl leading-relaxed">
          Preview the structure, provenance ledger, five-method valuation layout, twelve-factor separation and six-dimensional statutory risk matrix delivered inside PROVENTA PDF 1.4 reports. Both sample files below are unmistakably stamped <strong className="text-[#F4EFE6]">DEMONSTRATION</strong> and contain zero invented market transactions.
        </p>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#0D131D] border border-[#C8A96E]/45 p-7 rounded-[3px] flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <FileDown className="w-5 h-5 text-[#C8A96E]" />
              <EvidenceStatusBadge status="DEMONSTRATION" />
            </div>
            <h2 className="font-editorial text-2xl text-[#F4EFE6]">
              Individual Property Intelligence Dossier
            </h2>
            <p className="text-xs text-[#C4BCB0] leading-relaxed">
              Includes property identity, valuation range slot, five-method framework, 12-factor separated assessment, registered deed &amp; Jantri slots, six-dimensional statutory risk matrix, provenance block, unresolved issues, and legal disclaimers.
            </p>
          </div>
          <a
            href="/api/institutional/sample-dossier?type=property"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.14em] rounded-[3px] text-center inline-flex items-center justify-center gap-2"
          >
            <FileDown className="w-4 h-4" />
            <span>Open Sample Property PDF</span>
          </a>
        </div>

        <div className="bg-[#0D131D] border border-[#1E2736] p-7 rounded-[3px] flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Layers className="w-5 h-5 text-[#C8A96E]" />
              <EvidenceStatusBadge status="DEMONSTRATION" />
            </div>
            <h2 className="font-editorial text-2xl text-[#F4EFE6]">
              Portfolio Executive Summary Dossier
            </h2>
            <p className="text-xs text-[#C4BCB0] leading-relaxed">
              Includes multi-asset executive summary, aggregate valuation range slot, confidence vs statutory risk distribution, shared promoter/project exposure detection, and material unresolved evidence queue.
            </p>
          </div>
          <a
            href="/api/institutional/sample-dossier?type=portfolio"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 border border-[#C8A96E]/55 hover:bg-[#C8A96E]/10 text-[#F4EFE6] text-xs font-bold uppercase tracking-[0.14em] rounded-[3px] text-center inline-flex items-center justify-center gap-2"
          >
            <FileDown className="w-4 h-4 text-[#C8A96E]" />
            <span>Open Sample Portfolio PDF</span>
          </a>
        </div>
      </section>

      <section className="bg-[#111722] border border-[#1E2736] p-7 rounded-[3px] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <h3 className="font-editorial text-2xl text-[#F4EFE6]">
            Build a live portfolio summary from your own asset list
          </h3>
          <p className="text-xs text-[#C4BCB0]">
            Add Gujarat properties, search published projects and export a customised Portfolio Executive Dossier PDF.
          </p>
        </div>
        <Link
          href="/portfolio"
          className="px-6 py-3 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.14em] rounded-[3px] inline-flex items-center gap-2 whitespace-nowrap"
        >
          <span>Open Portfolio Workspace</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </section>

      <div className="bg-[#0D131D]/80 border border-[#1E2736] p-5 flex items-start gap-3 text-[11px] text-[#8A8374] leading-relaxed rounded-[3px]">
        <ShieldAlert className="w-4 h-4 text-[#C8A96E] shrink-0 mt-0.5" />
        <p>{INSTITUTIONAL_LEGAL_DISCLAIMER}</p>
      </div>
    </div>
  );
}

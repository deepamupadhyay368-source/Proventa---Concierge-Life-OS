import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import {
  INSTITUTIONAL_LEGAL_DISCLAIMER,
  INSTITUTIONAL_SEGMENTS,
} from '@/lib/institutional/config';

export const metadata: Metadata = {
  title: 'Institutional Real Estate Solutions | Banks, AIFs, Valuers & Lawyers',
  description:
    'One unified Gujarat real estate value & risk intelligence platform serving Banks, NBFCs, HFCs, Real Estate AIFs, Family Offices, IBBI-Registered Valuers, Property Lawyers and Institutional Investors.',
  alternates: { canonical: 'https://www.proventa.in/solutions' },
};

export default function InstitutionalSolutionsIndexPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-14">
      <header className="max-w-3xl space-y-4 border-b border-[#1E2736] pb-10">
        <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#C8A96E]">
          Unified Institutional Platform
        </span>
        <h1 className="font-editorial text-4xl sm:text-5xl font-normal text-[#F4EFE6]">
          Five institutional pathways. One governed evidence spine.
        </h1>
        <p className="text-base text-[#C4BCB0] leading-relaxed">
          PROVENTA is not five disconnected products. Every institutional desk uses the same five valuation methodologies, twelve-factor assessment, six-dimensional statutory risk matrix and provenance ledger across Ahmedabad, Gandhinagar and GIFT City.
        </p>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {INSTITUTIONAL_SEGMENTS.map((seg) => (
          <div
            key={seg.slug}
            className="bg-[#0D131D] border border-[#1E2736] hover:border-[#C8A96E]/55 p-6 flex flex-col justify-between rounded-[3px] transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-[#C8A96E]">{seg.code}</span>
                <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#8A8374]">
                  {seg.capabilities.length} Capabilities
                </span>
              </div>
              <h2 className="font-editorial text-2xl text-[#F4EFE6]">{seg.title}</h2>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#C8A96E]">
                {seg.positioning}
              </p>
              <p className="text-xs text-[#C4BCB0] leading-relaxed">{seg.heroSummary}</p>
              <ul className="pt-2 space-y-1.5 text-[11px] text-[#C4BCB0]">
                {seg.deliverables.map((d) => (
                  <li key={d} className="flex items-start gap-2">
                    <span className="text-[#C8A96E]">•</span>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-[#1E2736] flex items-center justify-between gap-2">
              <Link
                href={`/solutions/${seg.slug}`}
                className="text-xs font-bold uppercase tracking-[0.12em] text-[#C8A96E] hover:text-[#D9BC84] inline-flex items-center gap-1.5"
              >
                <span>Open Pathway</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href={seg.primaryCtaHref}
                className="text-[11px] text-[#C4BCB0] hover:text-[#F4EFE6]"
              >
                Request Demo
              </Link>
            </div>
          </div>
        ))}
      </section>

      <div className="bg-[#0D131D]/80 border border-[#1E2736] p-5 flex items-start gap-3 text-[11px] text-[#8A8374] leading-relaxed rounded-[3px]">
        <ShieldAlert className="w-4 h-4 text-[#C8A96E] shrink-0 mt-0.5" />
        <p>{INSTITUTIONAL_LEGAL_DISCLAIMER}</p>
      </div>
    </div>
  );
}

import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react';
import {
  INSTITUTIONAL_LEGAL_DISCLAIMER,
  INSTITUTIONAL_SEGMENTS,
} from '@/lib/institutional/config';
import { EvidenceStatusBadge } from '@/components/institutional/EvidenceStatusBadge';

export async function generateStaticParams() {
  return INSTITUTIONAL_SEGMENTS.map((seg) => ({ segment: seg.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ segment: string }>;
}): Promise<Metadata> {
  const { segment } = await params;
  const seg = INSTITUTIONAL_SEGMENTS.find((s) => s.slug === segment);
  if (!seg) return { title: 'Institutional Solutions' };
  return {
    title: `${seg.title} — ${seg.positioning}`,
    description: seg.heroSummary,
    alternates: { canonical: `https://www.proventa.in/solutions/${seg.slug}` },
    openGraph: {
      title: `PROVENTA for ${seg.title} | ${seg.positioning}`,
      description: seg.heroSummary,
      url: `https://www.proventa.in/solutions/${seg.slug}`,
    },
  };
}

export default async function InstitutionalSegmentDetailPage({
  params,
}: {
  params: Promise<{ segment: string }>;
}) {
  const { segment } = await params;
  const seg = INSTITUTIONAL_SEGMENTS.find((s) => s.slug === segment);
  if (!seg) notFound();

  return (
    <div className="bg-[#0A0E14] text-[#F4EFE6]">
      {/* Hero */}
      <section className="relative border-b border-[#1E2736] overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <Link
              href="/solutions"
              className="inline-flex items-center gap-1.5 text-xs text-[#C4BCB0] hover:text-[#C8A96E]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Institutional Solutions</span>
            </Link>
            <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#C8A96E]">
              Pathway {seg.code} · {seg.positioning}
            </div>
            <h1 className="font-editorial text-4xl sm:text-5xl font-normal text-[#F4EFE6]">
              {seg.title}
            </h1>
            <p className="text-base text-[#C4BCB0] leading-relaxed max-w-2xl">
              {seg.heroSummary}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={seg.primaryCtaHref}
                className="px-6 py-3 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.14em] rounded-[3px] inline-flex items-center gap-2"
              >
                <span>{seg.primaryCtaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href={seg.secondaryCtaHref}
                className="px-6 py-3 border border-[#2B3648] hover:border-[#C8A96E] text-[#F4EFE6] text-xs font-semibold uppercase tracking-[0.14em] rounded-[3px]"
              >
                {seg.secondaryCtaLabel}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 relative aspect-[4/3] border border-[#1E2736] rounded-[3px] overflow-hidden">
            <Image
              src={seg.image}
              alt={seg.imageAlt}
              fill
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A0E14]/80 via-transparent to-transparent" />
          </div>
        </div>
      </section>

      {/* Capabilities & Evidence Status */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8 border-b border-[#1E2736]">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-editorial text-3xl text-[#F4EFE6]">
            Capabilities &amp; current evidence readiness
          </h2>
          <p className="text-xs text-[#C4BCB0]">
            Every capability displays its truthful current evidence classification. Missing official bulk feeds are never simulated.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {seg.capabilities.map((cap) => (
            <div
              key={cap.title}
              className="bg-[#0D131D] border border-[#1E2736] p-5 rounded-[3px] space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F4EFE6]">{cap.title}</h3>
                <EvidenceStatusBadge status={cap.status} />
              </div>
              <p className="text-xs text-[#C4BCB0] leading-relaxed">{cap.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Workflows & Deliverables */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-5">
          <h2 className="font-editorial text-2xl text-[#F4EFE6]">Connected Platform Modules</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {seg.workflows.map((wf) => (
              <Link
                key={wf.href}
                href={wf.href}
                className="bg-[#0D131D] border border-[#1E2736] hover:border-[#C8A96E]/55 p-4 rounded-[3px] space-y-2 transition-colors"
              >
                <p className="text-xs font-bold text-[#C8A96E]">{wf.label}</p>
                <p className="text-[11px] text-[#C4BCB0] leading-relaxed">{wf.description}</p>
              </Link>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0D131D] border border-[#1E2736] p-6 rounded-[3px] space-y-4">
          <h2 className="font-editorial text-2xl text-[#F4EFE6]">Key Deliverables</h2>
          <ul className="space-y-2.5 text-xs text-[#F4EFE6]">
            {seg.deliverables.map((d) => (
              <li key={d} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#C8A96E] shrink-0 mt-0.5" />
                <span>{d}</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-[#8A8374] border-t border-[#1E2736] pt-4 leading-relaxed">
            {seg.qualificationNote}
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="bg-[#0D131D]/80 border border-[#1E2736] p-5 flex items-start gap-3 text-[11px] text-[#8A8374] leading-relaxed rounded-[3px]">
          <ShieldAlert className="w-4 h-4 text-[#C8A96E] shrink-0 mt-0.5" />
          <p>{INSTITUTIONAL_LEGAL_DISCLAIMER}</p>
        </div>
      </div>
    </div>
  );
}

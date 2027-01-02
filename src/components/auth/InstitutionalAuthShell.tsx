import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

interface InstitutionalAuthShellProps {
  mode: 'member' | 'admin';
  eyebrow: string;
  headline: string;
  subline: string;
  cardTitle: string;
  cardSubtitle: string;
  banner?: React.ReactNode;
  children: React.ReactNode;
  footerAction?: React.ReactNode;
}

const MEMBER_PILLARS = [
  {
    code: '01',
    title: 'Multi-Method Valuation',
    detail: 'Five analytical approaches calibrated to official statutory floors and observed deeds.',
  },
  {
    code: '02',
    title: 'Risk & Statutory Screening',
    detail: 'Title chain indicators, building permissions, and GujRERA disclosure review.',
  },
  {
    code: '03',
    title: 'Private Property Workspace',
    detail: 'Tenant-isolated watchlists, saved dossiers, and downloadable editorial PDF reports.',
  },
];

const ADMIN_PILLARS = [
  {
    code: '01',
    title: 'RBAC & Audit Attribution',
    detail: 'Every approval, flag, and ingestion decision is cryptographically attributed.',
  },
  {
    code: '02',
    title: 'Evidence-Gated Operations',
    detail: 'Zero silent auto-ingestion; human verification before benchmark publication.',
  },
  {
    code: '03',
    title: 'Honest Blocker Disclosure',
    detail: 'Strict adherence to statutory boundaries and fail-closed security controls.',
  },
];

export function InstitutionalAuthShell({
  mode,
  eyebrow,
  headline,
  subline,
  cardTitle,
  cardSubtitle,
  banner,
  children,
  footerAction,
}: InstitutionalAuthShellProps) {
  const pillars = mode === 'admin' ? ADMIN_PILLARS : MEMBER_PILLARS;

  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] grid grid-cols-1 lg:grid-cols-12 font-sans selection:bg-[#C8A96E] selection:text-[#0A0E14]">
      {/* Left Architectural Brand Column */}
      <aside className="hidden lg:flex lg:col-span-5 bg-[#0D131D] text-[#F4EFE6] border-r border-[#1E2736] p-7 xl:p-10 flex-col justify-between relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.04] pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, #C8A96E 1px, transparent 1px), linear-gradient(to bottom, #C8A96E 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-5 xl:space-y-7">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="w-9 h-9 bg-[#111722] border border-[#C8A96E]/60 rounded-[3px] flex flex-col items-center justify-center shrink-0">
              <span className="font-editorial text-lg font-semibold text-[#F4EFE6] leading-none">
                P
              </span>
              <span className="w-3.5 h-[1.5px] bg-[#C8A96E] mt-0.5" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-editorial text-lg font-normal tracking-[0.22em] text-[#F4EFE6] group-hover:text-[#C8A96E] transition-colors">
                PROVENTA
              </span>
              <span className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#C8A96E]/85 mt-1">
                Real Estate Intelligence
              </span>
            </div>
          </Link>

          <div className="space-y-3 pt-4 border-t border-[#1E2736]">
            <span className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8A96E]">
              <span className="w-4 h-px bg-[#C8A96E]" />
              <span>{eyebrow}</span>
            </span>
            <h2 className="font-editorial text-3xl xl:text-4xl font-normal leading-[1.15] text-[#F4EFE6]">
              {headline}
            </h2>
            <p className="text-xs xl:text-sm text-[#C4BCB0] leading-relaxed max-w-md">
              {subline}
            </p>
          </div>

          {mode === 'member' ? (
            <div className="border border-[#C8A96E]/35 bg-[#111722] rounded-[4px] overflow-hidden">
              <div className="relative aspect-[16/7] xl:aspect-[16/8] w-full bg-[#0A0E14]">
                <Image
                  src="/images/hero-arch-cityscape.jpg"
                  alt="Dramatic dark architectural archway framing city skyline at dusk"
                  fill
                  sizes="40vw"
                  className="object-cover object-center opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A0E14] via-[#0A0E14]/35 to-[#0A0E14]/25" />
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between text-[10px] font-mono text-[#C4BCB0] border-t border-[#C8A96E]/25">
                <span>AHMEDABAD &middot; GANDHINAGAR</span>
                <span className="text-[#C8A96E]">GIFT CITY</span>
              </div>
            </div>
          ) : (
            <div className="border border-[#C8A96E]/35 bg-[#111722] rounded-[4px] p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#C8A96E]">
                <ShieldCheck className="w-4 h-4" />
                <span>Restricted Operations Gateway</span>
              </div>
              <p className="text-xs text-[#C4BCB0] leading-relaxed">
                Authorized Super Admin, Intelligence Admin, and Governance Reviewers only. All sessions enforce encrypted server-side RBAC.
              </p>
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            {pillars.map((p) => (
              <div
                key={p.code}
                className="flex items-start gap-3 pb-2.5 border-b border-[#1E2736] last:border-b-0 last:pb-0"
              >
                <span className="font-mono text-[11px] font-bold text-[#C8A96E] pt-0.5 shrink-0">
                  {p.code}
                </span>
                <div>
                  <div className="text-xs font-semibold text-[#F4EFE6]">{p.title}</div>
                  <div className="text-[11px] text-[#C4BCB0] leading-relaxed mt-0.5">
                    {p.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 pt-6 border-t border-[#1E2736] flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#8A8374]">
          <span>Evidence-Governed Platform</span>
          <span>12-Digit Pass Key Ready</span>
        </div>
      </aside>

      {/* Right Credential Workspace Column */}
      <main className="lg:col-span-7 flex flex-col justify-center items-center px-4 py-6 pb-8 sm:px-8 lg:px-10 xl:py-8 bg-[#0A0E14]">
        <div className="w-full max-w-md space-y-4 sm:space-y-5">
          {/* Mobile & Compact Brand Header */}
          <div className="lg:hidden text-center space-y-2 pb-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="w-8 h-8 bg-[#111722] border border-[#C8A96E]/60 rounded-[3px] flex flex-col items-center justify-center">
                <span className="font-editorial text-base font-semibold text-[#F4EFE6] leading-none">P</span>
                <span className="w-3 h-[1.5px] bg-[#C8A96E] mt-0.5" />
              </div>
              <div className="text-left leading-none">
                <span className="font-editorial text-lg tracking-[0.22em] text-[#F4EFE6] block">
                  PROVENTA
                </span>
                <span className="text-[9px] uppercase tracking-[0.16em] text-[#C8A96E]/85 block mt-0.5">
                  Real Estate Intelligence
                </span>
              </div>
            </Link>
          </div>

          {banner}

          <div className="bg-[#111722] border border-[#1E2736] border-t-2 border-t-[#C8A96E] rounded-[4px] p-5 sm:p-6 xl:p-7 shadow-[0_12px_40px_rgba(0,0,0,0.45)] space-y-5">
            <div className="border-b border-[#1E2736] pb-4 space-y-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C8A96E] font-semibold">
                {eyebrow}
              </p>
              <h1 className="font-editorial text-2xl sm:text-[28px] font-normal text-[#F4EFE6]">
                {cardTitle}
              </h1>
              <p className="text-xs text-[#C4BCB0] leading-relaxed">{cardSubtitle}</p>
            </div>

            {children}
          </div>

          {footerAction}

          <div className="text-center text-[11px] text-[#8A8374] flex flex-wrap items-center justify-center gap-2 font-mono pb-2">
            <Link href="/privacy" className="hover:text-[#C8A96E] hover:underline">
              Privacy Policy
            </Link>
            <span>&middot;</span>
            <Link href="/terms" className="hover:text-[#C8A96E] hover:underline">
              Terms of Service
            </Link>
            <span>&middot;</span>
            <Link href="/" className="hover:text-[#C8A96E] hover:underline">
              Home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

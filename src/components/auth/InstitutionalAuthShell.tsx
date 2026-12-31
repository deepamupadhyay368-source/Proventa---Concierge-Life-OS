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
    title: 'Free Multi-Method Valuation',
    detail: '11 asset classes, 5 engines & Jantri calibration without paywall barriers.',
  },
  {
    code: '02',
    title: '5-Engine Risk Due Diligence',
    detail: 'Title chain, civil litigation, GujRERA escrow & financial anomaly screening.',
  },
  {
    code: '03',
    title: 'Permanent Property OS Vault',
    detail: 'Tenant-isolated ownership registry, watchlists & immutable PDF dossiers.',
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
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] grid grid-cols-1 lg:grid-cols-12 font-sans selection:bg-[#173C32] selection:text-white">
      {/* Left Architectural Brand Column */}
      <aside className="hidden lg:flex lg:col-span-5 bg-[#173C32] text-[#FFFFFF] border-r border-[#102B24] p-7 xl:p-10 flex-col justify-between relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, #DDE2DB 1px, transparent 1px), linear-gradient(to bottom, #DDE2DB 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-5 xl:space-y-7">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="w-9 h-9 bg-[#102B24] border border-[#B59A70]/60 rounded-[3px] flex flex-col items-center justify-center shrink-0">
              <span className="text-xs font-bold tracking-tight text-[#FFFFFF] leading-none">
                PV
              </span>
              <span className="w-4 h-[2px] bg-[#B59A70] mt-0.5" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-base font-bold tracking-[0.22em] text-[#FFFFFF]">
                PROVENTA
              </span>
              <span className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#B59A70] mt-1">
                Real Estate Intelligence
              </span>
            </div>
          </Link>

          <div className="space-y-3 pt-4 border-t border-white/15">
            <span className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em] text-[#B59A70]">
              <span className="w-4 h-px bg-[#B59A70]" />
              <span>{eyebrow}</span>
            </span>
            <h2 className="font-editorial text-3xl xl:text-4xl font-normal leading-[1.15] text-[#FFFFFF]">
              {headline}
            </h2>
            <p className="text-xs xl:text-sm text-[#DDE2DB] leading-relaxed max-w-md">
              {subline}
            </p>
          </div>

          {mode === 'member' ? (
            <div className="border border-[#B59A70]/40 bg-[#102B24] rounded-[4px] overflow-hidden">
              <div className="relative aspect-[16/7] xl:aspect-[16/8] w-full">
                <Image
                  src="/images/living/chapter-a-skyline.jpg"
                  alt="Ahmedabad & GIFT City architectural corridor"
                  fill
                  sizes="40vw"
                  className="object-cover object-center opacity-85"
                />
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between text-[10px] font-mono text-[#DDE2DB] border-t border-[#B59A70]/30">
                <span>KNOW YOUR PROPERTY. KNOW ITS VALUE.</span>
                <span className="text-[#B59A70]">GUJARAT · PAN-INDIA</span>
              </div>
            </div>
          ) : (
            <div className="border border-[#B59A70]/40 bg-[#102B24] rounded-[4px] p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#B59A70]">
                <ShieldCheck className="w-4 h-4" />
                <span>Restricted Operations Gateway</span>
              </div>
              <p className="text-xs text-[#DDE2DB] leading-relaxed">
                Authorized Super Admin, Intelligence Admin, and Governance Reviewers only. All sessions enforce encrypted server-side RBAC.
              </p>
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            {pillars.map((p) => (
              <div
                key={p.code}
                className="flex items-start gap-3 pb-2.5 border-b border-white/10 last:border-b-0 last:pb-0"
              >
                <span className="font-mono text-[11px] font-bold text-[#B59A70] pt-0.5 shrink-0">
                  {p.code}
                </span>
                <div>
                  <div className="text-xs font-semibold text-[#FFFFFF]">{p.title}</div>
                  <div className="text-[11px] text-[#DDE2DB]/85 leading-relaxed mt-0.5">
                    {p.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 pt-6 border-t border-white/15 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#DDE2DB]/80">
          <span>Evidence-Governed Platform</span>
          <span>12-Digit Pass Key Ready</span>
        </div>
      </aside>

      {/* Right Credential Workspace Column */}
      <main className="lg:col-span-7 flex flex-col justify-center items-center px-4 py-6 pb-8 sm:px-8 lg:px-10 xl:py-8">
        <div className="w-full max-w-md space-y-4 sm:space-y-5">
          {/* Mobile & Compact Brand Header */}
          <div className="lg:hidden text-center space-y-2 pb-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="w-8 h-8 bg-[#173C32] rounded-[3px] flex flex-col items-center justify-center">
                <span className="text-[11px] font-bold text-[#FFFFFF] leading-none">PV</span>
                <span className="w-3.5 h-[2px] bg-[#B59A70] mt-0.5" />
              </div>
              <div className="text-left leading-none">
                <span className="text-lg font-bold tracking-[0.2em] text-[#173C32] block">
                  PROVENTA
                </span>
                <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-[#68736D] block mt-0.5">
                  Real Estate Intelligence
                </span>
              </div>
            </Link>
            <p className="text-xs text-[#68736D]">Know your property. Know its value.</p>
          </div>

          {banner}

          <div className="bg-[#FFFFFF] border border-[#DDE2DB] border-t-2 border-t-[#173C32] rounded-[4px] p-5 sm:p-6 xl:p-7 shadow-[0_2px_6px_rgba(38,50,56,0.05)] space-y-5">
            <div className="border-b border-[#DDE2DB] pb-4 space-y-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#B59A70] font-semibold">
                {eyebrow}
              </p>
              <h1 className="font-editorial text-2xl sm:text-[26px] font-normal text-[#263238]">
                {cardTitle}
              </h1>
              <p className="text-xs text-[#68736D] leading-relaxed">{cardSubtitle}</p>
            </div>

            {children}
          </div>

          {footerAction}

          <div className="text-center text-[11px] text-[#68736D] flex flex-wrap items-center justify-center gap-2 font-mono pb-2">
            <Link href="/privacy" className="hover:text-[#173C32] hover:underline">
              Privacy Policy
            </Link>
            <span>&middot;</span>
            <Link href="/terms" className="hover:text-[#173C32] hover:underline">
              Terms of Service
            </Link>
            <span>&middot;</span>
            <Link href="/" className="hover:text-[#173C32] hover:underline">
              Home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

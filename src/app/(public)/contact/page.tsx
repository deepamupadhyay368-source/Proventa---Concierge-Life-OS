import type { Metadata } from 'next';
import Link from 'next/link';
import { FileDown, Mail, MapPin, ShieldAlert } from 'lucide-react';
import { InstitutionalDemoForm } from '@/components/institutional/InstitutionalDemoForm';
import { INSTITUTIONAL_LEGAL_DISCLAIMER } from '@/lib/institutional/config';

export const metadata: Metadata = {
  title: 'Request Institutional Demo & Pilot Briefing',
  description:
    'Schedule a PROVENTA institutional demo, five-property pilot or enterprise API briefing for banks, NBFCs, AIFs, IBBI-registered valuers, property lawyers and investors in Gujarat.',
  alternates: { canonical: 'https://www.proventa.in/contact' },
};

export default function ContactPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="max-w-3xl space-y-3">
        <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#C8A96E]">
          Institutional Advisory &amp; Pilot Desk
        </span>
        <h1 className="font-editorial text-4xl sm:text-5xl font-normal text-[#F4EFE6]">
          Speak with PROVENTA
        </h1>
        <p className="text-sm sm:text-base text-[#C4BCB0] leading-relaxed">
          Request a structured institutional walkthrough, five-property pilot onboarding, or enterprise data-licensing quotation covering Ahmedabad, Gandhinagar and GIFT City.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#0D131D] p-6 rounded-[3px] border border-[#1E2736] space-y-2.5">
            <Mail className="w-5 h-5 text-[#C8A96E]" />
            <h2 className="font-semibold text-sm text-[#F4EFE6]">Institutional &amp; Enterprise Desk</h2>
            <p className="text-xs text-[#8A8374]">For demo requests, pilots, credit packs and MSA enquiries</p>
            <p className="text-sm font-mono text-[#F4EFE6]">institutional@proventa.in</p>
          </div>

          <div className="bg-[#0D131D] p-6 rounded-[3px] border border-[#1E2736] space-y-2.5">
            <MapPin className="w-5 h-5 text-[#C8A96E]" />
            <h2 className="font-semibold text-sm text-[#F4EFE6]">Gujarat Focus Market</h2>
            <p className="text-xs text-[#C4BCB0] leading-relaxed">
              Ahmedabad &bull; Gandhinagar &bull; GIFT City &bull; Sanand &bull; Changodar
            </p>
          </div>

          <div className="bg-[#0D131D] p-6 rounded-[3px] border border-[#C8A96E]/35 space-y-3">
            <FileDown className="w-5 h-5 text-[#C8A96E]" />
            <h2 className="font-semibold text-sm text-[#F4EFE6]">Preview Before Booking</h2>
            <p className="text-xs text-[#C4BCB0] leading-relaxed">
              Inspect our format-only Sample Property &amp; Portfolio Dossier PDFs marked <span className="font-mono text-[#C8A96E]">DEMONSTRATION</span>.
            </p>
            <Link
              href="/sample-dossier"
              className="inline-block text-xs font-bold uppercase tracking-[0.12em] text-[#C8A96E] hover:underline"
            >
              Explore Sample Dossier →
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#0D131D] p-6 sm:p-8 rounded-[3px] border border-[#1E2736]">
          <InstitutionalDemoForm />
        </div>
      </div>

      <div className="bg-[#0D131D]/80 border border-[#1E2736] p-5 flex items-start gap-3 text-[11px] text-[#8A8374] leading-relaxed rounded-[3px]">
        <ShieldAlert className="w-4 h-4 text-[#C8A96E] shrink-0 mt-0.5" />
        <p>{INSTITUTIONAL_LEGAL_DISCLAIMER}</p>
      </div>
    </div>
  );
}

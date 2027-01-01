import Link from 'next/link';
import Image from 'next/image';
import { Shield, Target, Award, Building, Mail, MapPin, ArrowRight } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="bg-[#0A0E14] text-[#F4EFE6]">
      {/* Architectural Editorial Header */}
      <section className="relative border-b border-[#1E2736] overflow-hidden">
        <Image
          src="/images/living/chapter-b-facade.jpg"
          alt="Contemporary architectural facade"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A0E14] via-[#0A0E14]/92 to-[#0A0E14]/70" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="max-w-3xl space-y-5">
            <span className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.22em] text-[#C8A96E]">
              <span className="w-5 h-px bg-[#C8A96E]" />
              About PROVENTA
            </span>
            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[56px] font-normal tracking-tight text-[#F4EFE6] leading-[1.08]">
              Independent clarity in a market built on guesswork.
            </h1>
            <p className="text-base md:text-lg text-[#C4BCB0] leading-relaxed max-w-2xl">
              PROVENTA develops evidence-governed valuation engines, locality benchmarks, and statutory compliance workflows for buyers, homeowners, and investors across Gujarat.
            </p>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
        {/* Core Mission */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div className="space-y-5">
            <span className="text-[11px] font-mono font-semibold text-[#C8A96E] uppercase tracking-[0.18em]">
              Why We Exist
            </span>
            <h2 className="font-editorial text-3xl md:text-4xl font-normal text-[#F4EFE6] leading-tight">
              Research aligned with the buyer — never the brokerage commission.
            </h2>
            <p className="text-sm text-[#C4BCB0] leading-relaxed">
              Conventional property portals operate as advertising directories. Sponsored placement and unverified asking prices distort fair value and mask project risk.
            </p>
            <p className="text-sm text-[#C4BCB0] leading-relaxed">
              PROVENTA accepts <strong className="text-[#F4EFE6]">zero brokerage fees, zero lead-generation commissions, and zero sponsored rankings</strong>. When data is incomplete, our models abstain honestly instead of inventing numbers.
            </p>
            <div className="pt-2">
              <Link
                href="/methodology"
                className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#C8A96E] hover:text-[#D9BC84]"
              >
                <span>Read Our Valuation Methodology</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="bg-[#111722] border border-[#1E2736] border-t-2 border-t-[#C8A96E] p-8 space-y-6 rounded-[4px]">
            <h3 className="font-editorial text-2xl font-normal text-[#F4EFE6] border-b border-[#1E2736] pb-3">
              Three Founding Commitments
            </h3>
            <ul className="space-y-5">
              <li className="flex items-start gap-3.5 text-xs text-[#C4BCB0]">
                <Shield className="h-4 w-4 text-[#C8A96E] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#F4EFE6] block mb-0.5">Zero Transaction Conflict</strong>
                  We never act as a broker or participate in deal commissions.
                </div>
              </li>
              <li className="flex items-start gap-3.5 text-xs text-[#C4BCB0]">
                <Target className="h-4 w-4 text-[#C8A96E] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#F4EFE6] block mb-0.5">RERA Carpet Standard</strong>
                  Comparisons normalize strictly to usable carpet area — never inflated super built-up claims.
                </div>
              </li>
              <li className="flex items-start gap-3.5 text-xs text-[#C4BCB0]">
                <Award className="h-4 w-4 text-[#C8A96E] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#F4EFE6] block mb-0.5">Evidence-Gated Estimates</strong>
                  Verified deeds, official Jantri floors, and GujRERA records are separated strictly from asking listings.
                </div>
              </li>
            </ul>
          </div>
        </section>

        {/* Geographic Focus — Honest, verifiable figures */}
        <section className="bg-[#0D131D] border border-[#1E2736] p-8 lg:p-10 space-y-8 rounded-[4px]">
          <div className="max-w-2xl space-y-2">
            <span className="text-[11px] font-mono font-semibold text-[#C8A96E] uppercase tracking-[0.18em]">
              Geographic Focus
            </span>
            <h2 className="font-editorial text-3xl font-normal text-[#F4EFE6]">
              Ahmedabad &amp; Gandhinagar First
            </h2>
            <p className="text-sm text-[#C4BCB0] leading-relaxed">
              We focus on depth before breadth — indexing official town-planning zones, Sub-Registrar circles, and Jantri floors across Ahmedabad and Gandhinagar before expanding statewide.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t border-[#1E2736]">
            <div className="p-5 bg-[#111722] border border-[#1E2736] space-y-1.5">
              <span className="font-editorial text-3xl text-[#C8A96E] tabular-nums">11</span>
              <p className="text-xs font-semibold text-[#F4EFE6]">Indexed Twin-City Localities</p>
              <p className="text-[11px] text-[#8A8374]">7 Ahmedabad and 4 Gandhinagar micro-markets including GIFT City, Bodakdev, Thaltej, Shela &amp; Gota.</p>
            </div>
            <div className="p-5 bg-[#111722] border border-[#1E2736] space-y-1.5">
              <span className="font-editorial text-3xl text-[#F4EFE6]">Lawful</span>
              <p className="text-xs font-semibold text-[#F4EFE6]">Human-Reviewed Data Ingestion</p>
              <p className="text-[11px] text-[#8A8374]">Official deed records, Jantri notifications, and GujRERA exports are verified before entering live benchmarks.</p>
            </div>
            <div className="p-5 bg-[#111722] border border-[#1E2736] space-y-1.5">
              <span className="font-editorial text-3xl text-[#C8A96E]">Gujarat</span>
              <p className="text-xs font-semibold text-[#F4EFE6]">Statewide Expansion Architecture</p>
              <p className="text-[11px] text-[#8A8374]">Planned expansion to Surat, Vadodara, and Rajkot once Ahmedabad &amp; Gandhinagar density targets are met.</p>
            </div>
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="border-t border-[#1E2736] pt-12 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-editorial text-3xl font-normal text-[#F4EFE6]">
              Research Desk
            </h2>
            <p className="text-xs text-[#C4BCB0]">
              Methodology questions, institutional licensing inquiries, or verified source-record corrections.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-2 rounded-[4px] hover:border-[#C8A96E]/45 transition-colors">
              <Mail className="h-4 w-4 text-[#C8A96E]" />
              <h3 className="text-xs font-semibold text-[#F4EFE6]">Research &amp; Editorial</h3>
              <p className="text-xs text-[#C8A96E] font-mono">research@proventa.in</p>
              <p className="text-[11px] text-[#8A8374]">Verified RERA filings and methodology inquiries.</p>
            </div>

            <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-2 rounded-[4px] hover:border-[#C8A96E]/45 transition-colors">
              <Building className="h-4 w-4 text-[#C8A96E]" />
              <h3 className="text-xs font-semibold text-[#F4EFE6]">Institutional &amp; Enterprise</h3>
              <p className="text-xs text-[#C8A96E] font-mono">institutional@proventa.in</p>
              <p className="text-[11px] text-[#8A8374]">Custom research dossiers for funds, banks &amp; family offices.</p>
            </div>

            <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-2 rounded-[4px] hover:border-[#C8A96E]/45 transition-colors">
              <MapPin className="h-4 w-4 text-[#C8A96E]" />
              <h3 className="text-xs font-semibold text-[#F4EFE6]">Ahmedabad Office</h3>
              <p className="text-xs text-[#F4EFE6]">SG Highway Corridor</p>
              <p className="text-[11px] text-[#8A8374]">Ahmedabad, Gujarat 380054, India.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

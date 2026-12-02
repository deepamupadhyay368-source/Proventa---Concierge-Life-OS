import { CheckCircle2, ShieldCheck, Clock, Users, ArrowRight, Sparkles, PhoneCall } from 'lucide-react';
import Link from 'next/link';

export function AIHumanSection() {
  return (
    <section className="py-24 bg-[#F7F7F2]/60 relative overflow-hidden border-t border-[#DDE2DB] live-bg-canvas">
      {/* Ambient Moving Glow */}
      <div className="absolute top-1/2 left-0 w-[400px] h-[400px] bg-gradient-to-r from-[#E5E9ED]/40 to-transparent blur-[120px] pointer-events-none -z-10 live-orb-1" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-gradient-to-l from-[#EEF0EA]/50 to-transparent blur-[140px] pointer-events-none -z-10 live-orb-2" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[3px] bg-white/90  border border-[#DDE2DB] text-[11px] font-semibold tracking-wider text-[#263238] uppercase mb-4 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[#173C32]"></span>
              <span>The Proventa Architecture</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#263238] mb-6 leading-tight">
              Intelligent Synthesis. <br />
              <span className="live-flowing-text font-normal">Dedicated Human Execution.</span>
            </h2>
            <p className="text-base sm:text-lg text-[#68736D] leading-relaxed mb-8">
              Standalone AI cannot call a Maître d’ or negotiate bespoke venue requests. Traditional manual agencies are slow and non-transparent. Proventa pairs instant algorithmic reasoning with verified resident concierges.
            </p>

            <div className="space-y-4 mb-8">
              <div className="flex items-start gap-3.5">
                <div className="w-5 h-5 rounded-full bg-white border border-[#DDE2DB] flex items-center justify-center text-[#263238] mt-0.5 shrink-0 shadow-2xs">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#263238]">Natural Language Understanding</h3>
                  <p className="text-xs text-[#68736D] mt-0.5">Articulate what you need in plain language. AI extracts dates, party size, budget, and constraints instantly.</p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-5 h-5 rounded-full bg-white border border-[#DDE2DB] flex items-center justify-center text-[#263238] mt-0.5 shrink-0 shadow-2xs">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#263238]">Direct Ground Verification</h3>
                  <p className="text-xs text-[#68736D] mt-0.5">Our concierges coordinate directly with venue managers to guarantee verified reservations and authentic references.</p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-5 h-5 rounded-full bg-white border border-[#DDE2DB] flex items-center justify-center text-[#263238] mt-0.5 shrink-0 shadow-2xs">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#263238]">Member Sovereignty &amp; Approval</h3>
                  <p className="text-xs text-[#68736D] mt-0.5">Review curated options with exact transparent pricing. Nothing is finalized without your explicit selection.</p>
                </div>
              </div>
            </div>

            <Link
              href="/how-it-works"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#173C32] text-white font-medium text-xs uppercase tracking-wider hover:bg-[#102B24] hover:shadow-md transition-all shadow-xs active:scale-[0.98]"
            >
              <span>Explore The Operating Model</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#68736D]" />
            </Link>
          </div>

          <div className="space-y-4">
            <div className="p-6 rounded-2xl bg-white/90  border border-[#DDE2DB] shadow-xs hover:shadow-md hover:border-[#68736D] hover:-translate-y-1 transition-all duration-300">
              <div className="flex items-center gap-3.5 mb-3">
                <div className="w-10 h-10 rounded-xl bg-[#F7F7F2] border border-[#DDE2DB] text-[#263238] flex items-center justify-center">
                  <Sparkles className="h-5 w-5 text-[#263238]" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#263238]">Cognitive Intelligence Layer</h3>
                  <p className="text-xs text-[#68736D]">Discovery, Curation &amp; Constraints</p>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-[#68736D] leading-relaxed">
                Evaluates complex requirements, cross-checks dates and legitimate sources, aligns preferences, and structures up to 25 verified options within seconds.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-gradient-to-br from-[#111820] to-[#263238] text-white border border-[#303942]/50 shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
              <div className="flex items-center gap-3.5 mb-3">
                <div className="w-10 h-10 rounded-xl bg-[#111820] border border-[#303942] text-white flex items-center justify-center">
                  <PhoneCall className="h-5 w-5 text-[#68736D]" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">Dedicated Concierge &amp; Execution Desk</h3>
                  <p className="text-xs text-[#68736D]">Operational Liaison &amp; Real Execution</p>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-[#E5E9ED] leading-relaxed">
                Once you approve an option, Proventa executes the request autonomously where available, or a professional concierge handles telephone placement and returns authentic provider confirmations.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

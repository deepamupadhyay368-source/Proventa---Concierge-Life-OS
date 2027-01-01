import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail, ShieldCheck, MapPin, Clock, FileText, CheckCircle2 } from 'lucide-react';
import { LegalHeader, LegalNav } from '@/components/legal/legal-nav';
import { POLICY_VERSIONS, POLICY_EFFECTIVE_DATES } from '@/lib/legal/versions';

export const metadata: Metadata = {
  title: 'Grievance & Redressal Desk | Proventa Legal & Trust Center',
  description:
    'Designated grievance redressal mechanisms, privacy escalations, and official contact channels for Proventa.',
};

export default function GrievanceDeskPage() {
  return (
    <div className="min-h-screen bg-[#0D131D] text-[#F4EFE6] pt-24 pb-20 font-sans">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
          {/* Sidebar Navigation */}
          <aside className="hidden lg:block lg:col-span-1 space-y-4">
            <div className="sticky top-28 p-4 bg-[#111722] rounded-2xl border border-[#1E2736] shadow-xs space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#C8A96E]">
                Legal &amp; Trust Index
              </p>
              <LegalNav />
            </div>
          </aside>

          {/* Main Content Area */}
          <main className="lg:col-span-3 bg-[#111722] p-8 sm:p-12 rounded-3xl border border-[#1E2736] shadow-sm space-y-10">
            <LegalHeader
              title="Grievance &amp; Redressal Desk"
              subtitle="Designated point of contact for privacy concerns, data protection inquiries, and formal grievance escalation."
              version={POLICY_VERSIONS.privacy}
              effectiveDate={POLICY_EFFECTIVE_DATES.privacy}
            />

            <div className="space-y-10 text-sm text-[#C4BCB0] leading-relaxed">
              {/* Section 1: Designated Contact Details */}
              <section className="space-y-4">
                <h2 className="text-lg font-serif font-semibold text-[#F4EFE6] tracking-tight">
                  1. Designated Privacy &amp; Grievance Officer
                </h2>
                <p>
                  In accordance with applicable Information Technology and Data Protection provisions under Indian law, the designated contact details for our Grievance Desk are provided below:
                </p>

                <div className="p-6 rounded-2xl bg-[#0D131D] border border-[#1E2736] space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 bg-[#111722] rounded-xl border border-[#1E2736] text-[#C8A96E] shrink-0">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <strong className="text-[#F4EFE6] block font-semibold">Official Privacy Desk Email</strong>
                        <a href="mailto:privacy@proventa.in" className="text-[#C8A96E] underline font-medium">
                          privacy@proventa.in
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="p-2.5 bg-[#111722] rounded-xl border border-[#1E2736] text-[#C8A96E] shrink-0">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div>
                        <strong className="text-[#F4EFE6] block font-semibold">Operational Location</strong>
                        <span className="text-[#C4BCB0]">Ahmedabad, Gujarat, India</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="p-2.5 bg-[#111722] rounded-xl border border-[#1E2736] text-[#C8A96E] shrink-0">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div>
                        <strong className="text-[#F4EFE6] block font-semibold">Acknowledgment SLA</strong>
                        <span className="text-[#C4BCB0]">Within 24 to 48 business hours</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="p-2.5 bg-[#111722] rounded-xl border border-[#1E2736] text-[#C8A96E] shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <strong className="text-[#F4EFE6] block font-semibold">Venture Status</strong>
                        <span className="text-[#C4BCB0]">Founder-Led Private Operation</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#0D131D] border border-[#1E2736] text-xs text-[#C4BCB0]">
                  <em>Note:</em> Proventa is currently operating as a founder-led venture in Ahmedabad, Gujarat, India. Formal corporate incorporation details will be updated when applicable.
                </div>
              </section>

              {/* Section 2: Escalation Process */}
              <section className="space-y-4">
                <h2 className="text-lg font-serif font-semibold text-[#F4EFE6] tracking-tight">
                  2. Grievance Redressal Process
                </h2>
                <div className="space-y-3 text-xs">
                  <div className="p-4 rounded-xl bg-[#111722] border border-[#1E2736] space-y-1">
                    <strong className="text-[#F4EFE6] block font-semibold">Step 1: Submission</strong>
                    <p className="text-[#C4BCB0]">
                      Submit your concern or dispute details either through our interactive <Link href="/legal/privacy-requests" className="text-[#C8A96E] underline font-medium">Privacy Requests Portal</Link> or by sending an email with subject line <em>&quot;Formal Grievance: [Summary]&quot;</em> to <a href="mailto:privacy@proventa.in" className="text-[#C8A96E] underline">privacy@proventa.in</a>.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#111722] border border-[#1E2736] space-y-1">
                    <strong className="text-[#F4EFE6] block font-semibold">Step 2: Acknowledgment &amp; Ticket Tracking</strong>
                    <p className="text-[#C4BCB0]">
                      You will receive a formal acknowledgment and tracking reference within 48 hours containing the designated resolution timeline.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#111722] border border-[#1E2736] space-y-1">
                    <strong className="text-[#F4EFE6] block font-semibold">Step 3: Investigation &amp; Resolution</strong>
                    <p className="text-[#C4BCB0]">
                      Our core leadership will investigate operational logs, audit trails, and provider correspondences to provide a written resolution within 15 to 30 calendar days.
                    </p>
                  </div>
                </div>
              </section>

              {/* Section 3: Concierge Support vs Privacy Redressal */}
              <section className="space-y-3 pt-4 border-t border-[#1E2736]">
                <h2 className="text-lg font-serif font-semibold text-[#F4EFE6] tracking-tight">
                  3. Operational vs. Legal/Privacy Inquiries
                </h2>
                <p className="text-xs text-[#C4BCB0]">
                  For urgent day-to-day concierge assistance, flight adjustments, or restaurant reservation modifications, please contact your concierge team directly through the in-app chat or email <a href="mailto:concierge@proventa.in" className="text-[#C8A96E] underline font-medium">concierge@proventa.in</a>.
                </p>
              </section>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

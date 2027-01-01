import Link from 'next/link';

export default function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="border-b border-[#1E2736] pb-6">
        <span className="text-[11px] font-mono font-bold text-[#C8A96E] uppercase tracking-wider">
          Legal Agreement
        </span>
        <h1 className="font-editorial text-3xl md:text-4xl font-normal text-[#F4EFE6] mt-2">
          Terms of Service & Usage Agreement
        </h1>
        <p className="text-xs text-[#C4BCB0] font-mono mt-2">
          Effective Date: 01 October 2026 | Governing Law: State of Gujarat, India
        </p>
      </div>

      <div className="space-y-8 text-xs md:text-sm text-[#F4EFE6] leading-relaxed">
        <section className="space-y-3">
          <h2 className="font-editorial text-xl font-normal text-[#F4EFE6]">1. Acceptance of Terms</h2>
          <p className="text-[#C4BCB0]">
            By accessing or subscribing to PROVENTA Real Estate Intelligence (`proventa.in`), you agree to be bound by these Terms of Service. If you do not agree with any provision herein, you must immediately cease use of the platform.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-editorial text-xl font-normal text-[#F4EFE6]">2. Nature of Intelligence & Explicit Valuation Disclaimer</h2>
          <div className="p-5 bg-[#111722] border border-[#C8A96E] space-y-3">
            <p className="font-bold text-[#F4EFE6] uppercase text-xs tracking-wider">
              IMPORTANT STATUTORY NOTICE:
            </p>
            <p className="text-[#C4BCB0]">
              PROVENTA provides analytical, informational, and mathematical market research estimates. We do NOT provide:
            </p>
            <ul className="list-disc pl-5 text-[#C4BCB0] space-y-1">
              <li>Statutory valuation certificates registered under the Companies Act or IBBI.</li>
              <li>Bank solvency certificates or mortgage loan guarantees.</li>
              <li>Government revenue certificates or legal title opinions.</li>
              <li>Guaranteed property purchase, sale, or rental yields.</li>
            </ul>
            <p className="text-[#C4BCB0]">
              All valuations represent automated mathematical models. Users must conduct independent physical inspections, advocate title searches, and engineer structural reviews prior to executing any legal transaction or financial commitment.
            </p>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-editorial text-xl font-normal text-[#F4EFE6]">3. Membership Subscriptions & Billing</h2>
          <p className="text-[#C4BCB0]">
            Paid subscriptions (Personal, Investor, Professional) are billed in advance on a recurring monthly or annual basis via authorized Indian payment gateways (such as Razorpay). Subscriptions renew automatically unless cancelled before the renewal date. Cancellations take effect at the conclusion of the active billing period; partial refunds are not provided for unused monthly periods.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-editorial text-xl font-normal text-[#F4EFE6]">4. Acceptable Use & Intellectual Property</h2>
          <p className="text-[#C4BCB0]">
            All methodology algorithms, benchmark databases, quarterly research reports, UI designs, and analytical charts are the proprietary intellectual property of PROVENTA. Automated scraping, data extraction bots, bulk re-publishing, or commercial redistribution of PROVENTA benchmarks without written institutional agreement is strictly prohibited.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-editorial text-xl font-normal text-[#F4EFE6]">5. Jurisdiction</h2>
          <p className="text-[#C4BCB0]">
            Any dispute arising out of or related to these terms shall be governed by the laws of India and subject to the exclusive jurisdiction of the competent courts in Ahmedabad, Gujarat, India.
          </p>
        </section>
      </div>
    </div>
  );
}

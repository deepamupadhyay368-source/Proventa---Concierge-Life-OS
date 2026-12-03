'use client';

import Link from 'next/link';
import {
  ShieldCheck,
  FileSpreadsheet,
  Scale,
  Truck,
  CheckCircle2,
  Building2,
  Check,
  ArrowRight,
} from 'lucide-react';

const BUYER_PROFILES = [
  {
    title: 'CIVIL CONTRACTORS',
    focus: 'Commercial & Infrastructure Execution',
    metrics: 'TMT Steel, Bulk Cement & Aggregates',
    description:
      'Direct mill test certificates, guaranteed vehicle dispatch windows, and consistent batch pricing for large-scale structural works.',
    highlights: [
      'Multi-tonnage direct mill pricing (Tata Tiscon, Jindal Panther, AM/NS)',
      'Bulk 53-grade OPC and PPC cement dispatch in dedicated trailers',
      'Mill test certificates uploaded to your digital vault per batch',
      'Weighbridge slip verification and driver dispatch tracking',
    ],
  },
  {
    title: 'COMMERCIAL BUILDERS & DEVELOPERS',
    focus: 'Multi-Story Residential & Corporate Projects',
    metrics: 'Full BOQ Sourcing & Technical Delivery',
    description:
      'Manage multi-phase procurement across architectural, electrical, plumbing, and finishing trades with transparent side-by-side supplier bidding.',
    highlights: [
      'Single BOQ uploads parsed across multiple trades in one RFQ',
      'Transparent landed cost breakdown: basic rate + GST + delivery freight',
      'Independent supplier selection without algorithmic lock-in',
      'Formal digital Purchase Orders generated with binding payment terms',
    ],
  },
  {
    title: 'INDIVIDUAL HOME BUILDERS',
    focus: 'Bungalow & Villa Construction',
    metrics: 'Standard Retail Packages with Wholesale Pricing',
    description:
      'Avoid retail distributor markups. Source directly from primary stockyards with verified GSTIN invoices and tracked site delivery.',
    highlights: [
      'Wholesale rates for standard residential batches (15-50 MT steel, 500-1500 bags cement)',
      'Vehicle accessibility coordination for narrow residential access roads',
      'On-site delivery sign-off and physical material count verification',
      'Direct supplier support and technical product documentation',
    ],
  },
];

export default function ForBuyersPage() {
  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] font-sans">
      {/* Header Banner */}
      <section className="border-b border-[#DDE2DB] bg-[#FFFFFF] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#EEF0EA] border border-[#DDE2DB] text-xs font-mono text-[#173C32] uppercase tracking-wider font-semibold rounded-[3px]">
            <span>FOR BUYERS &amp; BUILDERS</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#263238] max-w-4xl leading-tight">
            Commercial Procurement. Direct Wholesale Bidding.
          </h1>
          <p className="text-sm sm:text-base text-[#68736D] max-w-3xl leading-relaxed">
            Eliminate intermediary broker fees and opaque dealer markups. Receive itemized quotations from verified material stockists across Gujarat in 2 to 4 hours.
          </p>
        </div>
      </section>

      {/* Buyer Profiles Grid */}
      <section className="py-16 bg-[#F7F7F2]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {BUYER_PROFILES.map((profile) => (
              <div
                key={profile.title}
                className="bg-[#FFFFFF] border border-[#DDE2DB] p-8 flex flex-col justify-between space-y-6 rounded-[4px] hover:border-[#173C32] transition-colors shadow-[0_1px_2px_rgba(38,50,56,0.04)]"
              >
                <div className="space-y-4">
                  <div className="border-b border-[#DDE2DB] pb-3">
                    <span className="font-mono text-xs uppercase tracking-wider text-[#B59A70] font-semibold">
                      {profile.focus}
                    </span>
                    <h2 className="font-bold text-lg text-[#263238] mt-1">
                      {profile.title}
                    </h2>
                  </div>

                  <div className="text-xs font-mono text-[#173C32] font-semibold">
                    Primary Materials: {profile.metrics}
                  </div>

                  <p className="text-xs text-[#68736D] leading-relaxed">
                    {profile.description}
                  </p>

                  <div className="pt-2 border-t border-[#EEF0EA]">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-[#263238] font-semibold mb-3">
                      Procurement Capabilities
                    </div>
                    <ul className="space-y-2.5 text-xs text-[#263238]">
                      {profile.highlights.map((h, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-[#28734D] shrink-0 mt-0.5" />
                          <span className="leading-relaxed text-[#68736D]">{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#EEF0EA]">
                  <Link
                    href="/rfq/new"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] font-semibold text-xs uppercase tracking-wider transition-colors rounded-[3px]"
                  >
                    <span>Post Requirement</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#B59A70]" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Commercial Safeguards Section */}
      <section className="py-16 bg-[#FFFFFF] border-t border-[#DDE2DB]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <div className="font-mono text-xs uppercase tracking-widest text-[#B59A70] font-semibold">
              COMMERCIAL SAFEGUARDS
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#263238]">
              How PROVENTA Protects Buyers
            </h2>
            <p className="text-sm text-[#68736D]">
              Built with enterprise-grade governance to guarantee material authenticity, accurate weight slips, and auditable invoicing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 bg-[#F7F7F2] border border-[#DDE2DB] space-y-3 rounded-[4px]">
              <ShieldCheck className="w-6 h-6 text-[#173C32]" />
              <h3 className="font-bold text-sm uppercase text-[#263238]">100% GST Verified</h3>
              <p className="text-xs text-[#68736D] leading-relaxed">
                Every supplier is verified against government GSTIN portals with matching corporate banking details.
              </p>
            </div>

            <div className="p-6 bg-[#F7F7F2] border border-[#DDE2DB] space-y-3 rounded-[4px]">
              <Scale className="w-6 h-6 text-[#173C32]" />
              <h3 className="font-bold text-sm uppercase text-[#263238]">Transparent Landed Cost</h3>
              <p className="text-xs text-[#68736D] leading-relaxed">
                Quotations strictly separate basic rate, GST percentage, and transport freight. Zero hidden markups.
              </p>
            </div>

            <div className="p-6 bg-[#F7F7F2] border border-[#DDE2DB] space-y-3 rounded-[4px]">
              <Truck className="w-6 h-6 text-[#173C32]" />
              <h3 className="font-bold text-sm uppercase text-[#263238]">Vehicle &amp; Driver Tracking</h3>
              <p className="text-xs text-[#68736D] leading-relaxed">
                Assigned registration numbers, vehicle capacity, driver contact, and E-Way bills recorded per dispatch.
              </p>
            </div>

            <div className="p-6 bg-[#F7F7F2] border border-[#DDE2DB] space-y-3 rounded-[4px]">
              <CheckCircle2 className="w-6 h-6 text-[#28734D]" />
              <h3 className="font-bold text-sm uppercase text-[#263238]">Physical Sign-Off</h3>
              <p className="text-xs text-[#68736D] leading-relaxed">
                Transactions close only after site engineers verify physical delivery count and report any shortages.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

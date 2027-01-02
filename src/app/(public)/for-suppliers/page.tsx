'use client';

import Link from 'next/link';
import {
  Store,
  ShieldCheck,
  CheckCircle2,
  FileSpreadsheet,
  Building2,
  Check,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';

const SUPPLIER_CRITERIA = [
  {
    title: 'ACTIVE REGISTRATION & GSTIN',
    requirement: 'Mandatory Active GSTIN Registration',
    description: 'Suppliers must provide valid GSTIN numbers in Gujarat matching the company business name and registered address.',
  },
  {
    title: 'PHYSICAL STOCKYARDS & DEPOTS',
    requirement: 'Audited Warehousing Facility',
    description: 'Physical yards across Changodar, Odhav, Sanand, Sola, Naroda or GIDC areas with verified handling equipment.',
  },
  {
    title: 'AUTHORIZED DISTRIBUTOR STATUS',
    requirement: 'Primary Producer Dealerships',
    description: 'Authorized distributorship certificates for primary producers (Tata Tiscon, Jindal Panther, UltraTech, Ambuja, Astral, Polycab).',
  },
  {
    title: 'OFFICIAL E-WAY BILLING',
    requirement: 'Full Invoicing Compliance',
    description: 'Capability to generate statutory government E-Way bills and valid tax invoices against every dispatched consignment.',
  },
];

export default function ForSuppliersPage() {
  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] font-sans">
      {/* Header Banner */}
      <section className="border-b border-[#1E2736] bg-[#111722] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#161E2B] border border-[#1E2736] text-xs font-mono text-[#C8A96E] uppercase tracking-wider font-semibold rounded-[3px]">
            <span>FOR SUPPLIERS &amp; STOCKISTS</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#F4EFE6] max-w-4xl leading-tight">
            Expand Your Wholesale Construction Sourcing
          </h1>
          <p className="text-sm sm:text-base text-[#C4BCB0] max-w-3xl leading-relaxed">
            Connect directly with verified civil contractors, builders, and developers actively procuring construction materials across Gujarat. Receive structured RFQs and submit competitive bids.
          </p>
        </div>
      </section>

      {/* Supplier Value Proposition */}
      <section className="py-16 bg-[#0A0E14]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl space-y-2">
            <div className="font-mono text-xs uppercase tracking-widest text-[#C8A96E] font-semibold">
              PLATFORM ADVANTAGES
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F4EFE6]">
              Why Stockists Bid on PROVENTA
            </h2>
            <p className="text-sm text-[#C4BCB0]">
              Built to simplify wholesale commercial sales and expand regional reach without cold calling or delayed payment terms.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-8 bg-[#111722] border border-[#1E2736] space-y-4 rounded-[4px] hover:border-[#C8A96E]/55 transition-colors">
              <FileSpreadsheet className="w-7 h-7 text-[#C8A96E]" />
              <h3 className="text-base font-bold uppercase text-[#F4EFE6]">
                Structured Technical RFQs
              </h3>
              <p className="text-xs text-[#C4BCB0] leading-relaxed">
                Receive organized bills of quantities with exact technical grades, standard units, site delivery locations, and vehicle accessibility requirements.
              </p>
            </div>

            <div className="p-8 bg-[#111722] border border-[#1E2736] space-y-4 rounded-[4px] hover:border-[#C8A96E]/55 transition-colors">
              <TrendingUp className="w-7 h-7 text-[#C8A96E]" />
              <h3 className="text-base font-bold uppercase text-[#F4EFE6]">
                Direct Commercial Bidding
              </h3>
              <p className="text-xs text-[#C4BCB0] leading-relaxed">
                Submit itemized unit rates, GST percentages, and freight charges directly to buyers with zero broker intermediation or commission clipping.
              </p>
            </div>

            <div className="p-8 bg-[#111722] border border-[#1E2736] space-y-4 rounded-[4px] hover:border-[#C8A96E]/55 transition-colors">
              <CheckCircle2 className="w-7 h-7 text-[#28734D]" />
              <h3 className="text-base font-bold uppercase text-[#F4EFE6]">
                Binding Purchase Orders
              </h3>
              <p className="text-xs text-[#C4BCB0] leading-relaxed">
                When a buyer selects your quotation, an official Purchase Order is issued with agreed payment terms, promised delivery dates, and designated contact details.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Supplier Vetting Standards */}
      <section className="py-16 bg-[#111722] border-t border-[#1E2736]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <div className="font-mono text-xs uppercase tracking-widest text-[#C8A96E] font-semibold">
              QUALIFICATION PROTOCOLS
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F4EFE6]">
              Supplier Onboarding Criteria
            </h2>
            <p className="text-sm text-[#C4BCB0]">
              To maintain high credibility for buyers, all suppliers must meet rigorous operational standards.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {SUPPLIER_CRITERIA.map((crit, idx) => (
              <div key={idx} className="p-6 bg-[#0A0E14] border border-[#1E2736] space-y-2 rounded-[4px]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs uppercase tracking-wider text-[#C8A96E] font-semibold">
                    {crit.title}
                  </span>
                  <ShieldCheck className="w-4 h-4 text-[#28734D]" />
                </div>
                <div className="font-semibold text-sm text-[#F4EFE6]">{crit.requirement}</div>
                <p className="text-xs text-[#C4BCB0] leading-relaxed">{crit.description}</p>
              </div>
            ))}
          </div>

          <div className="p-8 bg-[#161E2B] border border-[#1E2736] flex flex-col sm:flex-row items-center justify-between gap-6 rounded-[4px]">
            <div className="space-y-1">
              <h3 className="text-lg font-bold uppercase text-[#F4EFE6]">
                Ready to Join the Supplier Network?
              </h3>
              <p className="text-xs text-[#C4BCB0]">
                Register your business, submit GSTIN credentials, and begin receiving active buyer requirements.
              </p>
            </div>
            <Link
              href="/supplier/register"
              className="px-8 py-3.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold uppercase tracking-wider transition-colors shrink-0 rounded-[3px]"
            >
              Start Supplier Onboarding
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

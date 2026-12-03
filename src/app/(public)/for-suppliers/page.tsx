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
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] font-sans">
      {/* Header Banner */}
      <section className="border-b border-[#DDE2DB] bg-[#FFFFFF] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#EEF0EA] border border-[#DDE2DB] text-xs font-mono text-[#173C32] uppercase tracking-wider font-semibold rounded-[3px]">
            <span>FOR SUPPLIERS &amp; STOCKISTS</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#263238] max-w-4xl leading-tight">
            Expand Your Wholesale Construction Sourcing
          </h1>
          <p className="text-sm sm:text-base text-[#68736D] max-w-3xl leading-relaxed">
            Connect directly with verified civil contractors, builders, and developers actively procuring construction materials across Gujarat. Receive structured RFQs and submit competitive bids.
          </p>
        </div>
      </section>

      {/* Supplier Value Proposition */}
      <section className="py-16 bg-[#F7F7F2]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl space-y-2">
            <div className="font-mono text-xs uppercase tracking-widest text-[#B59A70] font-semibold">
              PLATFORM ADVANTAGES
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#263238]">
              Why Stockists Bid on PROVENTA
            </h2>
            <p className="text-sm text-[#68736D]">
              Built to simplify wholesale commercial sales and expand regional reach without cold calling or delayed payment terms.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-8 bg-[#FFFFFF] border border-[#DDE2DB] space-y-4 rounded-[4px] hover:border-[#173C32] transition-colors">
              <FileSpreadsheet className="w-7 h-7 text-[#173C32]" />
              <h3 className="text-base font-bold uppercase text-[#263238]">
                Structured Technical RFQs
              </h3>
              <p className="text-xs text-[#68736D] leading-relaxed">
                Receive organized bills of quantities with exact technical grades, standard units, site delivery locations, and vehicle accessibility requirements.
              </p>
            </div>

            <div className="p-8 bg-[#FFFFFF] border border-[#DDE2DB] space-y-4 rounded-[4px] hover:border-[#173C32] transition-colors">
              <TrendingUp className="w-7 h-7 text-[#B59A70]" />
              <h3 className="text-base font-bold uppercase text-[#263238]">
                Direct Commercial Bidding
              </h3>
              <p className="text-xs text-[#68736D] leading-relaxed">
                Submit itemized unit rates, GST percentages, and freight charges directly to buyers with zero broker intermediation or commission clipping.
              </p>
            </div>

            <div className="p-8 bg-[#FFFFFF] border border-[#DDE2DB] space-y-4 rounded-[4px] hover:border-[#173C32] transition-colors">
              <CheckCircle2 className="w-7 h-7 text-[#28734D]" />
              <h3 className="text-base font-bold uppercase text-[#263238]">
                Binding Purchase Orders
              </h3>
              <p className="text-xs text-[#68736D] leading-relaxed">
                When a buyer selects your quotation, an official Purchase Order is issued with agreed payment terms, promised delivery dates, and designated contact details.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Supplier Vetting Standards */}
      <section className="py-16 bg-[#FFFFFF] border-t border-[#DDE2DB]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <div className="font-mono text-xs uppercase tracking-widest text-[#B59A70] font-semibold">
              QUALIFICATION PROTOCOLS
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#263238]">
              Supplier Onboarding Criteria
            </h2>
            <p className="text-sm text-[#68736D]">
              To maintain high credibility for buyers, all suppliers must meet rigorous operational standards.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {SUPPLIER_CRITERIA.map((crit, idx) => (
              <div key={idx} className="p-6 bg-[#F7F7F2] border border-[#DDE2DB] space-y-2 rounded-[4px]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs uppercase tracking-wider text-[#173C32] font-semibold">
                    {crit.title}
                  </span>
                  <ShieldCheck className="w-4 h-4 text-[#28734D]" />
                </div>
                <div className="font-semibold text-sm text-[#263238]">{crit.requirement}</div>
                <p className="text-xs text-[#68736D] leading-relaxed">{crit.description}</p>
              </div>
            ))}
          </div>

          <div className="p-8 bg-[#EEF0EA] border border-[#DDE2DB] flex flex-col sm:flex-row items-center justify-between gap-6 rounded-[4px]">
            <div className="space-y-1">
              <h3 className="text-lg font-bold uppercase text-[#263238]">
                Ready to Join the Supplier Network?
              </h3>
              <p className="text-xs text-[#68736D]">
                Register your business, submit GSTIN credentials, and begin receiving active buyer requirements.
              </p>
            </div>
            <Link
              href="/supplier/register"
              className="px-8 py-3.5 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] text-xs font-semibold uppercase tracking-wider transition-colors shrink-0 rounded-[3px]"
            >
              Start Supplier Onboarding
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

import Link from 'next/link';

export function RealEstateFooter() {
  return (
    <footer className="border-t border-[#1E2736] bg-[#111722] text-[#F4EFE6] font-sans mt-20">
      {/* Upper Footer: Editorial Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
          
          {/* Brand & Proposition (4 cols) */}
          <div className="md:col-span-4 space-y-4">
            <Link href="/" className="inline-block">
              <span className="font-sans text-xl font-bold tracking-[0.16em] uppercase text-[#C8A96E] block leading-none">
                PROVENTA
              </span>
              <span className="text-[9px] font-mono uppercase tracking-[0.24em] text-[#C8A96E] font-semibold block mt-1">
                Real Estate Intelligence
              </span>
            </Link>
            <p className="text-xs text-[#C4BCB0] leading-relaxed max-w-sm">
              Know your property. Know its value. An independent property intelligence and research institution helping owners, buyers, and institutions make evidence-backed decisions.
            </p>
            <div className="pt-2 font-mono text-[11px] text-[#C4BCB0] space-y-1">
              <div>Primary Coverage: Ahmedabad Urban Development Authority (AUDA)</div>
              <div>State Registry: Gujarat Real Estate Regulatory Authority (GujRERA)</div>
            </div>
          </div>

          {/* Links: Intelligence Products (3 cols) */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#C8A96E] border-b border-[#1E2736] pb-2">
              Intelligence Divisions
            </h4>
            <ul className="space-y-2 text-xs text-[#C4BCB0]">
              <li>
                <Link href="/price" className="hover:text-[#C8A96E] transition-colors">
                  PROVENTA PRICE (Valuations)
                </Link>
              </li>
              <li>
                <Link href="/location-intelligence" className="hover:text-[#C8A96E] transition-colors">
                  Location & Market Research
                </Link>
              </li>
              <li>
                <Link href="/project-intelligence" className="hover:text-[#C8A96E] transition-colors">
                  RERA Project Profiles
                </Link>
              </li>
              <li>
                <Link href="/investment-intelligence" className="hover:text-[#C8A96E] transition-colors">
                  Investment & Yield Analytics
                </Link>
              </li>
              <li>
                <Link href="/reports" className="hover:text-[#C8A96E] transition-colors">
                  Quarterly Research Publications
                </Link>
              </li>
              <li>
                <Link href="/dashboard/property-vault" className="hover:text-[#C8A96E] transition-colors">
                  Personal Property Vault
                </Link>
              </li>
            </ul>
          </div>

          {/* Links: Governance & Methodology (3 cols) */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#C8A96E] border-b border-[#1E2736] pb-2">
              Governance & Framework
            </h4>
            <ul className="space-y-2 text-xs text-[#C4BCB0]">
              <li>
                <Link href="/about" className="hover:text-[#C8A96E] transition-colors">
                  About PROVENTA & Independence
                </Link>
              </li>
              <li>
                <Link href="/methodology" className="hover:text-[#C8A96E] transition-colors">
                  Valuation Methodology (6 Pillars)
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-[#C8A96E] transition-colors">
                  Membership Subscriptions
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#C8A96E] transition-colors">
                  Privacy Policy & DPDPA 2023
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#C8A96E] transition-colors">
                  Terms of Service & Usage
                </Link>
              </li>
            </ul>
          </div>

          {/* Institutional Advisory (2 cols) */}
          <div className="md:col-span-2 space-y-3">
            <h4 className="text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#C8A96E] border-b border-[#1E2736] pb-2">
              Portals
            </h4>
            <ul className="space-y-2 text-xs text-[#C4BCB0]">
              <li>
                <Link href="/login" className="hover:text-[#C8A96E] transition-colors">
                  Member Portal
                </Link>
              </li>
              <li>
                <Link href="/professional" className="hover:text-[#C8A96E] transition-colors">
                  Advisory Firm Console
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-[#C8A96E] transition-colors">
                  Administration Console
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Data Classification Legend */}
        <div className="mt-12 pt-8 border-t border-[#1E2736] grid grid-cols-2 sm:grid-cols-4 gap-4 text-[10px] font-mono text-[#C4BCB0]">
          <div>
            <span className="text-emerald-300 font-bold block uppercase tracking-wider">VERIFIED</span>
            Direct sub-registrar deeds & GujRERA filings.
          </div>
          <div>
            <span className="text-[#C8A96E] font-bold block uppercase tracking-wider">SOURCE-REPORTED</span>
            Developer sanction maps & municipal layouts.
          </div>
          <div>
            <span className="text-[#C8A96E] font-bold block uppercase tracking-wider">MODEL-ESTIMATED</span>
            Hedonic quality regression estimates.
          </div>
          <div>
            <span className="text-[#F4EFE6] font-bold block uppercase tracking-wider">USER-SUBMITTED</span>
            Private, encrypted vault records.
          </div>
        </div>

        {/* Bottom Legal Disclaimer */}
        <div className="mt-8 pt-6 border-t border-[#1E2736] flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-[11px] text-[#C4BCB0]">
          <p className="max-w-3xl leading-relaxed">
            &copy; {new Date().getFullYear()} PROVENTA Real Estate Intelligence. All rights reserved. PROVENTA produces independent mathematical market research. Figures do not constitute statutory valuation certificates or legal guarantees.
          </p>
          <div className="font-mono text-[10px] uppercase tracking-wider whitespace-nowrap text-[#C4BCB0]">
            Ahmedabad &bull; Gandhinagar
          </div>
        </div>
      </div>
    </footer>
  );
}

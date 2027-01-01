import Link from 'next/link';

export function RealEstateTerminalFooter() {
  return (
    <footer className="bg-[#0D131D] text-[#C4BCB0] border-t border-[#1E2736]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3.5 leading-none">
              <div className="w-9 h-9 bg-[#111722] border border-[#C8A96E]/60 rounded-[3px] flex flex-col items-center justify-center shrink-0">
                <span className="font-editorial text-lg font-semibold text-[#F4EFE6] leading-none">P</span>
                <span className="w-3.5 h-[1.5px] bg-[#C8A96E] mt-0.5" />
              </div>
              <div>
                <div className="font-editorial text-xl font-normal tracking-[0.22em] text-[#F4EFE6]">PROVENTA</div>
                <div className="text-[9px] font-medium uppercase tracking-[0.18em] text-[#C8A96E]/85 mt-1">
                  Real Estate Intelligence
                </div>
              </div>
            </div>
            <p className="text-xs text-[#C4BCB0] leading-relaxed max-w-sm">
              Independent, evidence-governed valuation and market intelligence for property owners, buyers, and analysts across Ahmedabad, Gandhinagar, and Gujarat.
            </p>
            <p className="font-editorial italic text-base text-[#C8A96E]">
              Know the Value Behind Every Address.
            </p>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8A96E] border-b border-[#1E2736] pb-2">
              Intelligence
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/property-intelligence" className="hover:text-[#F4EFE6] transition-colors">Property Registry</Link></li>
              <li><Link href="/market-intelligence" className="hover:text-[#F4EFE6] transition-colors">Market Intelligence</Link></li>
              <li><Link href="/location-intelligence" className="hover:text-[#F4EFE6] transition-colors">Location Intelligence</Link></li>
              <li><Link href="/project-intelligence" className="hover:text-[#F4EFE6] transition-colors">Project Intelligence</Link></li>
              <li><Link href="/investment-intelligence" className="hover:text-[#F4EFE6] transition-colors">Investment Intelligence</Link></li>
              <li><Link href="/price" className="hover:text-[#F4EFE6] transition-colors">Property Valuation</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8A96E] border-b border-[#1E2736] pb-2">
              Workspace &amp; Reports
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/dashboard" className="hover:text-[#F4EFE6] transition-colors">Member Dashboard</Link></li>
              <li><Link href="/property-os" className="hover:text-[#F4EFE6] transition-colors">Property OS</Link></li>
              <li><Link href="/dashboard/risk-intelligence" className="hover:text-[#F4EFE6] transition-colors">Risk Intelligence</Link></li>
              <li><Link href="/dashboard/watchlist" className="hover:text-[#F4EFE6] transition-colors">Watchlists &amp; Alerts</Link></li>
              <li><Link href="/reports" className="hover:text-[#F4EFE6] transition-colors">Intelligence Reports</Link></li>
              <li><Link href="/pricing" className="hover:text-[#F4EFE6] transition-colors">Pricing</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8A96E] border-b border-[#1E2736] pb-2">
              Governance &amp; Legal
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/about" className="hover:text-[#F4EFE6] transition-colors">About PROVENTA</Link></li>
              <li><Link href="/methodology" className="hover:text-[#F4EFE6] transition-colors">Methodology</Link></li>
              <li><Link href="/contact" className="hover:text-[#F4EFE6] transition-colors">Contact</Link></li>
              <li><Link href="/legal/privacy" className="hover:text-[#F4EFE6] transition-colors">Privacy Policy</Link></li>
              <li><Link href="/legal/terms" className="hover:text-[#F4EFE6] transition-colors">Terms of Service</Link></li>
            </ul>
          </div>
        </div>
      </div>

      <div className="bg-[#0A0E14] border-t border-[#1E2736] py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-3 text-[11px] text-[#8A8374]">
          <span>&copy; {new Date().getFullYear()} PROVENTA Real Estate Intelligence. All rights reserved.</span>
          <span>Ahmedabad &bull; Gandhinagar &bull; GIFT City</span>
        </div>
      </div>
    </footer>
  );
}

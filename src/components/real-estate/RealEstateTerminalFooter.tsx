import Link from 'next/link';

export function RealEstateTerminalFooter() {
  return (
    <footer className="bg-[#16261F] text-[#CFC8BA] border-t-2 border-[#9C7A4C]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3.5 leading-none">
              <div className="w-9 h-9 bg-[#FCFBF7] border border-[#9C7A4C] flex flex-col items-center justify-center shrink-0">
                <span className="font-editorial text-sm font-semibold tracking-tight text-[#16261F] leading-none">P</span>
                <span className="w-4 h-[1.5px] bg-[#9C7A4C] mt-0.5" />
              </div>
              <div>
                <div className="font-editorial text-lg tracking-[0.22em] text-[#FCFBF7]">PROVENTA</div>
                <div className="text-[9px] font-medium uppercase tracking-[0.2em] text-[#C2A373] mt-1">
                  Real Estate Intelligence
                </div>
              </div>
            </div>
            <p className="text-xs text-[#CFC8BA] leading-relaxed max-w-sm">
              Independent, evidence-governed real estate valuation and advisory for property owners, investors, and developers across Ahmedabad, Gandhinagar, and Gujarat.
            </p>
            <p className="font-editorial italic text-sm text-[#C2A373]">
              Know your property. Know its value.
            </p>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C2A373] border-b border-white/15 pb-2">
              Intelligence
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/property-intelligence" className="hover:text-[#FCFBF7] transition-colors">Property Intelligence</Link></li>
              <li><Link href="/market-intelligence" className="hover:text-[#FCFBF7] transition-colors">Market Intelligence</Link></li>
              <li><Link href="/location-intelligence" className="hover:text-[#FCFBF7] transition-colors">Location Intelligence</Link></li>
              <li><Link href="/project-intelligence" className="hover:text-[#FCFBF7] transition-colors">Project Intelligence</Link></li>
              <li><Link href="/investment-intelligence" className="hover:text-[#FCFBF7] transition-colors">Investment Intelligence</Link></li>
              <li><Link href="/price" className="hover:text-[#FCFBF7] transition-colors">12-Factor Valuation</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C2A373] border-b border-white/15 pb-2">
              Workspace &amp; Reports
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/dashboard" className="hover:text-[#FCFBF7] transition-colors">Member Dashboard</Link></li>
              <li><Link href="/dashboard/risk-intelligence" className="hover:text-[#FCFBF7] transition-colors">Risk Intelligence</Link></li>
              <li><Link href="/dashboard/watchlist" className="hover:text-[#FCFBF7] transition-colors">Watchlists &amp; Alerts</Link></li>
              <li><Link href="/reports" className="hover:text-[#FCFBF7] transition-colors">Intelligence Reports</Link></li>
              <li><Link href="/pricing" className="hover:text-[#FCFBF7] transition-colors">Access &amp; Plans</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C2A373] border-b border-white/15 pb-2">
              Company &amp; Legal
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/about" className="hover:text-[#FCFBF7] transition-colors">About PROVENTA</Link></li>
              <li><Link href="/methodology" className="hover:text-[#FCFBF7] transition-colors">12-Factor Standard</Link></li>
              <li><Link href="/contact" className="hover:text-[#FCFBF7] transition-colors">Contact</Link></li>
              <li><Link href="/legal/privacy" className="hover:text-[#FCFBF7] transition-colors">Privacy Policy</Link></li>
              <li><Link href="/legal/terms" className="hover:text-[#FCFBF7] transition-colors">Terms of Service</Link></li>
            </ul>
          </div>
        </div>
      </div>

      <div className="bg-[#111E18] border-t border-white/10 py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-3 text-[11px] text-[#9E978B]">
          <span>&copy; {new Date().getFullYear()} PROVENTA Real Estate Intelligence. All rights reserved.</span>
          <span>Ahmedabad &bull; Gandhinagar &bull; GIFT City</span>
        </div>
      </div>
    </footer>
  );
}

import Link from 'next/link';

export function RealEstateTerminalFooter() {
  return (
    <footer className="bg-[#FFFFFF] text-[#68736D] border-t border-[#DDE2DB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-4">
            <div className="leading-none">
              <div className="text-base font-bold tracking-[0.18em] text-[#173C32]">PROVENTA</div>
              <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#B59A70] mt-1">
                Real Estate Intelligence
              </div>
            </div>
            <p className="text-xs text-[#68736D] leading-relaxed max-w-sm">
              Independent, evidence-governed real estate intelligence for property owners, institutional buyers, investors, developers, and advisors across Ahmedabad, Gandhinagar, and Gujarat.
            </p>
            <p className="text-[11px] font-medium text-[#173C32]">
              Know your property. Know its value.
            </p>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#263238]">
              Intelligence
            </h3>
            <ul className="space-y-2 text-xs">
              <li><Link href="/property-intelligence" className="hover:text-[#173C32] transition-colors">Property Intelligence</Link></li>
              <li><Link href="/market-intelligence" className="hover:text-[#173C32] transition-colors">Market Intelligence</Link></li>
              <li><Link href="/location-intelligence" className="hover:text-[#173C32] transition-colors">Location Intelligence</Link></li>
              <li><Link href="/project-intelligence" className="hover:text-[#173C32] transition-colors">Project Intelligence</Link></li>
              <li><Link href="/investment-intelligence" className="hover:text-[#173C32] transition-colors">Investment Intelligence</Link></li>
              <li><Link href="/price" className="hover:text-[#173C32] transition-colors">Valuation Engine</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#263238]">
              Workspace &amp; Reports
            </h3>
            <ul className="space-y-2 text-xs">
              <li><Link href="/dashboard" className="hover:text-[#173C32] transition-colors">Member Dashboard</Link></li>
              <li><Link href="/dashboard/risk-intelligence" className="hover:text-[#173C32] transition-colors">Risk Intelligence</Link></li>
              <li><Link href="/dashboard/watchlist" className="hover:text-[#173C32] transition-colors">Watchlists &amp; Alerts</Link></li>
              <li><Link href="/reports" className="hover:text-[#173C32] transition-colors">Intelligence Reports</Link></li>
              <li><Link href="/pricing" className="hover:text-[#173C32] transition-colors">Access &amp; Plans</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#263238]">
              Company &amp; Legal
            </h3>
            <ul className="space-y-2 text-xs">
              <li><Link href="/about" className="hover:text-[#173C32] transition-colors">About PROVENTA</Link></li>
              <li><Link href="/methodology" className="hover:text-[#173C32] transition-colors">Methodology</Link></li>
              <li><Link href="/contact" className="hover:text-[#173C32] transition-colors">Contact</Link></li>
              <li><Link href="/legal/privacy" className="hover:text-[#173C32] transition-colors">Privacy Policy</Link></li>
              <li><Link href="/legal/terms" className="hover:text-[#173C32] transition-colors">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#DDE2DB] flex flex-col sm:flex-row justify-between items-center gap-4 text-[11px] text-[#68736D]">
          <span>&copy; {new Date().getFullYear()} PROVENTA Real Estate Intelligence. All rights reserved.</span>
          <span>Ahmedabad &bull; Gandhinagar &bull; GIFT City &bull; Gujarat, India</span>
        </div>
      </div>
    </footer>
  );
}

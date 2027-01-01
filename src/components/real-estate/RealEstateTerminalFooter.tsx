import Link from 'next/link';

export function RealEstateTerminalFooter() {
  return (
    <footer className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-t border-[var(--border-default)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3.5 leading-none">
              <div className="w-9 h-9 bg-[var(--brand-navy)] border border-[var(--brand-navy)] rounded-[var(--radius)] flex flex-col items-center justify-center shrink-0">
                <span className="text-sm font-bold tracking-tight text-white leading-none">P</span>
                <span className="w-4 h-[1.5px] bg-[var(--brand-blue)] mt-0.5" />
              </div>
              <div>
                <div className="text-lg font-semibold tracking-[0.2em] text-[var(--brand-navy)]">PROVENTA</div>
                <div className="text-[9px] font-medium uppercase tracking-[0.18em] text-[var(--text-secondary)] mt-1">
                  Real Estate Value Intelligence
                </div>
              </div>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-sm">
              Independent, evidence-governed real estate valuation and risk intelligence for property owners, institutional buyers, and analysts across Ahmedabad, Gandhinagar, and Gujarat.
            </p>
            <p className="text-sm font-medium text-[var(--brand-navy)]">
              Know the Value Behind Every Address.
            </p>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--brand-navy)] border-b border-[var(--border-default)] pb-2">
              Intelligence
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/property-intelligence" className="hover:text-[var(--brand-blue)] transition-colors">Property Registry</Link></li>
              <li><Link href="/market-intelligence" className="hover:text-[var(--brand-blue)] transition-colors">Market Intelligence</Link></li>
              <li><Link href="/location-intelligence" className="hover:text-[var(--brand-blue)] transition-colors">Location Intelligence</Link></li>
              <li><Link href="/project-intelligence" className="hover:text-[var(--brand-blue)] transition-colors">Project Intelligence</Link></li>
              <li><Link href="/investment-intelligence" className="hover:text-[var(--brand-blue)] transition-colors">Investment Intelligence</Link></li>
              <li><Link href="/price" className="hover:text-[var(--brand-blue)] transition-colors">12-Factor Valuation</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--brand-navy)] border-b border-[var(--border-default)] pb-2">
              Workspace &amp; Reports
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/dashboard" className="hover:text-[var(--brand-blue)] transition-colors">Member Dashboard</Link></li>
              <li><Link href="/property-os" className="hover:text-[var(--brand-blue)] transition-colors">Property OS</Link></li>
              <li><Link href="/dashboard/risk-intelligence" className="hover:text-[var(--brand-blue)] transition-colors">Risk Intelligence</Link></li>
              <li><Link href="/dashboard/watchlist" className="hover:text-[var(--brand-blue)] transition-colors">Watchlists &amp; Alerts</Link></li>
              <li><Link href="/reports" className="hover:text-[var(--brand-blue)] transition-colors">Intelligence Reports</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--brand-navy)] border-b border-[var(--border-default)] pb-2">
              Governance &amp; Legal
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/about" className="hover:text-[var(--brand-blue)] transition-colors">About PROVENTA</Link></li>
              <li><Link href="/methodology" className="hover:text-[var(--brand-blue)] transition-colors">Methodology</Link></li>
              <li><Link href="/contact" className="hover:text-[var(--brand-blue)] transition-colors">Contact</Link></li>
              <li><Link href="/legal/privacy" className="hover:text-[var(--brand-blue)] transition-colors">Privacy Policy</Link></li>
              <li><Link href="/legal/terms" className="hover:text-[var(--brand-blue)] transition-colors">Terms of Service</Link></li>
            </ul>
          </div>
        </div>
      </div>

      <div className="bg-[var(--bg-surface)] border-t border-[var(--border-default)] py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-3 text-[11px] text-[var(--text-muted)]">
          <span>&copy; {new Date().getFullYear()} PROVENTA Real Estate Value Intelligence. All rights reserved.</span>
          <span>Ahmedabad &bull; Gandhinagar &bull; GIFT City</span>
        </div>
      </div>
    </footer>
  );
}

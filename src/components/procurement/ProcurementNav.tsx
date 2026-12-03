'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Building2, ArrowRight } from 'lucide-react';

const NAV_LINKS = [
  { href: '/for-buyers', label: 'For Buyers' },
  { href: '/for-suppliers', label: 'For Suppliers' },
  { href: '/buyer/catalogue', label: 'Materials' },
  { href: '/showcase', label: 'Live Showcase' },
  { href: '/pilot/pacifica', label: 'Institutional Pilot' },
];

export function ProcurementNav() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-[#FFFFFF] border-b border-[#DDE2DB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-6">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 bg-[#173C32] text-white flex items-center justify-center rounded-[3px]">
              <Building2 className="w-4 h-4 text-[#B59A70]" />
            </div>
            <div className="leading-none">
              <span className="block text-sm font-bold tracking-[0.14em] text-[#173C32]">
                PROVENTA
              </span>
              <span className="block text-[9px] font-mono uppercase tracking-[0.18em] text-[#68736D] mt-0.5">
                Construction Procurement
              </span>
            </div>
          </Link>

          {/* Primary Navigation */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="Primary">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname?.startsWith(item.href + '/');
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-xs font-semibold tracking-wide transition-colors ${
                    active
                      ? 'text-[#173C32] border-b-2 border-[#173C32] py-1'
                      : 'text-[#68736D] hover:text-[#173C32]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Actions */}
          <div className="hidden lg:flex items-center gap-3">
            <Link
              href="/login"
              className="px-3.5 py-2 text-xs font-semibold text-[#263238] hover:text-[#173C32] transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/buyer/dashboard"
              className="px-4 py-2 bg-[#EEF0EA] hover:bg-[#DDE2DB] border border-[#DDE2DB] text-[#263238] text-xs font-semibold rounded-[3px] transition-colors"
            >
              Buyer Workspace
            </Link>
            <Link
              href="/rfq/new"
              className="px-4 py-2 bg-[#173C32] hover:bg-[#102B24] text-white text-xs font-semibold rounded-[3px] transition-colors inline-flex items-center gap-1.5"
            >
              <span>Create RFQ</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#B59A70]" />
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 text-[#263238] border border-[#DDE2DB] rounded-[3px]"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#FFFFFF] border-t border-[#DDE2DB] px-4 py-4 space-y-3">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-semibold text-[#263238] hover:text-[#173C32] border-b border-[#EEF0EA]"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-2 flex flex-col gap-2">
            <Link
              href="/buyer/dashboard"
              onClick={() => setMobileOpen(false)}
              className="w-full py-2.5 text-center bg-[#EEF0EA] border border-[#DDE2DB] text-[#263238] text-xs font-semibold rounded-[3px]"
            >
              Buyer Workspace
            </Link>
            <Link
              href="/supplier/dashboard"
              onClick={() => setMobileOpen(false)}
              className="w-full py-2.5 text-center border border-[#DDE2DB] text-[#263238] text-xs font-semibold rounded-[3px]"
            >
              Supplier Workspace
            </Link>
            <Link
              href="/rfq/new"
              onClick={() => setMobileOpen(false)}
              className="w-full py-2.5 text-center bg-[#173C32] text-white text-xs font-semibold rounded-[3px]"
            >
              Create RFQ
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

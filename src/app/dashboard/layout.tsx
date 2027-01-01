'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import {
  LayoutDashboard,
  ShieldCheck,
  Building,
  Bookmark,
  FileText,
  Bell,
  CreditCard,
  User,
  Lock,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Calculator,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    group: 'Intelligence & Valuations',
    items: [
      { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
      { href: '/dashboard/risk-intelligence', label: 'Risk Intelligence', icon: ShieldCheck, badge: 'Due Diligence' },
      { href: '/dashboard/reports', label: 'My Reports', icon: FileText },
    ],
  },
  {
    group: 'Portfolio & Watchlists',
    items: [
      { href: '/dashboard/property-vault', label: 'Property OS Vault', icon: ShieldCheck, badge: 'Vault' },
      { href: '/dashboard/properties', label: 'My Properties', icon: Building },
      { href: '/dashboard/watchlist', label: 'Saved Watchlists', icon: Bookmark },
      { href: '/dashboard/alerts', label: 'Market Alerts', icon: Bell },
    ],
  },
  {
    group: 'Account & Governance',
    items: [
      { href: '/dashboard/membership', label: 'Membership & Billing', icon: CreditCard },
      { href: '/dashboard/profile', label: 'Profile Settings', icon: User },
      { href: '/dashboard/security', label: 'Security & Access', icon: Lock },
    ],
  },
];

const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const userName = session?.user?.name || 'Member Account';
  const userEmail = session?.user?.email || '';
  const initials = userName
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] font-sans flex flex-col">
      {/* Top Corporate Header */}
      <header className="bg-[#FFFFFF] border-b border-[#DDE2DB] sticky top-0 z-40">
        <div className="h-1 bg-[#173C32] w-full" />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-[#263238] hover:bg-[#F7F7F2] border border-[#DDE2DB] rounded-[3px]"
              aria-label="Toggle Navigation"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link href="/" className="flex items-center gap-2.5 leading-none">
              <div className="w-8 h-8 bg-[#173C32] rounded-[3px] flex flex-col items-center justify-center shrink-0">
                <span className="text-[11px] font-bold tracking-tighter text-[#FFFFFF] leading-none">PV</span>
                <span className="w-3.5 h-[2px] bg-[#B59A70] mt-0.5" />
              </div>
              <div className="flex flex-col">
                <span className="text-base font-bold tracking-[0.18em] text-[#263238] whitespace-nowrap">
                  PROVENTA
                </span>
                <span className="hidden sm:block text-[9px] font-mono font-medium tracking-[0.16em] text-[#68736D] uppercase mt-0.5 whitespace-nowrap">
                  Real Estate Intelligence
                </span>
              </div>
            </Link>

            <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold px-2.5 py-0.5 bg-[#EEF0EA] text-[#173C32] border border-[#DDE2DB] rounded-[3px] uppercase tracking-wider">
              <span className="w-1.5 h-1.5 bg-[#B59A70]" />
              Member Workspace
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/price"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] text-xs font-semibold rounded-[3px] transition-colors"
            >
              <Calculator className="h-3.5 w-3.5 text-[#B59A70]" />
              <span>Free Valuation</span>
            </Link>

            <Link
              href="/market-intelligence"
              className="hidden lg:inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#68736D] hover:text-[#263238] border border-[#DDE2DB] hover:bg-[#F7F7F2] rounded-[3px] font-medium transition-colors"
            >
              <span>Market Terminal</span>
              <ExternalLink className="h-3 w-3" />
            </Link>

            <Link
              href="/dashboard/alerts"
              className="p-2 text-[#68736D] hover:text-[#263238] relative hover:bg-[#F7F7F2] border border-transparent hover:border-[#DDE2DB] rounded-[3px] transition-colors"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>

            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#68736D] hover:text-[#263238] hover:bg-[#F7F7F2] rounded-[3px] transition-colors border border-[#DDE2DB]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-Height Institutional Workspace Frame */}
      <div className="flex-1 flex w-full max-w-[1440px] mx-auto">
        {/* Left Full-Height Desktop Rail */}
        <aside className="w-72 shrink-0 hidden lg:flex flex-col justify-between bg-[#FFFFFF] border-r border-[#DDE2DB]">
          <div>
            <div className="p-5 border-b border-[#DDE2DB] bg-[#F7F7F2]/60">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-[#173C32] text-[#FFFFFF] rounded-[3px] flex items-center justify-center text-xs font-bold tracking-wider shrink-0">
                  {initials || 'PR'}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#263238] truncate">{userName}</p>
                  <p className="text-[11px] font-mono text-[#68736D] truncate">{userEmail || 'Authenticated Member'}</p>
                </div>
              </div>
            </div>

            <nav className="py-4 space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.group} className="space-y-1">
                  <div className="px-5 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#B59A70]">
                    {group.group}
                  </div>
                  {group.items.map((item) => {
                    const active = pathname === item.href;
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center justify-between px-5 py-2.5 text-xs transition-colors border-l-[3px] ${
                          active
                            ? 'border-l-[#173C32] bg-[#EEF0EA] text-[#173C32] font-semibold'
                            : 'border-l-transparent text-[#68736D] hover:text-[#263238] hover:bg-[#F7F7F2] font-medium'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon className={`h-4 w-4 ${active ? 'text-[#173C32]' : 'text-[#68736D]'}`} />
                          <span>{item.label}</span>
                        </div>
                        {item.badge && (
                          <span
                            className={`text-[9px] font-mono px-1.5 py-0.5 uppercase font-semibold rounded-[2px] border ${
                              active
                                ? 'bg-[#173C32] text-[#FFFFFF] border-[#173C32]'
                                : 'bg-[#F7F7F2] text-[#173C32] border-[#DDE2DB]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          <div className="p-5 m-4 bg-[#173C32] text-[#FFFFFF] rounded-[4px] border border-[#102B24] space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#B59A70] font-semibold">
              Research Desk Support
            </p>
            <p className="text-[11px] text-[#DDE2DB] leading-relaxed">
              Questions about a property valuation, risk review, or GujRERA record?
            </p>
            <a
              href="mailto:research@proventa.in"
              className="text-xs font-semibold text-[#FFFFFF] hover:text-[#B59A70] inline-block pt-1 transition-colors"
            >
              Contact Analyst Desk &rarr;
            </a>
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 bg-[#263238]/40 lg:hidden flex">
            <div className="w-72 bg-[#FFFFFF] border-r border-[#DDE2DB] h-full p-4 space-y-4 flex flex-col justify-between overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#DDE2DB] pb-3">
                  <span className="font-mono font-semibold text-xs uppercase tracking-wider text-[#263238]">
                    Member Menu
                  </span>
                  <button
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-sm font-bold p-1 text-[#68736D]"
                  >
                    ✕
                  </button>
                </div>
                <nav className="space-y-1">
                  {NAV_ITEMS.map((item) => {
                    const active = pathname === item.href;
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-[3px] ${
                          active ? 'bg-[#173C32] text-[#FFFFFF]' : 'text-[#68736D] hover:text-[#263238]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <button
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="w-full py-2 bg-[#EEF0EA] text-[#263238] text-xs font-semibold border border-[#DDE2DB] rounded-[3px]"
              >
                Sign Out
              </button>
            </div>
            <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Main Content Pane */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

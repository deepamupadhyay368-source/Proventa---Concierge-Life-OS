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
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] font-sans flex flex-col">
      {/* Top Luxury Analytical Header */}
      <header className="bg-[#0D131D]/95 backdrop-blur-md border-b border-[#1E2736] sticky top-0 z-40">
        <div className="h-[2px] bg-gradient-to-r from-[#C8A96E] via-[#C8A96E]/40 to-transparent w-full" />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-[#F4EFE6] hover:bg-[#161E2B] border border-[#1E2736] rounded-[4px]"
              aria-label="Toggle Navigation"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link href="/" className="flex items-center gap-2.5 leading-none group">
              <div className="w-8 h-8 bg-[#111722] border border-[#C8A96E]/60 rounded-[3px] flex flex-col items-center justify-center shrink-0">
                <span className="font-editorial text-base font-semibold text-[#F4EFE6] leading-none">P</span>
                <span className="w-3 h-[1.5px] bg-[#C8A96E] mt-0.5" />
              </div>
              <div className="flex flex-col">
                <span className="font-editorial text-lg tracking-[0.2em] text-[#F4EFE6] group-hover:text-[#C8A96E] transition-colors whitespace-nowrap">
                  PROVENTA
                </span>
                <span className="hidden sm:block text-[9px] font-medium tracking-[0.16em] text-[#C8A96E]/80 uppercase mt-0.5 whitespace-nowrap">
                  Real Estate Intelligence
                </span>
              </div>
            </Link>

            <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold px-2.5 py-0.5 bg-[#C8A96E]/10 text-[#C8A96E] border border-[#C8A96E]/30 rounded-[3px] uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C8A96E]" />
              Member Workspace
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/price"
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold rounded-[4px] transition-colors"
            >
              <Calculator className="h-3.5 w-3.5" />
              <span>Analyse Property</span>
            </Link>

            <Link
              href="/market-intelligence"
              className="hidden lg:inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#C4BCB0] hover:text-[#F4EFE6] border border-[#1E2736] hover:border-[#C8A96E]/45 rounded-[4px] font-medium transition-colors"
            >
              <span>Market Terminal</span>
              <ExternalLink className="h-3 w-3" />
            </Link>

            <Link
              href="/dashboard/alerts"
              className="p-2 text-[#C4BCB0] hover:text-[#C8A96E] relative hover:bg-[#161E2B] border border-transparent hover:border-[#1E2736] rounded-[4px] transition-colors"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>

            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#161E2B] rounded-[4px] transition-colors border border-[#1E2736]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-Height Workspace Frame */}
      <div className="flex-1 flex w-full max-w-[1440px] mx-auto">
        {/* Left Full-Height Desktop Rail */}
        <aside className="w-72 shrink-0 hidden lg:flex flex-col justify-between bg-[#0D131D] border-r border-[#1E2736]">
          <div>
            <div className="p-5 border-b border-[#1E2736] bg-[#111722]/60">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-[#C8A96E] text-[#0A0E14] rounded-[3px] flex items-center justify-center text-xs font-bold tracking-wider shrink-0">
                  {initials || 'P'}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#F4EFE6] truncate">{userName}</p>
                  <p className="text-[11px] font-mono text-[#8A8374] truncate">{userEmail || 'Authenticated Member'}</p>
                </div>
              </div>
            </div>

            <nav className="py-4 space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.group} className="space-y-1">
                  <div className="px-5 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#C8A96E]">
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
                            ? 'border-l-[#C8A96E] bg-[#C8A96E]/10 text-[#F4EFE6] font-semibold'
                            : 'border-l-transparent text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#161E2B]/60 font-medium'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon className={`h-4 w-4 ${active ? 'text-[#C8A96E]' : 'text-[#8A8374]'}`} />
                          <span>{item.label}</span>
                        </div>
                        {item.badge && (
                          <span
                            className={`text-[9px] font-mono px-1.5 py-0.5 uppercase font-semibold rounded-[2px] border ${
                              active
                                ? 'bg-[#C8A96E] text-[#0A0E14] border-[#C8A96E]'
                                : 'bg-[#111722] text-[#C8A96E] border-[#C8A96E]/30'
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

          <div className="p-5 m-4 bg-[#111722] text-[#F4EFE6] rounded-[4px] border border-[#C8A96E]/30 space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#C8A96E] font-semibold">
              Research Desk Support
            </p>
            <p className="text-[11px] text-[#C4BCB0] leading-relaxed">
              Questions about a property valuation, risk review, or GujRERA record?
            </p>
            <a
              href="mailto:research@proventa.in"
              className="text-xs font-semibold text-[#C8A96E] hover:text-[#D9BC84] inline-block pt-1 transition-colors"
            >
              Contact Analyst Desk &rarr;
            </a>
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 lg:hidden flex">
            <div className="w-72 bg-[#0D131D] border-r border-[#1E2736] h-full p-4 space-y-4 flex flex-col justify-between overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#1E2736] pb-3">
                  <span className="font-mono font-semibold text-xs uppercase tracking-wider text-[#C8A96E]">
                    Member Menu
                  </span>
                  <button
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-sm font-bold p-1 text-[#C4BCB0] hover:text-[#F4EFE6]"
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
                          active ? 'bg-[#C8A96E] text-[#0A0E14] font-bold' : 'text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#161E2B]'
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
                className="w-full py-2 bg-[#111722] text-[#F4EFE6] text-xs font-semibold border border-[#1E2736] hover:border-[#C8A96E]/50 rounded-[3px]"
              >
                Sign Out
              </button>
            </div>
            <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Main Content Pane */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 bg-[#0A0E14]">{children}</main>
      </div>
    </div>
  );
}

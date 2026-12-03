'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { LayoutDashboard, LogOut, Menu, User, X } from 'lucide-react';

export type NavInitialSession = {
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
} | null;

const PUBLIC_NAV_LINKS = [
  { href: '/property-intelligence', label: 'Properties' },
  { href: '/project-intelligence', label: 'Projects' },
  { href: '/market-intelligence', label: 'Intelligence' },
  { href: '/price', label: 'Valuation' },
  { href: '/about', label: 'About' },
];

const AUTH_NAV_LINKS = [
  { href: '/property-intelligence', label: 'Property' },
  { href: '/price', label: 'Valuation' },
  { href: '/market-intelligence', label: 'Market' },
  { href: '/project-intelligence', label: 'Projects' },
  { href: '/investment-intelligence', label: 'Investment' },
  { href: '/dashboard/risk-intelligence', label: 'Risk' },
];

export function RealEstateTerminalNav({
  initialSession,
}: {
  initialSession?: NavInitialSession;
}) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const resolvedUser =
    status === 'unauthenticated'
      ? null
      : session?.user ?? initialSession?.user ?? null;
  const isHydrating =
    status === 'loading' && !resolvedUser && initialSession === undefined;

  const displayName =
    resolvedUser?.name?.trim() ||
    resolvedUser?.email?.split('@')[0] ||
    'Member Account';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navLinks = resolvedUser ? AUTH_NAV_LINKS : PUBLIC_NAV_LINKS;

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-[#FFFFFF] border-b border-[#DDE2DB] shadow-sm'
          : 'bg-[#FFFFFF] border-b border-[#DDE2DB]'
      } text-[#263238]`}
    >
      {/* Institutional Registry Utility Strip */}
      <div className="bg-[#173C32] text-[#FFFFFF] border-b border-[#102B24]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-7 flex items-center justify-between text-[10px] font-mono tracking-[0.12em] uppercase">
          <div className="flex items-center gap-2 truncate">
            <span className="inline-block w-1.5 h-1.5 bg-[#B59A70] shrink-0" />
            <span className="truncate">
              PROVENTA Institutional Intelligence &middot; Know Your Property. Know Its Value.
            </span>
          </div>
          <div className="hidden md:flex items-center gap-4 text-[#DDE2DB] shrink-0">
            <span>Ahmedabad &amp; GIFT City</span>
            <span className="text-[#B59A70]">|</span>
            <Link href="/price" className="text-[#FFFFFF] hover:text-[#B59A70] transition-colors">
              Free Valuation Active
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-6">
          {/* Left: PROVENTA Architectural Mark & Wordmark */}
          <Link href="/" className="flex items-center gap-3 shrink-0 group">
            <div className="w-8 h-8 bg-[#173C32] border border-[#102B24] rounded-[3px] flex flex-col items-center justify-center shrink-0">
              <span className="text-[11px] font-bold tracking-tighter text-[#FFFFFF] leading-none">
                PV
              </span>
              <span className="w-4 h-[2px] bg-[#B59A70] mt-0.5" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-base font-bold tracking-[0.2em] text-[#263238] group-hover:text-[#173C32] transition-colors">
                PROVENTA
              </span>
              <span className="text-[9px] font-mono font-medium uppercase tracking-[0.16em] text-[#68736D] mt-0.5">
                Real Estate Intelligence
              </span>
            </div>
          </Link>

          {/* Centre: Consistent Institutional Navigation */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Primary">
            {navLinks.map((item) => {
              const active = pathname === item.href || pathname?.startsWith(item.href + '/');
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-xs font-medium tracking-wide transition-colors py-1.5 border-b-2 ${
                    active
                      ? 'text-[#173C32] border-[#173C32] font-semibold'
                      : 'text-[#68736D] border-transparent hover:text-[#263238] hover:border-[#DDE2DB]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Session-Aware Account Controls or Public Auth Actions */}
          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            {isHydrating ? (
              <div
                className="h-9 w-44 bg-[#EEF0EA] border border-[#DDE2DB] rounded-[3px] animate-pulse"
                aria-hidden="true"
              />
            ) : resolvedUser ? (
              <>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#173C32] bg-[#EEF0EA] hover:bg-[#DDE2DB] border border-[#DDE2DB] rounded-[3px] transition-colors"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Dashboard</span>
                </Link>
                <Link
                  href="/dashboard/profile"
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-[#263238] hover:bg-[#F7F7F2] border border-[#DDE2DB] rounded-[3px] transition-colors max-w-[170px]"
                  title={resolvedUser.email || displayName}
                >
                  <span className="h-5 w-5 bg-[#173C32] text-[#FFFFFF] flex items-center justify-center text-[10px] font-semibold shrink-0 rounded-[2px]">
                    {initials || 'PR'}
                  </span>
                  <span className="truncate">{displayName}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: '/login' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#68736D] hover:text-[#263238] hover:bg-[#F7F7F2] border border-[#DDE2DB] rounded-[3px] transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-4 py-2 text-xs font-semibold text-[#263238] border border-[#DDE2DB] bg-[#FFFFFF] hover:bg-[#F7F7F2] hover:border-[#173C32] rounded-[3px] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="px-4 py-2 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] text-xs font-semibold rounded-[3px] transition-colors"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 text-[#263238] border border-[#DDE2DB] bg-[#FFFFFF] rounded-[3px]"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#FFFFFF] border-t border-[#DDE2DB] px-4 py-4 space-y-1">
          {navLinks.map((item) => {
            const active = pathname === item.href || pathname?.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block py-2.5 text-sm font-medium border-b border-[#EEF0EA] ${
                  active ? 'text-[#173C32] font-semibold' : 'text-[#263238] hover:text-[#173C32]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/location-intelligence"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 text-sm font-medium text-[#68736D] hover:text-[#263238] border-b border-[#EEF0EA]"
          >
            Location Intelligence
          </Link>
          <Link
            href="/property-os"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 text-sm font-medium text-[#68736D] hover:text-[#263238] border-b border-[#EEF0EA]"
          >
            Property OS
          </Link>
          <div className="pt-4 flex flex-col gap-2">
            {isHydrating ? (
              <div
                className="h-10 w-full bg-[#EEF0EA] border border-[#DDE2DB] rounded-[3px] animate-pulse"
                aria-hidden="true"
              />
            ) : resolvedUser ? (
              <>
                <div className="flex items-center gap-3 p-3 bg-[#F7F7F2] border border-[#DDE2DB] rounded-[3px] mb-1">
                  <span className="h-8 w-8 bg-[#173C32] text-[#FFFFFF] flex items-center justify-center text-xs font-semibold shrink-0 rounded-[2px]">
                    {initials || 'PR'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#263238] truncate">{displayName}</p>
                    {resolvedUser.email && (
                      <p className="text-[11px] text-[#68736D] truncate">{resolvedUser.email}</p>
                    )}
                  </div>
                </div>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center bg-[#173C32] text-[#FFFFFF] text-xs font-semibold rounded-[3px] inline-flex items-center justify-center gap-1.5"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Dashboard</span>
                </Link>
                <Link
                  href="/dashboard/profile"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center border border-[#DDE2DB] text-[#263238] text-xs font-semibold rounded-[3px] inline-flex items-center justify-center gap-1.5"
                >
                  <User className="h-3.5 w-3.5" />
                  <span>Profile Settings</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    signOut({ callbackUrl: '/login' });
                  }}
                  className="w-full py-2.5 text-center border border-[#DDE2DB] text-[#68736D] hover:text-[#263238] text-xs font-semibold rounded-[3px] inline-flex items-center justify-center gap-1.5"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center border border-[#DDE2DB] text-[#263238] text-xs font-semibold rounded-[3px]"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center bg-[#173C32] text-[#FFFFFF] text-xs font-semibold rounded-[3px]"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

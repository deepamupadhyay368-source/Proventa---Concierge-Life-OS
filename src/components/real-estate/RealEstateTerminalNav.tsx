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
          ? 'bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#E8EBEF] shadow-[0_4px_24px_-12px_rgba(32,43,56,0.12)]'
          : 'bg-[#FFFFFF]/90 backdrop-blur-md border-b border-[#E8EBEF]/80'
      } text-[#202B38]`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-6">
          {/* Left: PROVENTA Wordmark */}
          <Link href="/" className="flex flex-col leading-none shrink-0 group">
            <span className="text-base font-bold tracking-[0.2em] text-[#202B38] group-hover:text-[#29465F] transition-colors">
              PROVENTA
            </span>
            <span className="text-[9px] font-medium uppercase tracking-[0.16em] text-[#697586] mt-0.5">
              Real Estate Intelligence
            </span>
          </Link>

          {/* Centre: Consistent Floating Navigation */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="Primary">
            {navLinks.map((item) => {
              const active = pathname === item.href || pathname?.startsWith(item.href + '/');
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-xs font-medium tracking-wide transition-colors py-1 ${
                    active
                      ? 'text-[#29465F] border-b-2 border-[#29465F] font-semibold'
                      : 'text-[#697586] hover:text-[#202B38]'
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
                className="h-9 w-44 bg-[#F3F5F7] border border-[#E8EBEF] rounded-xs animate-pulse"
                aria-hidden="true"
              />
            ) : resolvedUser ? (
              <>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#29465F] bg-[#F3F5F7] hover:bg-[#E8EBEF] border border-[#E8EBEF] rounded-xs transition-colors"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Dashboard</span>
                </Link>
                <Link
                  href="/dashboard/profile"
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-[#202B38] hover:bg-[#F7F8FA] border border-[#E8EBEF] rounded-xs transition-colors max-w-[170px]"
                  title={resolvedUser.email || displayName}
                >
                  <span className="h-5 w-5 bg-[#29465F] text-[#FFFFFF] flex items-center justify-center text-[10px] font-semibold shrink-0">
                    {initials || 'PR'}
                  </span>
                  <span className="truncate">{displayName}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: '/login' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#697586] hover:text-[#202B38] hover:bg-[#F7F8FA] border border-[#E8EBEF] rounded-xs transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-4 py-2 text-xs font-semibold text-[#202B38] hover:text-[#29465F] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="px-4 py-2 bg-[#29465F] hover:bg-[#20384C] text-[#FFFFFF] text-xs font-semibold rounded-xs transition-colors"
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
            className="lg:hidden p-2 text-[#202B38] border border-[#E8EBEF] bg-[#FFFFFF] rounded-xs"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#FFFFFF] border-t border-[#E8EBEF] px-4 py-4 space-y-1">
          {navLinks.map((item) => {
            const active = pathname === item.href || pathname?.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block py-2.5 text-sm font-medium border-b border-[#F3F5F7] ${
                  active ? 'text-[#29465F] font-semibold' : 'text-[#202B38] hover:text-[#29465F]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/location-intelligence"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 text-sm font-medium text-[#697586] hover:text-[#202B38] border-b border-[#F3F5F7]"
          >
            Location Intelligence
          </Link>
          <Link
            href="/property-os"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 text-sm font-medium text-[#697586] hover:text-[#202B38] border-b border-[#F3F5F7]"
          >
            Property OS
          </Link>
          <div className="pt-4 flex flex-col gap-2">
            {isHydrating ? (
              <div
                className="h-10 w-full bg-[#F3F5F7] border border-[#E8EBEF] rounded-xs animate-pulse"
                aria-hidden="true"
              />
            ) : resolvedUser ? (
              <>
                <div className="flex items-center gap-3 p-3 bg-[#F7F8FA] border border-[#E8EBEF] mb-1">
                  <span className="h-8 w-8 bg-[#29465F] text-[#FFFFFF] flex items-center justify-center text-xs font-semibold shrink-0">
                    {initials || 'PR'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#202B38] truncate">{displayName}</p>
                    {resolvedUser.email && (
                      <p className="text-[11px] text-[#697586] truncate">{resolvedUser.email}</p>
                    )}
                  </div>
                </div>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center bg-[#29465F] text-[#FFFFFF] text-xs font-semibold rounded-xs inline-flex items-center justify-center gap-1.5"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Dashboard</span>
                </Link>
                <Link
                  href="/dashboard/profile"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center border border-[#E8EBEF] text-[#202B38] text-xs font-semibold rounded-xs inline-flex items-center justify-center gap-1.5"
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
                  className="w-full py-2.5 text-center border border-[#E8EBEF] text-[#697586] hover:text-[#202B38] text-xs font-semibold rounded-xs inline-flex items-center justify-center gap-1.5"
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
                  className="w-full py-2.5 text-center border border-[#E8EBEF] text-[#202B38] text-xs font-semibold rounded-xs"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center bg-[#29465F] text-[#FFFFFF] text-xs font-semibold rounded-xs"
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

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
  { href: '/market-intelligence', label: 'Market' },
  { href: '/location-intelligence', label: 'Location' },
  { href: '/project-intelligence', label: 'Projects' },
  { href: '/investment-intelligence', label: 'Investment' },
  { href: '/reports', label: 'Reports' },
];

const AUTH_NAV_LINKS = [
  { href: '/property-intelligence', label: 'Properties' },
  { href: '/price', label: 'Valuation' },
  { href: '/market-intelligence', label: 'Market' },
  { href: '/location-intelligence', label: 'Location' },
  { href: '/property-os', label: 'Property OS' },
  { href: '/dashboard/watchlist', label: 'Watchlists' },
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
          ? 'bg-[#0A0E14]/92 backdrop-blur-md border-b border-[#C8A96E]/25 shadow-[0_8px_32px_rgba(0,0,0,0.45)]'
          : 'bg-[#0A0E14]/80 backdrop-blur-md border-b border-[#1E2736]'
      } text-[#F4EFE6]`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-[72px] flex items-center justify-between gap-6">
          {/* Left: PROVENTA Architectural Mark & Wordmark */}
          <Link href="/" className="flex items-center gap-3.5 shrink-0 group">
            <div className="w-9 h-9 bg-[#111722] border border-[#C8A96E]/50 flex flex-col items-center justify-center shrink-0">
              <span className="font-editorial text-sm font-semibold tracking-tight text-[#C8A96E] leading-none">
                P
              </span>
              <span className="w-4 h-[1.5px] bg-[#C8A96E] mt-0.5" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-editorial text-lg tracking-[0.24em] text-[#F4EFE6] group-hover:text-[#C8A96E] transition-colors">
                PROVENTA
              </span>
              <span className="text-[9px] font-medium uppercase tracking-[0.2em] text-[#C8A96E] mt-1">
                Real Estate Value Intelligence
              </span>
            </div>
          </Link>

          {/* Centre: Minimal Cinematic Navigation */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Primary">
            {navLinks.map((item) => {
              const active = pathname === item.href || pathname?.startsWith(item.href + '/');
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-xs tracking-[0.08em] uppercase transition-colors py-1.5 border-b-2 ${
                    active
                      ? 'text-[#C8A96E] border-[#C8A96E] font-semibold'
                      : 'text-[#A3A8B2] border-transparent hover:text-[#F4EFE6] hover:border-[#C8A96E]/40'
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
                className="h-9 w-44 bg-[#161E2B] border border-[#1E2736] animate-pulse"
                aria-hidden="true"
              />
            ) : resolvedUser ? (
              <>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#F4EFE6] bg-[#161E2B] hover:bg-[#1E2736] border border-[#C8A96E]/30 transition-colors"
                >
                  <LayoutDashboard className="h-3.5 w-3.5 text-[#C8A96E]" />
                  <span>Dashboard</span>
                </Link>
                <Link
                  href="/dashboard/profile"
                  className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#F4EFE6] hover:bg-[#161E2B] border border-[#1E2736] transition-colors max-w-[160px]"
                  title={resolvedUser.email || displayName}
                >
                  <span className="h-5 w-5 bg-[#C8A96E] text-[#0A0E14] flex items-center justify-center text-[10px] font-bold shrink-0">
                    {initials || 'PR'}
                  </span>
                  <span className="truncate">{displayName}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: '/login' })}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#A3A8B2] hover:text-[#F4EFE6] hover:bg-[#161E2B] border border-[#1E2736] transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-4 py-2 text-xs font-semibold tracking-wide text-[#F4EFE6] border border-[#1E2736] bg-[#111722] hover:border-[#C8A96E]/60 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/price"
                  className="px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold uppercase tracking-[0.12em] transition-colors"
                >
                  Analyse Property
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 text-[#F4EFE6] border border-[#1E2736] bg-[#111722]"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#0D131D] border-t border-[#1E2736] px-4 py-4 space-y-1">
          {navLinks.map((item) => {
            const active = pathname === item.href || pathname?.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block py-2.5 text-sm font-medium border-b border-[#1E2736] ${
                  active ? 'text-[#C8A96E] font-semibold' : 'text-[#F4EFE6] hover:text-[#C8A96E]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/dashboard/watchlist"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 text-sm font-medium text-[#A3A8B2] hover:text-[#F4EFE6] border-b border-[#1E2736]"
          >
            Watchlists
          </Link>
          <Link
            href="/property-os"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 text-sm font-medium text-[#A3A8B2] hover:text-[#F4EFE6] border-b border-[#1E2736]"
          >
            Property OS
          </Link>
          <div className="pt-4 flex flex-col gap-2">
            {isHydrating ? (
              <div
                className="h-10 w-full bg-[#161E2B] border border-[#1E2736] animate-pulse"
                aria-hidden="true"
              />
            ) : resolvedUser ? (
              <>
                <div className="flex items-center gap-3 p-3 bg-[#111722] border border-[#1E2736] mb-1">
                  <span className="h-8 w-8 bg-[#C8A96E] text-[#0A0E14] flex items-center justify-center text-xs font-bold shrink-0">
                    {initials || 'PR'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F4EFE6] truncate">{displayName}</p>
                    {resolvedUser.email && (
                      <p className="text-[11px] text-[#A3A8B2] truncate">{resolvedUser.email}</p>
                    )}
                  </div>
                </div>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center bg-[#C8A96E] text-[#0A0E14] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Dashboard</span>
                </Link>
                <Link
                  href="/dashboard/profile"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center border border-[#1E2736] text-[#F4EFE6] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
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
                  className="w-full py-2.5 text-center border border-[#1E2736] text-[#A3A8B2] hover:text-[#F4EFE6] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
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
                  className="w-full py-2.5 text-center border border-[#1E2736] text-[#F4EFE6] text-xs font-semibold"
                >
                  Sign In
                </Link>
                <Link
                  href="/price"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center bg-[#C8A96E] text-[#0A0E14] text-xs font-semibold uppercase tracking-wider"
                >
                  Analyse Your Property
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

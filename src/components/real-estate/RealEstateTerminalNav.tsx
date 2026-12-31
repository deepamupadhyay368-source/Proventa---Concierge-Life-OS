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
          ? 'bg-white/95 backdrop-blur-md border-b border-[var(--border-strong)] shadow-subtle'
          : 'bg-white/95 backdrop-blur-md border-b border-[var(--border-default)]'
      } text-[var(--text-primary)]`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-[72px] flex items-center justify-between gap-3 xl:gap-4">
          {/* Left: PROVENTA Brand Mark & Wordmark */}
          <Link href="/" className="flex items-center gap-2.5 xl:gap-3 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] focus-visible:ring-offset-2 rounded-[var(--radius)]">
            <div className="w-9 h-9 bg-[var(--brand-navy)] border border-[var(--brand-navy)] rounded-[var(--radius)] flex flex-col items-center justify-center shrink-0">
              <span className="text-sm font-bold tracking-tight text-white leading-none">
                P
              </span>
              <span className="w-4 h-[1.5px] bg-[var(--brand-blue)] mt-0.5" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-base xl:text-lg font-semibold tracking-[0.16em] text-[var(--brand-navy)] group-hover:text-[var(--brand-blue)] transition-colors whitespace-nowrap">
                PROVENTA
              </span>
              <span className="text-[8.5px] xl:text-[9px] font-medium uppercase tracking-[0.11em] text-[var(--text-secondary)] mt-1 whitespace-nowrap">
                Real Estate Value Intelligence
              </span>
            </div>
          </Link>

          {/* Centre: Primary Navigation */}
          <nav className="hidden lg:flex items-center gap-3 xl:gap-4 shrink-0" aria-label="Primary">
            {navLinks.map((item) => {
              const active = pathname === item.href || pathname?.startsWith(item.href + '/');
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap shrink-0 text-[11px] tracking-[0.04em] uppercase transition-colors py-1.5 border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] focus-visible:ring-offset-2 ${
                    active
                      ? 'text-[var(--brand-blue)] border-[var(--brand-blue)] font-semibold'
                      : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--brand-navy)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Session-Aware Account Controls or Public Auth Actions */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {isHydrating ? (
              <div
                className="h-9 w-40 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius)] animate-pulse"
                aria-hidden="true"
              />
            ) : resolvedUser ? (
              <>
                <Link
                  href="/dashboard"
                  className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-[var(--brand-navy)] bg-[var(--brand-blue-soft)] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-[var(--radius)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] focus-visible:ring-offset-2"
                >
                  <LayoutDashboard className="h-3.5 w-3.5 text-[var(--brand-blue)]" />
                  <span>Dashboard</span>
                </Link>
                <Link
                  href="/dashboard/profile"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius)] transition-colors max-w-[128px] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] focus-visible:ring-offset-2"
                  title={resolvedUser.email || displayName}
                >
                  <span className="h-5 w-5 bg-[var(--brand-navy)] text-white rounded-sm flex items-center justify-center text-[10px] font-bold shrink-0">
                    {initials || 'PR'}
                  </span>
                  <span className="truncate">{displayName}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: '/login' })}
                  className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] focus-visible:ring-offset-2"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="whitespace-nowrap shrink-0 px-4 py-2 text-xs font-semibold tracking-wide text-[var(--brand-navy)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] rounded-[var(--radius)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] focus-visible:ring-offset-2"
                >
                  Sign In
                </Link>
                <Link
                  href="/price"
                  className="whitespace-nowrap shrink-0 px-4 py-2 bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white text-xs font-semibold uppercase tracking-[0.1em] rounded-[var(--radius)] transition-colors shadow-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] focus-visible:ring-offset-2"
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
            className="lg:hidden p-2 text-[var(--text-primary)] border border-[var(--border-default)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] rounded-[var(--radius)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] focus-visible:ring-offset-2"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[var(--bg-subtle)] border-t border-[var(--border-default)] px-4 py-4 space-y-1">
          {navLinks.map((item) => {
            const active = pathname === item.href || pathname?.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block py-2.5 text-sm font-medium border-b border-[var(--border-default)] ${
                  active ? 'text-[var(--brand-blue)] font-semibold' : 'text-[var(--text-primary)] hover:text-[var(--brand-blue)]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {[
            { href: '/dashboard/watchlist', label: 'Watchlists' },
            { href: '/property-os', label: 'Property OS' },
          ]
            .filter((extra) => !navLinks.some((item) => item.href === extra.href))
            .map((extra) => (
              <Link
                key={extra.href}
                href={extra.href}
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-b border-[var(--border-default)]"
              >
                {extra.label}
              </Link>
            ))}
          <div className="pt-4 flex flex-col gap-2">
            {isHydrating ? (
              <div
                className="h-10 w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius)] animate-pulse"
                aria-hidden="true"
              />
            ) : resolvedUser ? (
              <>
                <div className="flex items-center gap-3 p-3 bg-[var(--bg-canvas)] border border-[var(--border-default)] rounded-[var(--radius)] mb-1">
                  <span className="h-8 w-8 bg-[var(--brand-navy)] text-white rounded-sm flex items-center justify-center text-xs font-bold shrink-0">
                    {initials || 'PR'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{displayName}</p>
                    {resolvedUser.email && (
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">{resolvedUser.email}</p>
                    )}
                  </div>
                </div>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white rounded-[var(--radius)] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Dashboard</span>
                </Link>
                <Link
                  href="/dashboard/profile"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] rounded-[var(--radius)] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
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
                  className="w-full py-2.5 text-center border border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-[var(--radius)] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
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
                  className="w-full py-2.5 text-center border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--brand-navy)] rounded-[var(--radius)] text-xs font-semibold"
                >
                  Sign In
                </Link>
                <Link
                  href="/price"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white rounded-[var(--radius)] text-xs font-semibold uppercase tracking-wider"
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

'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { ChevronDown, LayoutDashboard, LogOut, Menu, X } from 'lucide-react';
import { INSTITUTIONAL_SEGMENTS } from '@/lib/institutional/config';

export type NavInitialSession = {
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
} | null;

const INTELLIGENCE_MENU_ITEMS = [
  { href: '/price', label: 'Valuation Intelligence', desc: 'Five-method framework & 12-factor engine' },
  { href: '/property-intelligence', label: 'Property Intelligence', desc: 'Canonical property registry & provenance' },
  { href: '/market-intelligence', label: 'Market Intelligence', desc: 'Corridor benchmarks & evidence coverage' },
  { href: '/dashboard/risk-intelligence', label: 'Statutory Risk Intelligence', desc: 'Six-dimensional legal & RERA screening' },
  { href: '/investment-intelligence', label: 'Investment Underwriting', desc: 'Yield, cap rate & DCF scenarios' },
  { href: '/portfolio', label: 'Portfolio Screening', desc: 'Multi-property exposure & dossiers' },
  { href: '/methodology', label: 'Methodology', desc: 'Guards, caps & non-fabrication rules' },
];

export function RealEstateTerminalNav({
  initialSession,
}: {
  initialSession?: NavInitialSession;
}) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<'intelligence' | 'solutions' | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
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

  return (
    <header
      ref={navRef}
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-[#0A0E14]/95 backdrop-blur-md border-b border-[#C8A96E]/30 shadow-[0_8px_32px_rgba(0,0,0,0.45)]'
          : 'bg-[#0A0E14]/90 backdrop-blur-md border-b border-[#1E2736]'
      } text-[#F4EFE6]`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-[72px] flex items-center justify-between gap-3">
          {/* Brand Monogram */}
          <Link
            href="/"
            className="flex items-center gap-2.5 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96E] rounded-[4px]"
          >
            <div className="w-9 h-9 bg-[#111722] border border-[#C8A96E]/60 rounded-[3px] flex flex-col items-center justify-center shrink-0 group-hover:border-[#C8A96E] transition-colors">
              <span className="font-editorial text-lg font-semibold text-[#F4EFE6] leading-none">
                P
              </span>
              <span className="w-3.5 h-[1.5px] bg-[#C8A96E] mt-0.5" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-editorial text-lg xl:text-xl font-normal tracking-[0.22em] text-[#F4EFE6] group-hover:text-[#C8A96E] transition-colors whitespace-nowrap">
                PROVENTA
              </span>
              <span className="text-[8px] xl:text-[8.5px] font-medium uppercase tracking-[0.15em] text-[#C8A96E]/90 mt-1 whitespace-nowrap">
                Value &amp; Risk Intelligence
              </span>
            </div>
          </Link>

          {/* Desktop Institutional Navigation */}
          <nav className="hidden lg:flex items-center gap-4 xl:gap-6" aria-label="Primary">
            {/* Intelligence Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown(openDropdown === 'intelligence' ? null : 'intelligence')
                }
                aria-expanded={openDropdown === 'intelligence'}
                className="whitespace-nowrap inline-flex items-center gap-1 text-[11px] tracking-[0.08em] uppercase text-[#C4BCB0] hover:text-[#F4EFE6] py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96E] rounded-[2px]"
              >
                <span>Intelligence</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#C8A96E]" />
              </button>
              {openDropdown === 'intelligence' && (
                <div className="absolute left-0 top-full mt-2 w-80 bg-[#0D131D] border border-[#C8A96E]/35 shadow-2xl p-2 rounded-[4px] z-50">
                  {INTELLIGENCE_MENU_ITEMS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpenDropdown(null)}
                      className="block px-3 py-2.5 hover:bg-[#161E2B] rounded-[3px] transition-colors"
                    >
                      <span className="block text-xs font-semibold text-[#F4EFE6]">
                        {item.label}
                      </span>
                      <span className="block text-[11px] text-[#8A8374] mt-0.5">
                        {item.desc}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Institutional Solutions Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown(openDropdown === 'solutions' ? null : 'solutions')
                }
                aria-expanded={openDropdown === 'solutions'}
                className={`whitespace-nowrap inline-flex items-center gap-1 text-[11px] tracking-[0.08em] uppercase py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96E] rounded-[2px] ${
                  pathname?.startsWith('/solutions')
                    ? 'text-[#C8A96E] font-semibold'
                    : 'text-[#C4BCB0] hover:text-[#F4EFE6]'
                }`}
              >
                <span>Solutions</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#C8A96E]" />
              </button>
              {openDropdown === 'solutions' && (
                <div className="absolute left-0 top-full mt-2 w-80 bg-[#0D131D] border border-[#C8A96E]/35 shadow-2xl p-2 rounded-[4px] z-50">
                  <Link
                    href="/solutions"
                    onClick={() => setOpenDropdown(null)}
                    className="block px-3 py-2 border-b border-[#1E2736] mb-1 text-[10px] font-mono uppercase tracking-[0.14em] text-[#C8A96E] hover:text-[#D9BC84]"
                  >
                    All Institutional Solutions →
                  </Link>
                  {INSTITUTIONAL_SEGMENTS.map((seg) => (
                    <Link
                      key={seg.slug}
                      href={`/solutions/${seg.slug}`}
                      onClick={() => setOpenDropdown(null)}
                      className="block px-3 py-2 hover:bg-[#161E2B] rounded-[3px] transition-colors"
                    >
                      <span className="block text-xs font-semibold text-[#F4EFE6]">
                        {seg.shortTitle}
                      </span>
                      <span className="block text-[11px] text-[#8A8374] mt-0.5">
                        {seg.positioning}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <Link
              href="/portfolio"
              className={`whitespace-nowrap text-[11px] tracking-[0.08em] uppercase py-1.5 border-b transition-colors ${
                pathname?.startsWith('/portfolio')
                  ? 'text-[#C8A96E] border-[#C8A96E] font-semibold'
                  : 'text-[#C4BCB0] border-transparent hover:text-[#F4EFE6]'
              }`}
            >
              Portfolio
            </Link>
            <Link
              href="/sample-dossier"
              className={`whitespace-nowrap text-[11px] tracking-[0.08em] uppercase py-1.5 border-b transition-colors ${
                pathname?.startsWith('/sample-dossier')
                  ? 'text-[#C8A96E] border-[#C8A96E] font-semibold'
                  : 'text-[#C4BCB0] border-transparent hover:text-[#F4EFE6]'
              }`}
            >
              Dossier
            </Link>
            <Link
              href="/methodology"
              className={`whitespace-nowrap hidden xl:inline text-[11px] tracking-[0.08em] uppercase py-1.5 border-b transition-colors ${
                pathname === '/methodology'
                  ? 'text-[#C8A96E] border-[#C8A96E] font-semibold'
                  : 'text-[#C4BCB0] border-transparent hover:text-[#F4EFE6]'
              }`}
            >
              Methodology
            </Link>
            <Link
              href="/pricing"
              className={`whitespace-nowrap text-[11px] tracking-[0.08em] uppercase py-1.5 border-b transition-colors ${
                pathname === '/pricing'
                  ? 'text-[#C8A96E] border-[#C8A96E] font-semibold'
                  : 'text-[#C4BCB0] border-transparent hover:text-[#F4EFE6]'
              }`}
            >
              Pricing
            </Link>
          </nav>

          {/* Right: Session Controls + Request Demo */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {isHydrating ? (
              <div
                className="h-9 w-36 bg-[#111722] border border-[#1E2736] rounded-[4px] animate-pulse"
                aria-hidden="true"
              />
            ) : resolvedUser ? (
              <>
                <Link
                  href="/dashboard"
                  className="whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-[#C8A96E] bg-[#C8A96E]/10 hover:bg-[#C8A96E]/20 border border-[#C8A96E]/35 rounded-[4px] transition-colors"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Workspace</span>
                </Link>
                <Link
                  href="/dashboard/profile"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#F4EFE6] hover:bg-[#161E2B] border border-[#1E2736] rounded-[4px] transition-colors max-w-[120px]"
                  title={resolvedUser.email || displayName}
                >
                  <span className="h-5 w-5 bg-[#C8A96E] text-[#0A0E14] rounded-sm flex items-center justify-center text-[10px] font-bold shrink-0">
                    {initials || 'P'}
                  </span>
                  <span className="truncate">{displayName}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: '/login' })}
                  className="whitespace-nowrap inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#161E2B] border border-[#1E2736] rounded-[4px] transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="whitespace-nowrap px-3.5 py-2 text-xs font-medium tracking-[0.06em] text-[#F4EFE6] border border-[#2B3648] bg-[#111722]/80 hover:border-[#C8A96E]/55 hover:text-[#C8A96E] rounded-[4px] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/contact?useCase=institutional-demo"
                  className="whitespace-nowrap px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.1em] rounded-[4px] transition-colors shadow-[0_4px_18px_rgba(200,169,110,0.22)]"
                >
                  Request Demo
                </Link>
              </>
            )}
          </div>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 text-[#F4EFE6] border border-[#1E2736] bg-[#111722] hover:border-[#C8A96E]/50 rounded-[4px]"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#0D131D] border-t border-[#1E2736] px-4 py-4 space-y-4 max-h-[82vh] overflow-y-auto">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C8A96E] mb-2">
              Intelligence Platform
            </p>
            <div className="space-y-1">
              {INTELLIGENCE_MENU_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block py-2 text-sm text-[#F4EFE6] border-b border-[#1E2736]/70"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C8A96E] mb-2">
              Institutional Solutions
            </p>
            <div className="space-y-1">
              {INSTITUTIONAL_SEGMENTS.map((seg) => (
                <Link
                  key={seg.slug}
                  href={`/solutions/${seg.slug}`}
                  onClick={() => setMobileOpen(false)}
                  className="block py-2 text-sm text-[#C4BCB0] border-b border-[#1E2736]/70"
                >
                  {seg.shortTitle}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-[#C4BCB0] pt-1">
            <Link href="/sample-dossier" onClick={() => setMobileOpen(false)} className="hover:text-[#F4EFE6]">
              Sample Dossier
            </Link>
            <Link href="/pricing" onClick={() => setMobileOpen(false)} className="hover:text-[#F4EFE6]">
              Pricing
            </Link>
            <Link href="/property-os" onClick={() => setMobileOpen(false)} className="hover:text-[#F4EFE6]">
              Property OS
            </Link>
            <Link href="/project-intelligence" onClick={() => setMobileOpen(false)} className="hover:text-[#F4EFE6]">
              Projects
            </Link>
          </div>

          <div className="pt-3 flex flex-col gap-2 border-t border-[#1E2736]">
            {resolvedUser ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center bg-[#C8A96E] text-[#0A0E14] rounded-[4px] text-xs font-bold uppercase tracking-wider"
                >
                  Open Workspace
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    signOut({ callbackUrl: '/login' });
                  }}
                  className="w-full py-2.5 text-center border border-[#2B3648] text-[#C4BCB0] rounded-[4px] text-xs font-semibold"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/contact?useCase=institutional-demo"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center bg-[#C8A96E] text-[#0A0E14] rounded-[4px] text-xs font-bold uppercase tracking-wider"
                >
                  Request Institutional Demo
                </Link>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full py-2.5 text-center border border-[#2B3648] text-[#F4EFE6] rounded-[4px] text-xs font-semibold"
                >
                  Sign In
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

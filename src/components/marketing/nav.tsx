'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useRef, useEffect } from 'react';
import { useSession, signOut } from 'next-auth/react';
import {
  Menu,
  X,
  User,
  ChevronDown,
  LogOut,
  Building2,
  FileSpreadsheet,
  FileText,
  Settings,
  Layers,
  Store,
  Package,
  ShieldCheck,
  LayoutDashboard,
  ArrowRight,
} from 'lucide-react';
import { BRAND_CONFIG } from '@/lib/brand';
import { cn } from '@/lib/utils';

// Architectural Navigation Links matching prompt requirements
const NAV_ITEMS = [
  { label: 'Platform', href: '/how-it-works' },
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'Suppliers', href: '/suppliers' },
  { label: 'About', href: '/about' },
];

export function MarketingNav() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isLoggedIn = status === 'authenticated' && !!session?.user?.id;
  const userRoles: string[] = (session?.user as { roles?: string[] })?.roles || [];
  const hasSupplierRole = userRoles.includes('SUPPLIER');
  const hasBuyerRole = userRoles.includes('BUYER');
  const isSupplier = hasSupplierRole && !hasBuyerRole ? true : (pathname.startsWith('/supplier') ? true : false);
  const isBuyer = hasBuyerRole && !hasSupplierRole ? true : (!pathname.startsWith('/supplier') ? true : false);
  const dashboardHref = pathname.startsWith('/supplier')
    ? '/supplier/dashboard'
    : (hasBuyerRole ? '/buyer/dashboard' : (hasSupplierRole ? '/supplier/dashboard' : '/buyer/dashboard'));
  const displayName = session?.user?.name || session?.user?.email?.split('@')[0] || 'My Account';
  const userEmail = session?.user?.email || '';

  // Track scroll position for transparent navigation transition
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full transition-colors duration-200 font-sans border-b border-[#1E2736] bg-[#111722] text-[#F4EFE6]',
        isScrolled && 'shadow-[0_1px_2px_rgba(38,50,56,0.06)]'
      )}
    >
      {/* Top Utility Datum Line */}
      <div className="hidden lg:block bg-[#0A0E14] border-b border-[#1E2736] text-[11px] font-mono text-[#C4BCB0] py-1.5">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-2 text-[#C8A96E] font-medium tracking-wide">
              <span className="w-1.5 h-1.5 bg-[#C8A96E]" />
              PROVENTA — REAL ESTATE INTELLIGENCE
            </span>
            <span className="text-[#DDE2DB]">|</span>
            <span className="text-[#C4BCB0]">KNOW YOUR PROPERTY. KNOW ITS VALUE.</span>
          </div>
          <div className="flex items-center gap-4 text-[#C4BCB0]">
            <Link href="/buyer/dashboard" className="hover:text-[#C8A96E] transition-colors">
              Buyer Portal
            </Link>
            <span className="text-[#DDE2DB]">•</span>
            <Link href="/supplier/dashboard" className="hover:text-[#C8A96E] transition-colors">
              Supplier Portal
            </Link>
            <span className="text-[#DDE2DB]">•</span>
            <Link href="/how-it-works" className="hover:text-[#C8A96E] transition-colors">
              Verification Desk
            </Link>
          </div>
        </div>
      </div>

      {/* Main Architectural Navigation Bar */}
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex h-16 sm:h-20 items-center justify-between gap-6">
          {/* Brand Wordmark & Monogram */}
          <Link href="/" className="flex items-center gap-3 focus:outline-none group">
            <div className="w-7 h-7 bg-[#C8A96E] text-[#0A0E14] flex items-center justify-center font-mono font-bold text-xs tracking-tight rounded-[3px] group-hover:bg-[#D9BC84] transition-colors">
              P
            </div>
            <div className="flex flex-col">
              <span className="font-sans text-lg sm:text-xl tracking-[0.16em] uppercase font-bold text-[#C8A96E] leading-none">
                {BRAND_CONFIG.name}
              </span>
              <span className="text-[9px] font-mono tracking-widest text-[#C8A96E] font-semibold uppercase">
                Real Estate Intelligence
              </span>
            </div>
          </Link>

          {/* Main Navigation Links */}
          <nav aria-label="Main Navigation" className="hidden lg:flex items-center gap-8">
            {NAV_ITEMS.map((item) => {
              const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={cn(
                    'relative text-xs uppercase tracking-wider font-semibold transition-colors py-2 text-[12px]',
                    isActive
                      ? 'text-[#C8A96E]'
                      : 'text-[#C4BCB0] hover:text-[#F4EFE6]'
                  )}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#C8A96E]" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Action CTAs */}
          <div className="hidden sm:flex items-center gap-4">
            {!isLoggedIn ? (
              <>
                <Link
                  href="/sign-in"
                  className={cn(
                    'relative text-xs uppercase tracking-wider font-semibold transition-colors py-2 font-mono text-[12px]',
                    pathname === '/sign-in' ? 'text-[#C8A96E]' : 'text-[#C4BCB0] hover:text-[#F4EFE6]'
                  )}
                >
                  Login
                </Link>
                <Link
                  href="/sign-up"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#111722] border border-[#1E2736] hover:border-[#C8A96E] text-[#F4EFE6] hover:text-[#C8A96E] font-semibold text-xs tracking-wider uppercase transition-colors rounded-[3px]"
                >
                  Get Started
                </Link>
                <Link
                  href="/rfq/new"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] font-semibold text-xs tracking-wider uppercase transition-colors rounded-[3px]"
                >
                  <span>Start Procuring</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#C8A96E]" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href={dashboardHref}
                  className={cn(
                    'relative text-xs uppercase tracking-wider font-semibold transition-colors py-2 font-mono text-[12px] flex items-center gap-1.5',
                    pathname.startsWith('/buyer/dashboard') || pathname.startsWith('/supplier/dashboard')
                      ? 'text-[#C8A96E]'
                      : 'text-[#C4BCB0] hover:text-[#F4EFE6]'
                  )}
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>Dashboard</span>
                </Link>

                {/* Authenticated Account Menu Dropdown */}
                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen(!accountMenuOpen)}
                    className="flex items-center gap-2 px-3 py-1.5 bg-[#0A0E14] hover:bg-[#111722] border border-[#1E2736] hover:border-[#C8A96E] rounded-[3px] text-xs font-mono text-[#F4EFE6] transition-colors"
                  >
                    <div className="w-5 h-5 rounded-[2px] bg-[#C8A96E] text-[#0A0E14] flex items-center justify-center text-[10px] font-bold">
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                    <span className="max-w-[120px] truncate font-semibold">{displayName}</span>
                    <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 bg-[#111722] text-[#C8A96E] border border-[#1E2736] rounded-[2px]">
                      {isSupplier ? 'Supplier' : 'Buyer'}
                    </span>
                    <ChevronDown className={cn('w-3.5 h-3.5 text-[#C4BCB0] transition-transform', accountMenuOpen && 'rotate-180')} />
                  </button>

                  {accountMenuOpen && (
                    <div className="absolute right-0 mt-2 w-64 bg-[#111722] border border-[#1E2736] rounded-[4px] shadow-[0_8px_20px_rgba(38,50,56,0.1)] py-2 z-50 font-sans text-xs">
                      {/* Identity header */}
                      <div className="px-4 py-2 border-b border-[#1E2736]">
                        <p className="font-semibold text-[#F4EFE6] truncate">{displayName}</p>
                        <p className="font-mono text-[11px] text-[#C4BCB0] truncate">{userEmail}</p>
                      </div>

                      {/* Role-Based Navigation Options */}
                      <div className="py-1">
                        {isBuyer ? (
                          <>
                            <Link
                              href="/settings/business-profile"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F4EFE6] hover:bg-[#161E2B] hover:text-[#C8A96E]"
                            >
                              <User className="w-3.5 h-3.5 text-[#C8A96E]" />
                              <span>My Profile</span>
                            </Link>
                            <Link
                              href="/settings/business-profile"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F4EFE6] hover:bg-[#161E2B] hover:text-[#C8A96E]"
                            >
                              <Building2 className="w-3.5 h-3.5 text-[#C8A96E]" />
                              <span>My Business</span>
                            </Link>
                            <Link
                              href="/buyer/rfqs"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F4EFE6] hover:bg-[#161E2B] hover:text-[#C8A96E]"
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5 text-[#C8A96E]" />
                              <span>My RFQs</span>
                            </Link>
                            <Link
                              href="/buyer/orders"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F4EFE6] hover:bg-[#161E2B] hover:text-[#C8A96E]"
                            >
                              <Package className="w-3.5 h-3.5 text-[#C8A96E]" />
                              <span>Purchase Orders</span>
                            </Link>
                            <Link
                              href="/buyer/payments"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F4EFE6] hover:bg-[#161E2B] hover:text-[#C8A96E]"
                            >
                              <FileText className="w-3.5 h-3.5 text-[#C8A96E]" />
                              <span>Payment Intelligence</span>
                            </Link>
                            <Link
                              href="/settings/business-profile"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F4EFE6] hover:bg-[#161E2B] hover:text-[#C8A96E]"
                            >
                              <Settings className="w-3.5 h-3.5 text-[#C8A96E]" />
                              <span>Account Settings</span>
                            </Link>
                          </>
                        ) : (
                          <>
                            <Link
                              href="/settings/business-profile"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F4EFE6] hover:bg-[#161E2B] hover:text-[#C8A96E]"
                            >
                              <Building2 className="w-3.5 h-3.5 text-[#C8A96E]" />
                              <span>My Business Profile</span>
                            </Link>
                            <Link
                              href="/supplier/catalogue"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F4EFE6] hover:bg-[#161E2B] hover:text-[#C8A96E]"
                            >
                              <Package className="w-3.5 h-3.5 text-[#C8A96E]" />
                              <span>Products &amp; Categories</span>
                            </Link>
                            <Link
                              href="/settings/business-profile?tab=tax"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F4EFE6] hover:bg-[#161E2B] hover:text-[#C8A96E]"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-[#C8A96E]" />
                              <span>Verification Status</span>
                            </Link>
                            <Link
                              href="/supplier/rfqs"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F4EFE6] hover:bg-[#161E2B] hover:text-[#C8A96E]"
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5 text-[#C8A96E]" />
                              <span>Received RFQs</span>
                            </Link>
                            <Link
                              href="/supplier/payments"
                              onClick={() => setAccountMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F4EFE6] hover:bg-[#161E2B] hover:text-[#C8A96E]"
                            >
                              <FileText className="w-3.5 h-3.5 text-[#C8A96E]" />
                              <span>Payment Intelligence</span>
                            </Link>
                          </>
                        )}
                      </div>

                      {/* Sign Out Action */}
                      <div className="pt-1 border-t border-[#1E2736]">
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            signOut({ callbackUrl: '/' });
                          }}
                          className="w-full text-left flex items-center gap-2.5 px-4 py-2 text-[#B44343] hover:bg-[#161E2B] font-semibold"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  href="/rfq/new"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] font-semibold text-xs tracking-wider uppercase transition-colors rounded-[3px]"
                >
                  <span>Start Procuring</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#C8A96E]" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 text-[#F4EFE6] hover:bg-[#161E2B] transition-colors rounded-[3px]"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#111722] border-b border-[#1E2736] px-6 py-6 space-y-4 font-sans shadow-md">
          {isLoggedIn && (
            <div className="p-3 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] space-y-1 mb-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-xs text-[#F4EFE6] truncate">{displayName}</span>
                <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 bg-[#111722] text-[#C8A96E] border border-[#1E2736] rounded-[2px]">
                  {isSupplier ? 'Supplier' : 'Buyer'}
                </span>
              </div>
              <p className="font-mono text-[10px] text-[#C4BCB0] truncate">{userEmail}</p>
            </div>
          )}

          <nav className="flex flex-col space-y-3">
            {NAV_ITEMS.map((item) => {
              const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'text-sm uppercase tracking-wider font-semibold py-1.5 flex items-center justify-between',
                    isActive ? 'text-[#C8A96E]' : 'text-[#C4BCB0] hover:text-[#F4EFE6]'
                  )}
                >
                  <span>{item.label}</span>
                  {isActive && <span className="w-1.5 h-1.5 bg-[#C8A96E]" />}
                </Link>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-[#1E2736] flex flex-col gap-3 font-mono">
            {isLoggedIn ? (
              <>
                <Link
                  href={dashboardHref}
                  onClick={() => setMobileOpen(false)}
                  className="text-center py-2.5 text-xs uppercase tracking-wider font-bold text-[#0A0E14] bg-[#C8A96E] hover:bg-[#D9BC84] rounded-[3px] transition-colors flex items-center justify-center gap-2"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Dashboard</span>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    signOut({ callbackUrl: '/' });
                  }}
                  className="text-center py-2.5 text-xs uppercase tracking-wider font-bold text-[#B44343] border border-[#1E2736] bg-[#111722] rounded-[3px] hover:bg-[#161E2B] transition-colors flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  onClick={() => setMobileOpen(false)}
                  className="text-center py-2.5 text-xs uppercase tracking-wider font-bold text-[#F4EFE6] border border-[#1E2736] bg-[#111722] hover:bg-[#161E2B] rounded-[3px]"
                >
                  Login
                </Link>
                <Link
                  href="/sign-up"
                  onClick={() => setMobileOpen(false)}
                  className="text-center py-2.5 text-xs uppercase tracking-wider font-bold text-[#0A0E14] bg-[#C8A96E] hover:bg-[#D9BC84] rounded-[3px] transition-colors"
                >
                  Get Started
                </Link>
              </>
            )}

            <Link
              href="/rfq/new"
              onClick={() => setMobileOpen(false)}
              className="text-center py-2.5 bg-[#161E2B] border border-[#1E2736] hover:border-[#C8A96E]/55 text-[#F4EFE6] hover:text-[#C8A96E] text-xs uppercase tracking-wider font-bold rounded-[3px] mt-1"
            >
              Start Procuring
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export const PublicNav = MarketingNav;

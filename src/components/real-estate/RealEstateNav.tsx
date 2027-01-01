'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';

const NAV_LINKS = [
  { label: 'PROVENTA PRICE', href: '/price' },
  { label: 'Locations', href: '/location-intelligence' },
  { label: 'Projects', href: '/project-intelligence' },
  { label: 'Investment', href: '/investment-intelligence' },
  { label: 'Research', href: '/reports' },
];

export function RealEstateNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[#1E2736] bg-[#111722] font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        
        {/* Left: Brand Lockup */}
        <Link href="/" className="flex flex-col group py-1">
          <span className="font-sans text-xl sm:text-[22px] font-bold tracking-[0.16em] uppercase text-[#C8A96E] leading-none">
            PROVENTA
          </span>
          <span className="text-[9px] font-mono uppercase tracking-[0.24em] text-[#C8A96E] font-semibold mt-1 leading-none">
            Real Estate Intelligence
          </span>
        </Link>

        {/* Middle: Horizontal Navigation */}
        <nav className="hidden lg:flex items-center gap-8">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-xs font-semibold uppercase tracking-[0.08em] transition-colors relative py-2 ${
                  active
                    ? 'text-[#C8A96E] font-bold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-[#C8A96E]'
                    : 'text-[#C4BCB0] hover:text-[#C8A96E]'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Actions */}
        <div className="hidden sm:flex items-center gap-5">
          <Link
            href="/login"
            className="text-xs font-semibold uppercase tracking-[0.08em] text-[#F4EFE6] hover:text-[#C8A96E] transition-colors py-2"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center h-9 px-4 text-xs font-semibold uppercase tracking-[0.08em] bg-[#C8A96E] text-[#0A0E14] hover:bg-[#D9BC84] rounded-[3px] transition-colors"
          >
            Create account
          </Link>
        </div>

        {/* Mobile Menu Trigger */}
        <div className="flex sm:hidden items-center gap-3">
          <Link
            href="/login"
            className="text-xs font-bold uppercase tracking-wider text-[#F4EFE6]"
          >
            Sign in
          </Link>
          <button
            onClick={() => setOpen(!open)}
            className="p-1.5 text-[#F4EFE6] hover:text-[#C8A96E] focus:outline-hidden"
            aria-label="Toggle navigation menu"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div className="sm:hidden border-t border-[#1E2736] bg-[#111722] px-4 py-5 space-y-4">
          <nav className="flex flex-col space-y-3">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="text-xs font-bold uppercase tracking-wider text-[#F4EFE6] py-1 border-b border-[#1E2736]"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="pt-2 flex flex-col gap-2">
            <Link
              href="/signup"
              onClick={() => setOpen(false)}
              className="w-full text-center py-2.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold uppercase tracking-wider shadow-xs transition-colors"
            >
              Create account
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Button } from '@/components/home/ui/Button';

const NAV_LINKS = [
  { label: 'Services', href: '/services' },
  { label: 'Membership', href: '/membership' },
  { label: 'How It Works', href: '/how-it-works' },
  { label: 'Societies', href: '/societies' },
  { label: 'About', href: '/about' },
];

export function HomeNav() {
  const [open, setOpen] = useState(false);
  return (
    <nav className="sticky top-0 z-50 border-b border-[#1E2736] bg-[#111722]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex h-16 items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5">
          <span className="font-sans text-lg font-bold tracking-[0.14em] uppercase text-[#C8A96E]">PROVENTA</span>
          <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C4BCB0]">Real Estate Intelligence</span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-6">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-xs font-medium text-[#C4BCB0] hover:text-[#C8A96E] transition-colors">
              {link.label}
            </Link>
          ))}
        </div>

        {/* Desktop actions */}
        <div className="hidden md:flex items-center gap-3">
          <Link href="/login" className="text-xs font-semibold text-[#F4EFE6] hover:text-[#C8A96E] transition-colors">Sign In</Link>
          <Link href="/signup" className="inline-flex items-center justify-center h-9 px-4 text-xs font-semibold rounded-[3px] bg-[#C8A96E] text-[#0A0E14] hover:bg-[#D9BC84] transition-colors">Get Started</Link>
        </div>

        {/* Mobile hamburger */}
        <button className="md:hidden p-2 text-[#F4EFE6]" onClick={() => setOpen(!open)} aria-label="Toggle menu">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="md:hidden border-t border-[#1E2736] bg-[#111722] px-6 py-4 flex flex-col gap-4">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-sm font-medium text-[#C4BCB0] hover:text-[#C8A96E]" onClick={() => setOpen(false)}>{link.label}</Link>
          ))}
          <div className="flex flex-col gap-2 pt-2 border-t border-[#1E2736]">
            <Link href="/login" className="text-sm font-medium text-[#F4EFE6]" onClick={() => setOpen(false)}>Sign In</Link>
            <Link href="/signup" className="inline-flex items-center justify-center h-9 px-4 text-xs font-semibold rounded-[3px] bg-[#C8A96E] text-[#0A0E14] hover:bg-[#D9BC84]" onClick={() => setOpen(false)}>Get Started</Link>
          </div>
        </div>
      )}
    </nav>
  );
}

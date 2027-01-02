'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  Wrench, 
  Briefcase, 
  Calendar, 
  IndianRupee, 
  ShieldCheck, 
  User, 
  PhoneCall, 
  ArrowLeft,
  CheckCircle2,
  Clock,
  Sparkles
} from 'lucide-react';
import { homeDataStore } from '@/lib/home/repository';

export default function PartnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const techId = 'tech-elec-01'; // Jignesh Solanki
  const technician = homeDataStore.getTechnicianById(techId);
  const [isAvailable, setIsAvailable] = useState(technician?.isAvailableForDispatch ?? true);

  const navItems = [
    { label: 'Active Workbench', href: '/partner/dashboard', icon: Wrench },
    { label: 'Job Queue', href: '/partner/jobs', icon: Briefcase },
    { label: 'Availability & Schedule', href: '/partner/availability', icon: Calendar },
    { label: 'Earnings & Settlements', href: '/partner/earnings', icon: IndianRupee },
    { label: 'KYC & Profile', href: '/partner/profile', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0E14] text-[#F4EFE6] font-sans antialiased">
      {/* Top Bar with Status & Lead Partner Info */}
      <div className="bg-[#111722] text-[#C4BCB0] text-xs py-2 px-4 sm:px-8 border-b border-[#1E2736]">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-[#C8A96E]">Field Partner:</span>
            <span className="text-[#F4EFE6] font-medium">Jignesh Solanki</span>
            <span className="text-[#C4BCB0]">• Electrical Trade (4.88 · 142 Jobs)</span>
            <span className="text-[#C4BCB0]">• South Bopal Cluster</span>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <button
              onClick={() => setIsAvailable(!isAvailable)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-[3px] border font-semibold transition-colors ${
                isAvailable 
                  ? 'bg-[#28734D]/10 text-[#28734D] border-[#28734D]/25' 
                  : 'bg-[#A66A20]/10 text-[#A66A20] border-[#A66A20]/25'
              }`}
            >
              <span className={`w-2 h-2 rounded-[1px] ${isAvailable ? 'bg-[#28734D]' : 'bg-[#A66A20]'}`}></span>
              <span>{isAvailable ? 'Available for Dispatch' : 'On Leave / Busy'}</span>
            </button>
            <span className="hidden md:inline text-[#C4BCB0]">Partner Desk: <strong className="text-[#F4EFE6] font-mono tabular-nums">+91 79 4900 8820</strong></span>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="bg-[#111722] border-b border-[#1E2736] sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[3px] bg-[#C8A96E] text-[#0A0E14] flex items-center justify-center font-bold text-sm">
                P
              </div>
              <div className="flex flex-col">
                <span className="font-bold tracking-[0.14em] text-base text-[#C8A96E] leading-tight">PROVENTA</span>
                <span className="text-[10px] text-[#C8A96E] uppercase tracking-wider font-semibold">Partner Desk</span>
              </div>
            </Link>

            <Link 
              href="/"
              className="hidden sm:inline-flex items-center gap-1 text-xs text-[#C4BCB0] hover:text-[#C8A96E] font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Website
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/partner/register"
              className="text-xs text-[#C4BCB0] hover:text-[#C8A96E] font-semibold hidden sm:inline"
            >
              Register New Partner
            </Link>
            <Link
              href="/partner/dashboard"
              className="inline-flex items-center gap-1.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-4 py-2 rounded-[3px] transition-colors"
            >
              <Wrench className="w-4 h-4 text-[#C8A96E]" />
              <span>Today&apos;s Jobs</span>
            </Link>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-8 border-t border-[#1E2736] overflow-x-auto scrollbar-none">
          <nav className="flex space-x-1 min-w-max py-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== '/partner/dashboard' && pathname?.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-[3px] transition-colors ${
                    isActive
                      ? 'bg-[#161E2B] text-[#C8A96E] font-semibold border border-[#1E2736]'
                      : 'text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#0A0E14]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-8 py-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1E2736] bg-[#111722] py-6 text-center text-xs text-[#C4BCB0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© {new Date().getFullYear()} PROVENTA Real Estate Intelligence • Field Partner Network</p>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-[#C8A96E] hover:underline">Partner Terms</Link>
            <Link href="/privacy" className="hover:text-[#C8A96E] hover:underline">Privacy</Link>
            <a href="tel:+917949008820" className="text-[#C8A96E] font-semibold flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> Partner Helpline
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

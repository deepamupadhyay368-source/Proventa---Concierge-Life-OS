'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase, Users, FileBarChart, TrendingUp, ArrowLeft, LogOut } from 'lucide-react';
import { signOut } from 'next-auth/react';

const PROF_NAV = [
  { href: '/professional', label: 'Advisory Overview', icon: Briefcase },
  { href: '/professional/clients', label: 'Client Portfolios', icon: Users },
  { href: '/professional/reports', label: 'Institutional Reports', icon: FileBarChart },
  { href: '/professional/market', label: 'Market Analytics', icon: TrendingUp },
];

export default function ProfessionalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] font-sans flex flex-col">
      {/* Top Header */}
      <header className="bg-[#0D131D]/95 backdrop-blur-md border-b border-[#1E2736] sticky top-0 z-40">
        <div className="h-[2px] bg-gradient-to-r from-[#C8A96E] via-[#C8A96E]/40 to-transparent w-full" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-[#111722] border border-[#C8A96E]/60 rounded-[3px] flex flex-col items-center justify-center shrink-0">
                <span className="font-editorial text-base font-semibold text-[#F4EFE6] leading-none">P</span>
                <span className="w-3 h-[1.5px] bg-[#C8A96E] mt-0.5" />
              </div>
              <div className="flex flex-col leading-none">
                <span className="font-editorial text-lg font-normal tracking-[0.2em] text-[#F4EFE6]">
                  PROVENTA
                </span>
                <span className="text-[9px] font-mono tracking-[0.18em] text-[#C8A96E]/85 uppercase mt-0.5">
                  Professional Suite
                </span>
              </div>
            </Link>
            <span className="hidden sm:inline-flex text-[10px] font-mono px-2 py-0.5 bg-[#C8A96E]/10 text-[#C8A96E] border border-[#C8A96E]/35 rounded-[3px] font-semibold uppercase tracking-wider">
              Advisory Desk
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="text-xs font-medium text-[#C4BCB0] hover:text-[#F4EFE6] flex items-center gap-1"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#C8A96E]" />
              <span className="hidden sm:inline">Personal Dashboard</span>
            </Link>

            <button
              onClick={() => signOut({ callbackUrl: '/' })}
              className="px-3 py-1.5 text-xs font-medium text-[#C4BCB0] hover:text-[#F4EFE6] border border-[#1E2736] hover:border-[#C8A96E]/45 hover:bg-[#161E2B] rounded-[3px] transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row gap-8">
        {/* Navigation Sidebar */}
        <aside className="w-full md:w-64 shrink-0 space-y-4">
          <div className="bg-[#111722] border border-[#1E2736] border-t-2 border-t-[#C8A96E] rounded-[4px] p-4 space-y-2">
            <p className="text-xs font-semibold text-[#F4EFE6]">Advisory Firm Profile</p>
            <p className="text-xs text-[#C4BCB0] font-mono">Mehta &amp; Partners Wealth Desk</p>
            <div className="pt-2 border-t border-[#1E2736] text-[11px] text-[#8A8374] font-mono">
              Professional Plan &bull; 150 Asset Limit
            </div>
          </div>

          <nav className="bg-[#0D131D] border border-[#1E2736] rounded-[4px] p-2 space-y-1">
            {PROF_NAV.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-[3px] transition-colors ${
                    active ? 'bg-[#C8A96E] text-[#0A0E14] font-bold' : 'text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#161E2B]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}

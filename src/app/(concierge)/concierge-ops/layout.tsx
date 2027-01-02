'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { Layers, CheckCircle2, ShieldAlert, LogOut, ArrowLeft } from 'lucide-react';

export default function ConciergeOpsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] flex flex-col font-sans">
      {/* Concierge Ops Top Bar */}
      <header className="bg-[#111722] text-[#F4EFE6] px-4 sm:px-6 h-14 flex items-center justify-between border-b border-[#1E2736]">
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-2">
            <span className="font-semibold tracking-tight text-[#C8A96E] text-base">PROVENTA Operations</span>
            <span className="text-[10px] bg-[#161E2B] text-[#C4BCB0] border border-[#1E2736] px-2 py-0.5 rounded-[3px] font-mono">
              Operations Hub
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-2 text-xs">
            <Link
              href="/concierge"
              className="px-3 py-1.5 rounded-[3px] font-semibold bg-[#C8A96E] text-[#0A0E14] hover:bg-[#D9BC84] transition-colors"
            >
              Advisory Portal
            </Link>
            <Link
              href="/concierge-ops/queue"
              className={`px-3 py-1.5 rounded-[3px] font-medium transition-colors ${
                pathname.startsWith('/concierge-ops/queue')
                  ? 'bg-[#161E2B] text-[#C8A96E] border border-[#1E2736]'
                  : 'text-[#C4BCB0] hover:text-[#F4EFE6]'
              }`}
            >
              Legacy Queue
            </Link>
            <Link
              href="/concierge-ops/agents"
              className={`px-3 py-1.5 rounded-[3px] font-medium transition-colors ${
                pathname.startsWith('/concierge-ops/agents')
                  ? 'bg-[#161E2B] text-[#C8A96E] border border-[#1E2736]'
                  : 'text-[#C4BCB0] hover:text-[#F4EFE6]'
              }`}
            >
              Intelligence Agents
            </Link>
            <Link
              href="/admin/overview"
              className="px-3 py-1.5 rounded-[3px] font-medium text-[#C4BCB0] hover:text-[#F4EFE6] transition-colors"
            >
              Admin Panel
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="hidden sm:flex items-center gap-1.5 text-[#28734D] font-medium">
            <span className="w-2 h-2 rounded-[1px] bg-[#28734D]"></span>
            <span>Shift Active (09:00 - 21:00)</span>
          </div>

          <Link
            href="/dashboard"
            className="flex items-center gap-1 text-[#C4BCB0] hover:text-[#C8A96E] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Member View</span>
          </Link>

          <button
            onClick={() => signOut({ callbackUrl: '/' })}
            className="text-[#C4BCB0] hover:text-[#B44343]"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Operations Container */}
      <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
    </div>
  );
}

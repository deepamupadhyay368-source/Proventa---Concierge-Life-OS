'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { Layers, CheckCircle2, ShieldAlert, LogOut, ArrowLeft } from 'lucide-react';

export default function ConciergeOpsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] flex flex-col font-sans">
      {/* Concierge Ops Top Bar */}
      <header className="bg-[#FFFFFF] text-[#263238] px-4 sm:px-6 h-14 flex items-center justify-between border-b border-[#DDE2DB]">
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-2">
            <span className="font-semibold tracking-tight text-[#173C32] text-base">PROVENTA Operations</span>
            <span className="text-[10px] bg-[#EEF0EA] text-[#68736D] border border-[#DDE2DB] px-2 py-0.5 rounded-[3px] font-mono">
              Operations Hub
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-2 text-xs">
            <Link
              href="/concierge"
              className="px-3 py-1.5 rounded-[3px] font-semibold bg-[#173C32] text-white hover:bg-[#102B24] transition-colors"
            >
              Advisory Portal
            </Link>
            <Link
              href="/concierge-ops/queue"
              className={`px-3 py-1.5 rounded-[3px] font-medium transition-colors ${
                pathname.startsWith('/concierge-ops/queue')
                  ? 'bg-[#EEF0EA] text-[#173C32] border border-[#DDE2DB]'
                  : 'text-[#68736D] hover:text-[#263238]'
              }`}
            >
              Legacy Queue
            </Link>
            <Link
              href="/concierge-ops/agents"
              className={`px-3 py-1.5 rounded-[3px] font-medium transition-colors ${
                pathname.startsWith('/concierge-ops/agents')
                  ? 'bg-[#EEF0EA] text-[#173C32] border border-[#DDE2DB]'
                  : 'text-[#68736D] hover:text-[#263238]'
              }`}
            >
              Intelligence Agents
            </Link>
            <Link
              href="/admin/overview"
              className="px-3 py-1.5 rounded-[3px] font-medium text-[#68736D] hover:text-[#263238] transition-colors"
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
            className="flex items-center gap-1 text-[#68736D] hover:text-[#173C32] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Member View</span>
          </Link>

          <button
            onClick={() => signOut({ callbackUrl: '/' })}
            className="text-[#68736D] hover:text-[#B44343]"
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

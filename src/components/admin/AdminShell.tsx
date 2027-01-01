'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { ArrowLeft, Menu, ShieldCheck, X } from 'lucide-react';

const ADMIN_GROUPS = [
  {
    title: 'Intelligence & Research',
    links: [
      { code: '01', label: 'Intelligence Overview', href: '/admin' },
      { code: '02', label: 'Data Coverage & Eligibility', href: '/admin/coverage' },
      { code: '03', label: 'Transaction Evidence', href: '/admin/transactions' },
      { code: '04', label: 'RERA Projects & Devs', href: '/admin/projects' },
      { code: '05', label: 'Discovery Candidates', href: '/admin/research/candidates' },
      { code: '06', label: 'Data Sources & Feeds', href: '/admin/data-sources' },
      { code: '11', label: 'Research Lab (Stage 4E)', href: '/admin/research-lab' },
    ],
  },
  {
    title: 'Valuations & Governance',
    links: [
      { code: '07', label: 'Hedonic Valuations', href: '/admin/valuations' },
      { code: '08', label: 'Property Records', href: '/admin/properties' },
      { code: '09', label: 'User Directory', href: '/admin/users' },
      { code: '10', label: 'Evidence Audit Logs', href: '/admin/audit' },
    ],
  },
];

export function AdminShell({
  children,
}: {
  children: React.ReactNode;
  sessionUser?: unknown;
}) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  const activeLink = ADMIN_GROUPS.flatMap((g) => g.links).find((item) =>
    item.href === '/admin' ? pathname === '/admin' : pathname?.startsWith(item.href),
  );

  const renderSidebarContent = (onNavigate?: () => void) => (
    <>
      <div>
        <div className="h-[2px] bg-gradient-to-r from-[#C8A96E] via-[#C8A96E]/40 to-transparent w-full" />
        <div className="p-5 border-b border-[#1E2736] flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-3 group" onClick={onNavigate}>
            <div className="w-8 h-8 bg-[#111722] border border-[#C8A96E]/60 rounded-[3px] flex flex-col items-center justify-center shrink-0">
              <span className="font-editorial text-base font-semibold text-[#F4EFE6] leading-none">
                P
              </span>
              <span className="w-3 h-[1.5px] bg-[#C8A96E] mt-0.5" />
            </div>
            <div>
              <span className="font-editorial text-lg tracking-[0.2em] text-[#F4EFE6] group-hover:text-[#C8A96E] transition-colors block leading-none">
                PROVENTA
              </span>
              <span className="font-mono text-[9px] uppercase tracking-widest text-[#C8A96E] block mt-1 font-medium">
                Admin Console
              </span>
            </div>
          </Link>
          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              className="lg:hidden p-1.5 text-[#C4BCB0] hover:text-[#F4EFE6] border border-[#1E2736] rounded-[4px]"
              aria-label="Close admin navigation"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="py-4 space-y-5" aria-label="Admin navigation">
          {ADMIN_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-5 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#C8A96E]">
                {group.title}
              </div>
              {group.links.map((item) => {
                const active =
                  item.href === '/admin'
                    ? pathname === '/admin'
                    : pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      'flex items-center justify-between px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.06em] border-l-[3px] transition-colors',
                      active
                        ? 'border-l-[#C8A96E] bg-[#C8A96E]/10 text-[#F4EFE6] font-bold'
                        : 'border-l-transparent text-[#C4BCB0] hover:bg-[#161E2B]/60 hover:text-[#F4EFE6]',
                    )}
                  >
                    <span className="truncate">
                      {item.code} &mdash; {item.label}
                    </span>
                    <span className={active ? 'text-[#C8A96E]' : 'text-[#2B3648]'}>&rarr;</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className="p-4 m-4 rounded-[4px] border border-[#1E2736] bg-[#111722] space-y-2">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-1.5 text-xs font-semibold text-[#C8A96E] hover:underline font-mono"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Customer Dashboard</span>
        </Link>
        <div className="text-[10px] text-[#8A8374] font-mono">
          Environment: Operations Workspace
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#0A0E14] text-[#F4EFE6]">
      {/* Desktop Operations Rail */}
      <aside className="hidden lg:flex lg:w-72 shrink-0 bg-[#0D131D] text-[#F4EFE6] border-r border-[#1E2736] flex-col justify-between">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Admin Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
        >
          <aside className="w-72 max-w-[85vw] bg-[#0D131D] text-[#F4EFE6] border-r border-[#1E2736] h-full flex flex-col justify-between overflow-y-auto">
            {renderSidebarContent(() => setMobileNavOpen(false))}
          </aside>
          <div className="flex-1" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Main Content Area with Persistent Admin Header */}
      <div className="flex-1 min-w-0 flex flex-col bg-[#0A0E14]">
        <div className="bg-[#0D131D] border-b border-[#1E2736] px-4 sm:px-6 lg:px-10 h-14 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2 text-xs font-mono min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="lg:hidden p-1.5 -ml-1 text-[#F4EFE6] hover:bg-[#161E2B] border border-[#1E2736] rounded-[4px] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96E]"
              aria-expanded={mobileNavOpen}
              aria-label="Toggle admin navigation"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <ShieldCheck className="w-4 h-4 text-[#C8A96E] shrink-0" />
            <span className="text-[#8A8374] uppercase tracking-wider hidden sm:inline whitespace-nowrap">
              Admin Console
            </span>
            <span className="text-[#2B3648] hidden sm:inline">/</span>
            <span className="font-semibold text-[#F4EFE6] truncate">
              {activeLink ? `${activeLink.code} ${activeLink.label}` : 'Operations'}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-[11px] font-mono shrink-0">
            <Link href="/admin/research-lab" className="text-[#C8A96E] hover:underline font-semibold whitespace-nowrap">
              Research Lab
            </Link>
            <span className="text-[#2B3648]">|</span>
            <Link href="/admin/audit" className="text-[#C4BCB0] hover:text-[#F4EFE6] whitespace-nowrap">
              Audit Trail
            </Link>
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-6 md:p-8 lg:p-10 min-w-0 max-w-7xl w-full">
          {children}
        </main>
      </div>
    </div>
  );
}

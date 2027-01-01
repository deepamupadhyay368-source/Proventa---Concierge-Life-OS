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
        <div className="h-1 bg-[#173C32] w-full" />
        <div className="p-5 border-b border-[#DDE2DB] flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-3" onClick={onNavigate}>
            <div className="w-8 h-8 bg-[#173C32] rounded-[3px] flex flex-col items-center justify-center shrink-0">
              <span className="text-[11px] font-bold tracking-tight text-white leading-none">
                PV
              </span>
              <span className="w-3.5 h-[2px] bg-[#B59A70] mt-0.5" />
            </div>
            <div>
              <span className="font-sans text-base font-bold tracking-[0.18em] text-[#173C32] block leading-none">
                PROVENTA
              </span>
              <span className="font-mono text-[9px] uppercase tracking-widest text-[#B59A70] block mt-1 font-semibold">
                Real Estate Administration
              </span>
            </div>
          </Link>
          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              className="lg:hidden p-1.5 text-[#68736D] hover:text-[#263238] border border-[#DDE2DB] rounded-[var(--radius)]"
              aria-label="Close admin navigation"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="py-4 space-y-5" aria-label="Admin navigation">
          {ADMIN_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-5 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#B59A70]">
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
                      'flex items-center justify-between px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.08em] border-l-[3px] transition-colors',
                      active
                        ? 'border-l-[#173C32] bg-[#EEF0EA] text-[#173C32] font-bold'
                        : 'border-l-transparent text-[#68736D] hover:bg-[#F7F7F2] hover:text-[#263238]',
                    )}
                  >
                    <span className="truncate">
                      {item.code} &mdash; {item.label}
                    </span>
                    <span className={active ? 'text-[#173C32]' : 'text-[#DDE2DB]'}>&rarr;</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className="p-4 m-4 rounded-[4px] border border-[#DDE2DB] bg-[#F7F7F2] space-y-2">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-1.5 text-xs font-semibold text-[#173C32] hover:underline font-mono"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Customer Dashboard</span>
        </Link>
        <div className="text-[10px] text-[#68736D] font-mono">
          Environment: Operations Workspace
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F7F2] text-[#263238]">
      {/* Desktop Operations Rail */}
      <aside className="hidden lg:flex lg:w-72 shrink-0 bg-[#FFFFFF] text-[#263238] border-r border-[#DDE2DB] flex-col justify-between">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Admin Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
        >
          <aside className="w-72 max-w-[85vw] bg-[#FFFFFF] text-[#263238] border-r border-[#DDE2DB] h-full flex flex-col justify-between overflow-y-auto">
            {renderSidebarContent(() => setMobileNavOpen(false))}
          </aside>
          <div className="flex-1" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Main Content Area with Persistent Admin Header */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="bg-[#FFFFFF] border-b border-[#DDE2DB] px-4 sm:px-6 lg:px-10 h-14 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2 text-xs font-mono min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="lg:hidden p-1.5 -ml-1 text-[#263238] hover:bg-[#F7F7F2] border border-[#DDE2DB] rounded-[var(--radius)] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)]"
              aria-expanded={mobileNavOpen}
              aria-label="Toggle admin navigation"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <ShieldCheck className="w-4 h-4 text-[#173C32] shrink-0" />
            <span className="text-[#68736D] uppercase tracking-wider hidden sm:inline whitespace-nowrap">
              Admin Console
            </span>
            <span className="text-[#DDE2DB] hidden sm:inline">/</span>
            <span className="font-semibold text-[#263238] truncate">
              {activeLink ? `${activeLink.code} ${activeLink.label}` : 'Operations'}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-[11px] font-mono shrink-0">
            <Link href="/admin/research-lab" className="text-[#173C32] hover:underline font-semibold whitespace-nowrap">
              Research Lab
            </Link>
            <span className="text-[#DDE2DB]">|</span>
            <Link href="/admin/audit" className="text-[#68736D] hover:text-[#263238] whitespace-nowrap">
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

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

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
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  const activeLink = ADMIN_GROUPS.flatMap((g) => g.links).find((item) =>
    item.href === '/admin' ? pathname === '/admin' : pathname?.startsWith(item.href),
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F7F2] text-[#263238]">
      {/* Left Operations Rail */}
      <aside className="w-full lg:w-72 shrink-0 bg-[#FFFFFF] text-[#263238] border-b lg:border-b-0 lg:border-r border-[#DDE2DB] flex flex-col justify-between">
        <div>
          <div className="h-1 bg-[#173C32] w-full" />
          <div className="p-5 border-b border-[#DDE2DB]">
            <Link href="/" className="flex items-center gap-3">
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
          </div>

          <nav className="py-4 space-y-5">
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
            className="flex items-center gap-1.5 text-xs font-semibold text-[#173C32] hover:underline font-mono"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Customer Dashboard</span>
          </Link>
          <div className="text-[10px] text-[#68736D] font-mono">
            Environment: Operations Workspace
          </div>
        </div>
      </aside>

      {/* Main Content Area with Persistent Admin Header */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="bg-[#FFFFFF] border-b border-[#DDE2DB] px-4 sm:px-6 lg:px-10 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-mono">
            <ShieldCheck className="w-4 h-4 text-[#173C32]" />
            <span className="text-[#68736D] uppercase tracking-wider">Admin Console</span>
            <span className="text-[#DDE2DB]">/</span>
            <span className="font-semibold text-[#263238]">
              {activeLink ? `${activeLink.code} ${activeLink.label}` : 'Operations'}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-[11px] font-mono">
            <Link href="/admin/research-lab" className="text-[#173C32] hover:underline font-semibold">
              Research Lab
            </Link>
            <span className="text-[#DDE2DB]">|</span>
            <Link href="/admin/audit" className="text-[#68736D] hover:text-[#263238]">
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

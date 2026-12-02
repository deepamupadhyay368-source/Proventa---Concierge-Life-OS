'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { ShieldCheck, Database, Building, FileText, Users, CreditCard, Activity, ArrowLeft } from 'lucide-react';

const ADMIN_REAL_ESTATE_LINKS = [
  { code: '01', label: 'Intelligence Overview', href: '/admin' },
  { code: '02', label: 'Data Coverage & Eligibility', href: '/admin/coverage' },
  { code: '03', label: 'Transaction Evidence', href: '/admin/transactions' },
  { code: '04', label: 'RERA Projects & Devs', href: '/admin/projects' },
  { code: '05', label: 'Discovery Candidates', href: '/admin/research/candidates' },
  { code: '06', label: 'Data Sources & Feeds', href: '/admin/data-sources' },
  { code: '07', label: 'Hedonic Valuations', href: '/admin/valuations' },
  { code: '08', label: 'Property Records', href: '/admin/properties' },
  { code: '09', label: 'User Directory', href: '/admin/users' },
  { code: '10', label: 'Evidence Audit Logs', href: '/admin/audit' },
  { code: '11', label: 'Research Lab (Stage 4E)', href: '/admin/research-lab' },
];

export function AdminShell({
  children,
  sessionUser,
}: {
  children: React.ReactNode;
  sessionUser?: unknown;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F7F2] text-[#263238]">
      {/* Left Operations Rail */}
      <aside className="w-full lg:w-72 shrink-0 bg-[#FFFFFF] text-[#263238] border-b lg:border-b-0 lg:border-r border-[#DDE2DB] flex flex-col justify-between">
        <div>
          <div className="p-5 border-b border-[#DDE2DB] flex items-center justify-between">
            <Link href="/" className="block">
              <span className="font-sans text-lg font-bold tracking-[0.16em] text-[#173C32] block">
                PROVENTA
              </span>
              <span className="font-mono text-[9px] uppercase tracking-widest text-[#B59A70] block mt-0.5 font-semibold">
                Real Estate Administration
              </span>
            </Link>
          </div>

          <nav className="divide-y divide-[#DDE2DB]">
            {ADMIN_REAL_ESTATE_LINKS.map((item) => {
              const active =
                item.href === '/admin'
                  ? pathname === '/admin'
                  : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center justify-between px-5 py-3 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors',
                    active
                      ? 'bg-[#173C32] text-white font-semibold'
                      : 'text-[#68736D] hover:bg-[#EEF0EA] hover:text-[#263238]',
                  )}
                >
                  <span>
                    {item.code} — {item.label}
                  </span>
                  <span className={active ? 'text-[#B59A70]' : 'text-[#68736D]'}>→</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#DDE2DB] space-y-2 bg-[#F7F7F2]/50">
          <Link
            href="/dashboard"
            className="flex items-center gap-1.5 text-xs text-[#68736D] hover:text-[#173C32] font-mono"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Customer Dashboard</span>
          </Link>
          <div className="text-[10px] text-[#68736D] font-mono">
            Environment: Operations Workspace
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-4 sm:p-6 md:p-10 min-w-0 max-w-7xl">{children}</main>
    </div>
  );
}

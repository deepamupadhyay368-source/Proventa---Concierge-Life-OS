'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  Inbox,
  LayoutDashboard,
  Users,
  UserCheck,
  Bell,
  Clock,
  ShieldAlert,
  LogOut,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Search,
  Sparkles,
  Headphones,
  CheckCircle2,
  Menu,
  X,
} from 'lucide-react';

export default function ConciergePortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [queueMetrics, setQueueMetrics] = useState<{
    unassigned: number;
    escalated: number;
    myTasks: number;
    dueSoon: number;
  }>({ unassigned: 0, escalated: 0, myTasks: 0, dueSoon: 0 });

  const userRoles: string[] = currentUser?.roles || [];
  const primaryRole = userRoles[0] || 'CONCIERGE';
  const displayName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Operator';

  const isSeniorOrManager = userRoles.some((r: string) =>
    ['FOUNDER', 'SUPER_ADMIN', 'ADMIN', 'CONCIERGE_MANAGER', 'SENIOR_CONCIERGE'].includes(r)
  );

  useEffect(() => {
    async function loadSession() {
      try {
        const res = await fetch('/api/auth/session');
        if (res.ok) {
          const s = await res.json();
          if (s?.user) setCurrentUser(s.user);
        }
      } catch (e) {}
    }
    loadSession();
  }, []);

  useEffect(() => {
    async function fetchMetrics() {
      try {
        const res = await fetch('/api/concierge/tasks?filter=all');
        if (res.ok) {
          const data = await res.json();
          if (data.metrics) {
            setQueueMetrics({
              unassigned: data.metrics.unassigned || 0,
              escalated: data.metrics.escalated || 0,
              myTasks: data.metrics.myTasks || 0,
              dueSoon: data.metrics.slaUrgent || 0,
            });
          }
        }
      } catch (err) {
        // silent fail in nav
      }
    }
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 30000);
    return () => clearInterval(interval);
  }, []);

  const navigation = [
    { name: 'Dashboard', href: '/concierge', icon: LayoutDashboard, exact: true },
    {
      name: 'Operations Queue',
      href: '/concierge/tasks',
      icon: Inbox,
      badge: queueMetrics.unassigned > 0 ? queueMetrics.unassigned : undefined,
      badgeColor: 'bg-[#A66A20]/15 text-[#A66A20] border-[#A66A20]/30',
    },
    {
      name: 'My Active Tasks',
      href: '/concierge/tasks?filter=my_tasks',
      icon: Headphones,
      badge: queueMetrics.myTasks > 0 ? queueMetrics.myTasks : undefined,
      badgeColor: 'bg-[#28734D]/15 text-[#28734D] border-[#28734D]/30',
    },
    { name: 'Private Clients', href: '/concierge/customers', icon: Users },
    ...(isSeniorOrManager
      ? [
          {
            name: 'Team & Reassignment',
            href: '/concierge/team',
            icon: UserCheck,
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] flex flex-col font-sans selection:bg-[#173C32] selection:text-white">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-[#FFFFFF] border-b border-[#DDE2DB] px-4 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-4 lg:gap-8">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 text-[#68736D] hover:text-[#263238] rounded-[3px] hover:bg-[#EEF0EA]"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link href="/concierge" className="flex items-center gap-3 group">
            <div className="w-8 h-8 rounded-[3px] bg-[#173C32] flex items-center justify-center text-white font-bold text-sm">
              P
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold tracking-[0.12em] text-sm text-[#173C32]">
                  PROVENTA
                </span>
                <span className="text-[10px] uppercase tracking-widest font-mono bg-[#EEF0EA] text-[#68736D] border border-[#DDE2DB] px-1.5 py-0.5 rounded-[3px]">
                  Operations OS
                </span>
              </div>
            </div>
          </Link>

          {/* Shift status badge */}
          <div className="hidden md:flex items-center gap-2 bg-[#F7F7F2] border border-[#DDE2DB] px-3 py-1 rounded-[3px] text-xs text-[#263238]">
            <span className="inline-flex rounded-[1px] h-2 w-2 bg-[#28734D]"></span>
            <span className="font-medium text-[#263238]">Live Shift (IST)</span>
            <span className="text-[#68736D] font-mono text-[11px]">• 09:00 - 21:00</span>
          </div>
        </div>

        {/* Right Header actions */}
        <div className="flex items-center gap-3">
          {queueMetrics.escalated > 0 && (
            <Link
              href="/concierge/tasks?filter=escalated"
              className="flex items-center gap-1.5 bg-[#B44343]/10 text-[#B44343] border border-[#B44343]/30 px-2.5 py-1 rounded-[3px] text-xs hover:bg-[#B44343]/15 transition-colors"
              title="Escalated Tasks Needing Attention"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-[#B44343]" />
              <span className="font-semibold">{queueMetrics.escalated} Escalated</span>
            </Link>
          )}

          {/* User badge */}
          <div className="flex items-center gap-2 pl-2 border-l border-[#DDE2DB]">
            <Link
              href="/concierge/profile"
              className="flex items-center gap-2.5 p-1 rounded-[3px] hover:bg-[#EEF0EA] transition-colors"
            >
              <div className="w-8 h-8 rounded-[3px] bg-[#173C32] text-white flex items-center justify-center text-xs font-semibold">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <div className="hidden md:block text-left text-xs">
                <div className="font-medium text-[#263238] leading-tight">{displayName}</div>
                <div className="text-[10px] font-mono text-[#68736D]">{primaryRole.replace(/_/g, ' ')}</div>
              </div>
            </Link>

            <button
              onClick={async () => {
                try {
                  await fetch('/api/concierge/auth/sign-out', { method: 'POST' });
                } catch {}
                window.location.href = '/concierge/sign-in';
              }}
              className="p-1.5 text-[#68736D] hover:text-[#B44343] hover:bg-[#EEF0EA] rounded-[3px] transition-colors cursor-pointer"
              title="Sign Out of Concierge Desk"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Shell: Sidebar + Content */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-[1600px] w-full mx-auto">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex flex-col w-64 bg-[#FFFFFF] border-r border-[#DDE2DB] p-4 space-y-6">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#68736D] px-3 pb-2">
              Operations Workspace
            </div>
            <nav className="space-y-1">
              {navigation.map((item) => {
                const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-[3px] text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#173C32] text-white font-semibold'
                        : 'text-[#68736D] hover:text-[#263238] hover:bg-[#EEF0EA]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className={`h-4 w-4 ${isActive ? 'text-[#B59A70]' : 'text-[#68736D]'}`} />
                      <span>{item.name}</span>
                    </div>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-[3px] border ${
                          isActive ? 'bg-white/15 text-[#263238] border-white/25' : (item.badgeColor || 'bg-[#EEF0EA] text-[#263238] border-[#DDE2DB]')
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Quick Filters / Shortcuts */}
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#68736D] px-3 pb-2">
              Execution Shortcuts
            </div>
            <div className="space-y-1 text-xs">
              <Link
                href="/concierge/tasks?filter=ready_to_execute"
                className="flex items-center justify-between px-3 py-2 text-[#68736D] hover:text-[#263238] hover:bg-[#EEF0EA] rounded-[3px] transition-colors"
              >
                <span>Ready to Execute</span>
                <span className="text-[10px] font-mono text-[#28734D]">Approved</span>
              </Link>
              <Link
                href="/concierge/tasks?filter=waiting_provider"
                className="flex items-center justify-between px-3 py-2 text-[#68736D] hover:text-[#263238] hover:bg-[#EEF0EA] rounded-[3px] transition-colors"
              >
                <span>Awaiting Provider</span>
                <span className="text-[10px] font-mono text-[#173C32]">Pending</span>
              </Link>
              <Link
                href="/concierge/tasks?filter=waiting_customer"
                className="flex items-center justify-between px-3 py-2 text-[#68736D] hover:text-[#263238] hover:bg-[#EEF0EA] rounded-[3px] transition-colors"
              >
                <span>Needs Member Info</span>
                <span className="text-[10px] font-mono text-[#A66A20]">Action</span>
              </Link>
            </div>
          </div>

          {/* Zero-Fabrication Directive Card */}
          <div className="mt-auto p-3.5 bg-[#F7F7F2] border border-[#DDE2DB] rounded-[4px] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#173C32]">
              <ShieldCheck className="h-4 w-4 text-[#B59A70]" />
              <span>Zero-Fabrication Policy</span>
            </div>
            <p className="text-[11px] text-[#68736D] leading-relaxed">
              Every booking reference must be obtained directly from verified venue or service desks. Synthetic IDs are strictly prohibited.
            </p>
          </div>
        </aside>

        {/* Mobile menu dropdown */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#FFFFFF] border-b border-[#DDE2DB] p-4 space-y-2">
            {navigation.map((item) => {
              const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3 py-2 rounded-[3px] text-sm ${
                    isActive ? 'bg-[#173C32] text-white font-semibold' : 'text-[#263238] hover:bg-[#EEF0EA]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    <span>{item.name}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="text-xs font-mono px-2 py-0.5 rounded-[3px] bg-[#EEF0EA] text-[#263238]">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        )}

        {/* Main Work Area */}
        <main className="flex-1 p-4 lg:p-8 min-w-0">{children}</main>
      </div>
    </div>
  );
}

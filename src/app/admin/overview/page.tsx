import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/session';
import { Users, Inbox, CalendarCheck, Star, Shield, Store, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import {
  ExecutiveBanner,
  InstitutionalCard,
  InstitutionalCardHeader,
  MetricDisplay,
  StatusBadge,
} from '@/components/ui/institutional';

export default async function AdminOverviewPage() {
  await requireAdmin();

  const [
    totalWaitlist,
    invitedWaitlist,
    totalCustomers,
    totalRequests,
    activeRequests,
    totalBookings,
    totalProviders,
    recentAudit,
    feedbacks,
  ] = await Promise.all([
    db.earlyAccessRegistration.count(),
    db.earlyAccessRegistration.count({ where: { status: 'INVITED' } }),
    db.customerProfile.count(),
    db.conciergeRequest.count(),
    db.conciergeRequest.count({ where: { status: { notIn: ['COMPLETED', 'CANCELLED'] } } }),
    db.booking.count({ where: { status: 'CONFIRMED' } }),
    db.provider.count({ where: { status: 'ACTIVE' } }),
    db.auditLog.findMany({ take: 6, orderBy: { createdAt: 'desc' } }),
    db.feedback.findMany({ select: { rating: true } }),
  ]);

  const avgRating = feedbacks.length > 0
    ? (feedbacks.reduce((acc, f) => acc + f.rating, 0) / feedbacks.length).toFixed(1)
    : '5.0';

  const stats = [
    { label: 'Cohort 1 Registrations', value: totalWaitlist, sub: `${invitedWaitlist} invited`, icon: Users, href: '/admin/wave1' },
    { label: 'Active Customers', value: totalCustomers, sub: 'Cohort 1 members', icon: Users, href: '/admin/wave1' },
    { label: 'Active Requests', value: activeRequests, sub: `${totalRequests} all-time`, icon: Inbox, href: '/admin/requests' },
    { label: 'Confirmed Bookings', value: totalBookings, sub: 'Verified reservations', icon: CalendarCheck, href: '/admin/requests' },
    { label: 'Active Providers', value: totalProviders, sub: 'Verified partner network', icon: Store, href: '/admin/providers' },
    { label: 'Average CSAT', value: `${avgRating} ★`, sub: `${feedbacks.length} reviews`, icon: Star, href: '/admin/overview' },
  ];

  return (
    <div className="space-y-6">
      <ExecutiveBanner
        eyebrow="Operations Governance"
        title="Operations Command Center"
        description="Live operational metrics across members, concierges, service requests, verified partner bookings, and audit trails."
        badges={<StatusBadge tone="accent">Admin RBAC Active</StatusBadge>}
      />

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Link key={s.label} href={s.href} className="group block">
              <MetricDisplay
                label={s.label}
                value={s.value}
                subtext={s.sub}
                accent="forest"
                className="h-full group-hover:border-[#173C32] transition-colors"
                badge={
                  <div className="flex items-center gap-1 text-[#173C32]">
                    <Icon className="h-3.5 w-3.5" />
                    <ArrowUpRight className="h-3 w-3 text-[#68736D]" />
                  </div>
                }
              />
            </Link>
          );
        })}
      </div>

      {/* Recent Security & Audit Ledger */}
      <InstitutionalCard className="overflow-hidden border-t-2 border-t-[#173C32]">
        <InstitutionalCardHeader className="bg-[#F7F7F2]/60">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#173C32]" />
            <h2 className="text-xs font-mono font-bold text-[#263238] uppercase tracking-wider">Recent System Audit Log</h2>
          </div>
          <Link href="/admin/audit" className="text-xs text-[#173C32] hover:underline font-semibold font-mono">
            View full audit trail &rarr;
          </Link>
        </InstitutionalCardHeader>

        <div className="divide-y divide-[#DDE2DB] text-xs px-5">
          {recentAudit.map((log) => (
            <div key={log.id} className="py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <StatusBadge tone="neutral">{log.action}</StatusBadge>
                <span className="text-[#263238] truncate">{log.resourceType || 'System'}</span>
              </div>
              <span className="text-[#68736D] text-[11px] font-mono shrink-0">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </InstitutionalCard>
    </div>
  );
}

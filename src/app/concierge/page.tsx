'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Inbox,
  Clock,
  AlertTriangle,
  CheckCircle2,
  PhoneCall,
  ArrowRight,
  ShieldAlert,
  Sparkles,
  Zap,
  Calendar,
  Layers,
  User,
  RefreshCw,
  Search,
} from 'lucide-react';

export default function ConciergeDashboardPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    tasks: any[];
    metrics: any;
    currentOperator: string;
  } | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const firstName = currentUser?.name ? currentUser.name.split(' ')[0] : currentUser?.email?.split('@')[0] || 'Operator';

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  async function loadData() {
    try {
      setLoading(true);
      const res = await fetch('/api/concierge/tasks?filter=all');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err) {
      console.error('Failed to load concierge dashboard data', err);
    } finally {
      setLoading(false);
    }
  }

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
    loadData();
    const interval = setInterval(loadData, 20000);
    return () => clearInterval(interval);
  }, []);

  async function handleClaim(taskId: string) {
    try {
      setClaimingId(taskId);
      const res = await fetch('/api/concierge/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CLAIM',
          taskId,
        }),
      });
      if (res.ok) {
        await loadData();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to claim task');
      }
    } catch (e) {
      alert('Network error while claiming task');
    } finally {
      setClaimingId(null);
    }
  }

  const metrics = data?.metrics || {
    total: 0,
    unassigned: 0,
    myTasks: 0,
    inProgress: 0,
    waitingCustomer: 0,
    waitingProvider: 0,
    escalated: 0,
    slaUrgent: 0,
    slaOverdue: 0,
  };

  const tasksNeedingAction = (data?.tasks || []).filter(
    (t: any) =>
      t.status === 'NEEDS_HUMAN' ||
      t.status === 'APPROVED' ||
      t.status === 'EXECUTING' ||
      t.isEscalated ||
      t.slaStatus === 'URGENT' ||
      t.slaStatus === 'OVERDUE'
  );

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#111722] border border-[#1E2736] p-6 rounded-2xl shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[#A66A20] font-mono text-xs tracking-wider uppercase font-semibold">
              Live Operations Control
            </span>
            <span className="text-[#C4BCB0]">•</span>
            <span className="text-xs text-[#C4BCB0]">Shift Active</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-[#F4EFE6]">
            {getGreeting()}, <span className="text-[#A66A20]">{firstName}</span>.
          </h1>
          <p className="text-sm text-[#C4BCB0]">
            Welcome to the Proventa Human Concierge Workspace. You have{' '}
            <strong className="text-[#F4EFE6]">{metrics.myTasks} tasks</strong> assigned to you and{' '}
            <strong className="text-[#A66A20]">{metrics.unassigned} unassigned</strong> in the operations queue.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 text-xs font-medium text-[#F4EFE6] hover:text-[#C8A96E] bg-[#161E2B] hover:bg-[#DDE2DB] px-3.5 py-2 rounded-lg border border-[#1E2736] transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Queue</span>
          </button>
          <Link
            href="/concierge/tasks"
            className="flex items-center gap-2 text-xs font-semibold text-neutral-950 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 px-4 py-2 rounded-lg shadow-md shadow-sm transition-all"
          >
            <Inbox className="h-4 w-4" />
            <span>Open Queue</span>
          </Link>
        </div>
      </div>

      {/* SLA Alert Banner if urgent/overdue */}
      {(metrics.slaUrgent > 0 || metrics.slaOverdue > 0 || metrics.escalated > 0) && (
        <div className="bg-[#B44343]/10 border border-[#B44343]/25 rounded-xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#B44343]/10 text-[#B44343]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#B44343]">Attention Required: Active Operational Pressure</div>
              <div className="text-xs text-[#B44343]/80">
                {metrics.slaOverdue > 0 && `${metrics.slaOverdue} Overdue SLA • `}
                {metrics.slaUrgent > 0 && `${metrics.slaUrgent} SLA Due Soon • `}
                {metrics.escalated > 0 && `${metrics.escalated} Escalated by Lead`}
              </div>
            </div>
          </div>
          <Link
            href="/concierge/tasks?filter=escalated"
            className="text-xs font-semibold text-[#B44343] hover:text-[#C8A96E] bg-[#B44343]/10 px-3 py-1.5 rounded-lg border border-[#B44343]/30 transition-colors whitespace-nowrap"
          >
            Resolve Urgent
          </Link>
        </div>
      )}

      {/* Metric Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Link
          href="/concierge/tasks?filter=my_tasks"
          className="bg-[#111722] border border-[#1E2736] hover:border-[#C8A96E]/35 p-4 rounded-xl space-y-2 transition-all group"
        >
          <div className="flex items-center justify-between text-[#C4BCB0]">
            <span className="text-xs font-medium">My Active Tasks</span>
            <div className="p-1.5 rounded-md bg-[#161E2B] group-hover:bg-[#C8A96E]/15 group-hover:text-[#A66A20] transition-colors">
              <Zap className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#F4EFE6] group-hover:text-[#A66A20] font-mono transition-colors">
            {metrics.myTasks}
          </div>
          <div className="text-[11px] text-[#C4BCB0]">Directly assigned to you</div>
        </Link>

        <Link
          href="/concierge/tasks?filter=unassigned"
          className="bg-[#111722] border border-[#1E2736] hover:border-[#C8A96E]/35 p-4 rounded-xl space-y-2 transition-all group"
        >
          <div className="flex items-center justify-between text-[#C4BCB0]">
            <span className="text-xs font-medium">Unassigned Queue</span>
            <div className="p-1.5 rounded-md bg-[#161E2B] group-hover:bg-[#C8A96E]/15 group-hover:text-[#A66A20] transition-colors">
              <Inbox className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#A66A20] font-mono">{metrics.unassigned}</div>
          <div className="text-[11px] text-[#C4BCB0]">Awaiting operator claim</div>
        </Link>

        <Link
          href="/concierge/tasks?filter=waiting_provider"
          className="bg-[#111722] border border-[#1E2736] hover:border-[#C8A96E]/35 p-4 rounded-xl space-y-2 transition-all group"
        >
          <div className="flex items-center justify-between text-[#C4BCB0]">
            <span className="text-xs font-medium">Awaiting Provider</span>
            <div className="p-1.5 rounded-md bg-[#161E2B] group-hover:bg-[#C8A96E]/15 group-hover:text-[#A66A20] transition-colors">
              <PhoneCall className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#C8A96E] font-mono">{metrics.waitingProvider}</div>
          <div className="text-[11px] text-[#C4BCB0]">Called / desk verifying</div>
        </Link>

        <Link
          href="/concierge/tasks?filter=ready_to_execute"
          className="bg-[#111722] border border-[#1E2736] hover:border-[#C8A96E]/35 p-4 rounded-xl space-y-2 transition-all group"
        >
          <div className="flex items-center justify-between text-[#C4BCB0]">
            <span className="text-xs font-medium">Approved by Member</span>
            <div className="p-1.5 rounded-md bg-[#161E2B] group-hover:bg-[#C8A96E]/15 group-hover:text-[#A66A20] transition-colors">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#28734D] font-mono">{metrics.readyToExecute || 0}</div>
          <div className="text-[11px] text-[#C4BCB0]">Ready for provider booking</div>
        </Link>
      </div>

      {/* Priority Action Tasks Table */}
      <div className="bg-[#111722] border border-[#1E2736] rounded-2xl overflow-hidden shadow-lg">
        <div className="p-5 border-b border-[#1E2736] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#F4EFE6]">High Priority Tasks Needing Action</h2>
            <p className="text-xs text-[#C4BCB0] mt-0.5">
              Tasks requiring human execution, provider calls, or VIP offline coordination
            </p>
          </div>
          <Link
            href="/concierge/tasks"
            className="text-xs font-medium text-[#A66A20] hover:text-[#A66A20] flex items-center gap-1"
          >
            <span>View All Tasks</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {loading && !data ? (
          <div className="p-12 text-center text-[#C4BCB0] text-sm">Loading operations queue...</div>
        ) : tasksNeedingAction.length === 0 ? (
          <div className="p-12 text-center text-[#C4BCB0] space-y-2">
            <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
            <div className="font-medium text-sm text-[#F4EFE6]">Queue is clear!</div>
            <p className="text-xs text-[#C4BCB0]">No urgent tasks currently awaiting human intervention.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0A0E14] text-[#C4BCB0] font-mono uppercase text-[10px] tracking-wider border-b border-[#1E2736]">
                <tr>
                  <th className="py-3 px-4">Task ID & Member</th>
                  <th className="py-3 px-4">Category & Request</th>
                  <th className="py-3 px-4">Priority & SLA</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Assigned To</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE2DB] text-[#F4EFE6]">
                {tasksNeedingAction.slice(0, 8).map((task: any) => {
                  const isClaimedByMe = task.isClaimedByMe;
                  const isUnassigned = !task.assignedOperator;
                  const isUrgent = task.priority === 'CRITICAL' || task.priority === 'URGENT';

                  return (
                    <tr key={task.id} className="hover:bg-[#161E2B] transition-colors">
                      <td className="py-3.5 px-4 font-mono">
                        <div className="font-semibold text-[#F4EFE6]">{task.publicId}</div>
                        <div className="text-[#C4BCB0] font-sans text-[11px] mt-0.5">{task.customerName}</div>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="font-medium text-[#F4EFE6]">{task.category}</div>
                        <div className="text-[#C4BCB0] truncate text-[11px] mt-0.5">{task.originalRequest}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium ${
                              isUrgent
                                ? 'bg-rose-500/20 text-[#B44343] border border-rose-500/30'
                                : 'bg-[#161E2B] text-[#F4EFE6] border border-[#1E2736]'
                            }`}
                          >
                            {task.priority}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                              task.slaStatus === 'OVERDUE'
                                ? 'bg-rose-500/20 text-[#B44343]'
                                : task.slaStatus === 'URGENT'
                                ? 'bg-[#C8A96E]/15 text-[#A66A20]'
                                : 'text-[#C4BCB0]'
                            }`}
                          >
                            {task.slaStatus}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-[#161E2B] text-[#F4EFE6] border border-[#1E2736]">
                          {task.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-[11px] ${
                            isUnassigned ? 'text-[#A66A20]/90 italic font-mono' : 'text-[#F4EFE6]'
                          }`}
                        >
                          {task.assignedOperator || 'Unassigned'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {isUnassigned ? (
                            <button
                              onClick={() => handleClaim(task.id)}
                              disabled={claimingId === task.id}
                              className="px-2.5 py-1 text-[11px] font-semibold text-neutral-950 bg-amber-400 hover:bg-amber-300 rounded shadow transition-colors"
                            >
                              {claimingId === task.id ? 'Claiming...' : 'Claim'}
                            </button>
                          ) : null}
                          <Link
                            href={`/concierge/tasks/${task.id}`}
                            className="px-2.5 py-1 text-[11px] font-medium text-[#F4EFE6] hover:text-[#C8A96E] bg-[#161E2B] hover:bg-[#DDE2DB] border border-[#1E2736] rounded transition-colors"
                          >
                            Workspace
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

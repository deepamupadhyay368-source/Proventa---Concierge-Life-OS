'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Filter,
  RefreshCw,
  Phone,
  User,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  ArrowUpRight,
  ShieldCheck,
  Building,
  Layers,
  PhoneCall,
  SlidersHorizontal,
} from 'lucide-react';
import { ConciergeOperatorWorkspace } from './ConciergeOperatorWorkspace';

interface TaskCard {
  id: string;
  publicId: string;
  category: string;
  intent: string;
  originalRequest: string;
  priority: string;
  status: string;
  isEscalated: boolean;
  executionMethod: string;
  executionTier?: 'AUTOMATED' | 'ASSISTED' | 'HUMAN';
  executionReason?: string | null;
  providerStatus?: string | null;
  preparedContext?: any;
  assignedAgent: string;
  assignedOperator: string | null;
  vendorName: string | null;
  budgetAmount: number | null;
  budgetCurrency: string;
  externalReferenceId: string | null;
  failedReason: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerPlan?: string;
  customerMembershipStatus?: string;
  isFreeRequest?: boolean;
  queue: string;
  waitingMinutes: number;
  latestEvent: {
    id: string;
    eventType: string;
    actorRole: string;
    message: string;
    createdAt: string;
  } | null;
}

export function ConciergeInbox() {
  const [tasks, setTasks] = useState<TaskCard[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({
    all: 0,
    new: 0,
    in_progress: 0,
    waiting_customer: 0,
    waiting_provider: 0,
    awaiting_approval: 0,
    ready_to_execute: 0,
    completed: 0,
    escalated: 0,
  });
  const [activeTab, setActiveTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [assignedFilter, setAssignedFilter] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'priority'>('newest');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskCard | null>(null);

  const fetchQueue = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch('/api/admin/concierge/queue');
      if (res.ok) {
        const data = await res.json();
        setTasks(data.tasks || []);
        if (data.counts) setCounts(data.counts);
      }
    } catch (e) {
      console.error('[ConciergeInbox] Polling failed:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchQueue();
    // Auto-refresh polling every 12 seconds
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchQueue();
      }
    }, 12000);
    return () => clearInterval(interval);
  }, []);

  // Filter & Sort tasks
  const filteredTasks = tasks
    .filter((t) => {
      if (activeTab !== 'all' && t.queue !== activeTab) return false;
      if (categoryFilter && t.category.toLowerCase() !== categoryFilter.toLowerCase()) return false;
      if (priorityFilter && t.priority !== priorityFilter) return false;
      if (assignedFilter === 'assigned' && !t.assignedOperator) return false;
      if (assignedFilter === 'unassigned' && t.assignedOperator) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.publicId.toLowerCase().includes(q) ||
          t.intent.toLowerCase().includes(q) ||
          t.originalRequest.toLowerCase().includes(q) ||
          t.customerName.toLowerCase().includes(q) ||
          t.customerPhone.toLowerCase().includes(q) ||
          t.customerEmail.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy === 'priority') {
        const pOrder: Record<string, number> = { URGENT: 4, HIGH: 3, NORMAL: 2, LOW: 1 };
        return (pOrder[b.priority] || 0) - (pOrder[a.priority] || 0);
      }
      return 0;
    });

  const queueTabs = [
    { id: 'all', label: 'All Requests', count: counts.all },
    { id: 'new', label: 'New', count: counts.new },
    { id: 'in_progress', label: 'In Progress', count: counts.in_progress },
    { id: 'waiting_customer', label: 'Waiting for Customer', count: counts.waiting_customer },
    { id: 'waiting_provider', label: 'Waiting for Provider', count: counts.waiting_provider },
    { id: 'awaiting_approval', label: 'Awaiting Approval', count: counts.awaiting_approval },
    { id: 'ready_to_execute', label: 'Ready to Execute', count: counts.ready_to_execute },
    { id: 'completed', label: 'Completed', count: counts.completed },
    { id: 'escalated', label: 'Escalated', count: counts.escalated },
  ];

  return (
    <div className="space-y-6">
      {/* Header with Title & Auto-Refresh Status */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#E1E5E8] pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest bg-[#F1F3F5] text-[#1F2933] px-2.5 py-0.5 rounded border border-[#E1E5E8]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Concierge Terminal
            </span>
            <span className="text-xs text-[#66717C] font-mono">
              Auto-refreshing every 12s
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-medium text-[#1F2933] mt-2">
            Founder &amp; Concierge Work Queue
          </h1>
          <p className="text-xs text-[#66717C] mt-1 max-w-2xl">
            Unified operational inbox for member requests, phone booking dispatches, client approvals, and vendor executions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchQueue(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#111722] border border-[#E1E5E8] hover:bg-[#161E2B] text-xs font-mono text-[#1F2933] transition-all disabled:opacity-50 shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Queue'}</span>
          </button>
        </div>
      </div>

      {/* Queue Tabs */}
      <div className="flex items-center gap-1.5 border-b border-[#E1E5E8] pb-2 overflow-x-auto">
        {queueTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-[#1F2933] text-white border border-[#1F2933] shadow-xs'
                  : 'text-[#66717C] hover:text-[#1F2933] hover:bg-[#F1F3F5]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  isActive
                    ? 'bg-[#303942] text-white'
                    : tab.count > 0
                    ? 'bg-[#E5E9ED] text-[#1F2933]'
                    : 'bg-[#F1F3F5] text-[#A7B0B8]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter and Search Toolbar */}
      <div className="p-3.5 rounded-xl bg-[#111722] border border-[#E1E5E8] flex flex-col md:flex-row items-center justify-between gap-3 text-xs font-mono shadow-xs">
        <div className="relative w-full md:w-80">
          <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-[#A7B0B8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks, client name, phone..."
            className="w-full bg-[#0A0E14] border border-[#E1E5E8] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#1F2933] placeholder-[#A7B0B8] outline-none focus:border-[#1F2933] focus:bg-[#111722]"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-[#0A0E14] border border-[#E1E5E8] text-[#1F2933] rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-[#1F2933]"
          >
            <option value="">All Categories</option>
            <option value="dining">Dining</option>
            <option value="travel">Travel &amp; Flights</option>
            <option value="hotels">Stays &amp; Hotels</option>
            <option value="transport">Mobility &amp; Chauffeur</option>
            <option value="gifts">Gifts &amp; Shopping</option>
            <option value="events">Events &amp; Access</option>
            <option value="bespoke">Bespoke Requests</option>
          </select>

          {/* Priority Filter */}
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-[#0A0E14] border border-[#E1E5E8] text-[#1F2933] rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-[#1F2933]"
          >
            <option value="">All Priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="NORMAL">Normal</option>
            <option value="LOW">Low</option>
          </select>

          {/* Assigned Filter */}
          <select
            value={assignedFilter}
            onChange={(e) => setAssignedFilter(e.target.value as any)}
            className="bg-[#0A0E14] border border-[#E1E5E8] text-[#1F2933] rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-[#1F2933]"
          >
            <option value="all">All Ownership</option>
            <option value="unassigned">Unassigned</option>
            <option value="assigned">Assigned</option>
          </select>

          {/* Sort By */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-[#0A0E14] border border-[#E1E5E8] text-[#1F2933] rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-[#1F2933]"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="priority">Priority First</option>
          </select>
        </div>
      </div>

      {/* Task Queue List */}
      {loading ? (
        <div className="p-12 text-center rounded-2xl bg-[#111722] border border-[#E1E5E8] text-xs font-mono text-[#66717C]">
          Loading concierge work queue...
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#111722] border border-[#E1E5E8] space-y-2">
          <CheckCircle2 className="w-8 h-8 text-[#A7B0B8] mx-auto" />
          <div className="text-sm font-medium text-[#1F2933]">No requests in this queue</div>
          <p className="text-xs text-[#66717C] max-w-sm mx-auto">
            All member mandates in this operational section are currently fulfilled or awaiting new dispatches.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTasks.map((t) => (
            <div
              key={t.id}
              onClick={() => setSelectedTask(t)}
              className="p-5 rounded-2xl bg-[#111722] border border-[#E1E5E8] hover:border-[#1F2933] transition-all cursor-pointer space-y-3.5 group relative shadow-xs"
            >
              {/* Card Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-xs text-[#1F2933]">#{t.publicId}</span>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#F1F3F5] text-[#1F2933] border border-[#E1E5E8]">
                    {t.category}
                  </span>
                  {t.isFreeRequest ? (
                    <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded font-bold bg-[#F1F3F5] text-[#1F2933] border border-[#E1E5E8]">
                      FREE REQUEST
                    </span>
                  ) : t.customerMembershipStatus === 'ACTIVE' ? (
                    <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded font-bold bg-emerald-950/40 text-emerald-300 border border-emerald-700/50">
                      {t.customerPlan || 'MEMBER'}
                    </span>
                  ) : null}
                  {t.priority === 'URGENT' && (
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-rose-950/40 text-rose-300 border border-rose-700/50">
                      URGENT
                    </span>
                  )}
                  {t.executionTier && (
                    <span
                      title={t.executionReason || undefined}
                      className={`text-[9px] font-mono uppercase px-2 py-0.5 rounded font-medium border ${
                        t.executionTier === 'AUTOMATED'
                          ? 'bg-emerald-950/40 text-emerald-300 border-emerald-700/50'
                          : t.executionTier === 'ASSISTED'
                          ? 'bg-[#C8A96E]/10 text-[#C8A96E] border-[#C8A96E]/35'
                          : 'bg-[#F1F3F5] text-[#1F2933] border-[#E1E5E8]'
                      }`}
                    >
                      {t.executionTier}
                    </span>
                  )}
                </div>

                <span className={`text-[10px] font-mono px-2.5 py-0.5 rounded font-semibold ${
                  t.status === 'CONFIRMED' || t.status === 'COMPLETED'
                    ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-700/50'
                    : t.status === 'NEEDS_HUMAN' || t.isEscalated
                    ? 'bg-[#C8A96E]/15 text-[#C8A96E] border border-[#C8A96E]/35'
                    : t.status === 'AWAITING_APPROVAL'
                    ? 'bg-amber-950/40 text-amber-300 border border-amber-700/50'
                    : 'bg-[#F1F3F5] text-[#1F2933] border border-[#E1E5E8]'
                }`}>
                  {t.status}
                </span>
              </div>

              {/* Mandate Description */}
              <div className="space-y-1">
                <h4 className="text-sm font-medium text-[#1F2933] group-hover:text-[#1F2933] transition-colors line-clamp-1">
                  {t.intent || t.originalRequest}
                </h4>
                <p className="text-xs text-[#66717C] line-clamp-2 leading-relaxed">{t.originalRequest}</p>
              </div>

              {/* Member & Wait Details */}
              <div className="p-3 rounded-xl bg-[#0A0E14] border border-[#E1E5E8] flex items-center justify-between text-xs font-mono">
                <div className="flex items-center gap-2 text-[#1F2933]">
                  <User className="w-3.5 h-3.5 text-[#66717C]" />
                  <span>{t.customerName}</span>
                </div>
                <div className="flex items-center gap-2 text-[#66717C]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{t.waitingMinutes}m waiting</span>
                </div>
              </div>

              {/* Latest Event Note */}
              {t.latestEvent && (
                <div className="text-[11px] font-mono text-[#66717C] line-clamp-1 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A7B0B8]" />
                  <span>{t.latestEvent.message}</span>
                </div>
              )}

              {/* Card Footer Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-[#E1E5E8] text-xs font-mono">
                <span className="text-[#66717C]">
                  {t.assignedOperator ? `Operator: ${t.assignedOperator}` : 'Unassigned'}
                </span>
                <span className="text-[#1F2933] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform font-medium">
                  <span>Open Workspace</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Slide-over Operator Workspace */}
      {selectedTask && (
        <ConciergeOperatorWorkspace
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onRefresh={() => {
            fetchQueue();
            // Re-sync selected task
            setSelectedTask((prev) => (prev ? { ...prev, updatedAt: new Date().toISOString() } : null));
          }}
        />
      )}
    </div>
  );
}

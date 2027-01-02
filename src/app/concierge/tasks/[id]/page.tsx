'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Phone,
  Mail,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Sparkles,
  MessageSquare,
  FileText,
  User,
  CheckCircle2,
  AlertTriangle,
  Send,
  Lock,
  ChevronRight,
  Copy,
  RefreshCw,
  Building,
  Tag,
  DollarSign,
  Info,
} from 'lucide-react';

export default function TaskWorkspacePage() {
  const params = useParams();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const taskId = params.id as string;

  const [workspace, setWorkspace] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    async function loadSession() {
      try {
        const res = await fetch('/api/concierge/auth/session');
        if (res.ok) {
          const s = await res.json();
          if (s?.user) {
            setCurrentUser(s.user);
            return;
          }
        }
        const authRes = await fetch('/api/auth/session');
        if (authRes.ok) {
          const s = await authRes.json();
          if (s?.user) setCurrentUser(s.user);
        }
      } catch (e) {}
    }
    loadSession();
  }, []);

  // Modals & Panels
  const [activeTab, setActiveTab] = useState<'workspace' | 'notes' | 'comms' | 'copilot' | 'timeline'>('workspace');
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [reqInfoModalOpen, setReqInfoModalOpen] = useState(false);
  const [sendMsgModalOpen, setSendMsgModalOpen] = useState(false);
  const [logContactModalOpen, setLogContactModalOpen] = useState(false);
  const [escalateModalOpen, setEscalateModalOpen] = useState(false);

  // Forms
  const [newNote, setNewNote] = useState('');
  const [customerMessage, setCustomerMessage] = useState('');
  const [infoQuestion, setInfoQuestion] = useState('');
  const [escalationReason, setEscalationReason] = useState('');

  // Provider Confirmation Form
  const [confirmationRef, setConfirmationRef] = useState('');
  const [hostName, setHostName] = useState('');
  const [finalAmount, setFinalAmount] = useState('');
  const [confirmationNotes, setConfirmationNotes] = useState('');

  // Provider Contact Log Form
  const [personContacted, setPersonContacted] = useState('');
  const [contactMethod, setContactMethod] = useState('PHONE');
  const [providerResponse, setProviderResponse] = useState('');
  const [quotedAmount, setQuotedAmount] = useState('');

  // Copilot State
  const [copilotPrompt, setCopilotPrompt] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotResult, setCopilotResult] = useState<string | null>(null);

  const userRoles: string[] = currentUser?.roles || [];

  async function loadWorkspace() {
    try {
      setLoading(true);
      const res = await fetch(`/api/concierge/tasks/${taskId}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to load task workspace');
      }
      const data = await res.json();
      setWorkspace(data.workspace);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (taskId) loadWorkspace();
  }, [taskId]);

  async function handleAction(action: string, payload: any = {}) {
    try {
      setActionLoading(true);
      const res = await fetch('/api/concierge/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, taskId, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || `Failed to execute ${action}`);
        return false;
      }
      await loadWorkspace();
      return true;
    } catch (e) {
      alert('Network error during operation');
      return false;
    } finally {
      setActionLoading(false);
    }
  }

  async function runCopilot(action: string, parameters?: any) {
    try {
      setCopilotLoading(true);
      setActiveTab('copilot');
      const res = await fetch('/api/concierge/ai-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          taskId,
          parameters: parameters || {
            venueName: workspace?.providerContact?.name || workspace?.brief?.approvedOptionTitle,
            partySize: workspace?.brief?.partySize,
            targetTime: workspace?.brief?.targetDateTime,
          },
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setCopilotResult(data.result);
      } else {
        alert(data.error || 'Copilot query failed');
      }
    } catch (e) {
      alert('Copilot network error');
    } finally {
      setCopilotLoading(false);
    }
  }

  if (loading && !workspace) {
    return (
      <div className="p-16 text-center space-y-3">
        <RefreshCw className="h-8 w-8 animate-spin text-amber-500 mx-auto" />
        <div className="text-sm font-medium text-[#F4EFE6]">Loading Human Concierge Workspace...</div>
      </div>
    );
  }

  if (error || !workspace) {
    return (
      <div className="p-8 max-w-xl mx-auto bg-[#111722] border border-[#1E2736] rounded-2xl text-center space-y-4">
        <AlertTriangle className="h-10 w-10 text-rose-500 mx-auto" />
        <div className="text-base font-bold text-[#F4EFE6]">Workspace Error</div>
        <p className="text-xs text-[#C4BCB0]">{error || 'Task not found'}</p>
        <Link
          href="/concierge/tasks"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#161E2B] hover:bg-[#DDE2DB] text-xs font-semibold text-[#F4EFE6] border border-[#1E2736] rounded-lg"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return to Queue</span>
        </Link>
      </div>
    );
  }

  const { customer, brief, providerContact, approvalHistory, internalNotes, events, communications } = workspace;
  const isClaimedByMe = workspace.assignedOperator === (currentUser?.name || currentUser?.email);
  const isUnassigned = !workspace.assignedOperator;

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Task Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#111722] border border-[#1E2736] p-5 rounded-2xl shadow-xl">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <Link
              href="/concierge/tasks"
              className="p-1.5 text-[#C4BCB0] hover:text-[#C8A96E] rounded-md hover:bg-[#161E2B] transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <span className="font-mono text-sm font-bold text-[#F4EFE6]">{workspace.publicId}</span>
            <span className="text-neutral-600">•</span>
            <span className="text-xs font-medium text-[#A66A20]">{workspace.category}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-medium ${
                workspace.status === 'APPROVED'
                  ? 'bg-emerald-500/20 text-[#28734D] border border-emerald-500/30'
                  : workspace.status === 'EXECUTING'
                  ? 'bg-[#161E2B] text-[#C8A96E] border border-[#1E2736]'
                  : workspace.status === 'NEEDS_INFORMATION'
                  ? 'bg-[#C8A96E]/15 text-[#A66A20] border border-[#C8A96E]/35'
                  : 'bg-[#161E2B] text-[#F4EFE6] border border-[#1E2736]'
              }`}
            >
              {workspace.status}
            </span>
            {workspace.isEscalated && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/20 text-[#B44343] border border-rose-500/40 animate-pulse">
                ESCALATED
              </span>
            )}
          </div>
          <h1 className="text-lg lg:text-xl font-bold text-[#F4EFE6]">{workspace.originalRequest}</h1>
        </div>

        {/* Action Header Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {isUnassigned ? (
            <button
              onClick={() => handleAction('CLAIM')}
              disabled={actionLoading}
              className="px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-bold rounded-lg shadow-lg shadow-sm transition-all"
            >
              Claim Task
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-[#0A0E14] border border-[#1E2736] px-3 py-1.5 rounded-lg text-xs">
              <span className="text-[#C4BCB0]">Operator:</span>
              <span className="font-semibold text-[#F4EFE6]">{workspace.assignedOperator}</span>
              {isClaimedByMe && <span className="text-[10px] font-mono text-[#28734D]">(You)</span>}
            </div>
          )}

          {workspace.status === 'APPROVED' && (
            <button
              onClick={() => handleAction('START_WORK')}
              disabled={actionLoading}
              className="px-3.5 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold rounded-lg shadow transition-colors"
            >
              Start Execution
            </button>
          )}

          <button
            onClick={() => setConfirmModalOpen(true)}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow transition-colors flex items-center gap-1.5"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Confirm Provider Booking</span>
          </button>

          <button
            onClick={() => setEscalateModalOpen(true)}
            className="px-3 py-2 bg-[#161E2B] hover:bg-[#B44343]/10 hover:text-[#B44343] text-[#C4BCB0] text-xs font-medium border border-[#1E2736] rounded-lg transition-colors"
          >
            Escalate
          </button>
        </div>
      </div>

      {/* Main Grid: 2 Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols wide) - Operational Workspace */}
        <div className="lg:col-span-2 space-y-6">
          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-[#1E2736] pb-2">
            <button
              onClick={() => setActiveTab('workspace')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'workspace'
                  ? 'bg-[#C8A96E]/15 text-[#A66A20] border border-[#C8A96E]/35'
                  : 'text-[#C4BCB0] hover:text-[#C8A96E]'
              }`}
            >
              Execution Overview
            </button>
            <button
              onClick={() => setActiveTab('notes')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                activeTab === 'notes'
                  ? 'bg-[#C8A96E]/15 text-[#A66A20] border border-[#C8A96E]/35'
                  : 'text-[#C4BCB0] hover:text-[#C8A96E]'
              }`}
            >
              <Lock className="h-3 w-3" />
              <span>Internal Notes ({internalNotes?.length || 0})</span>
            </button>
            <button
              onClick={() => setActiveTab('comms')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                activeTab === 'comms'
                  ? 'bg-[#C8A96E]/15 text-[#A66A20] border border-[#C8A96E]/35'
                  : 'text-[#C4BCB0] hover:text-[#C8A96E]'
              }`}
            >
              <MessageSquare className="h-3 w-3" />
              <span>Member Comms ({communications?.length || 0})</span>
            </button>
            <button
              onClick={() => setActiveTab('copilot')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                activeTab === 'copilot'
                  ? 'bg-[#C8A96E]/15 text-[#A66A20] border border-[#C8A96E]/35'
                  : 'text-[#C4BCB0] hover:text-[#C8A96E]'
              }`}
            >
              <Sparkles className="h-3 w-3 text-[#A66A20]" />
              <span>AI Copilot</span>
            </button>
            <button
              onClick={() => setActiveTab('timeline')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'timeline'
                  ? 'bg-[#C8A96E]/15 text-[#A66A20] border border-[#C8A96E]/35'
                  : 'text-[#C4BCB0] hover:text-[#C8A96E]'
              }`}
            >
              Audit Timeline
            </button>
          </div>

          {/* TAB 1: WORKSPACE / EXECUTION OVERVIEW */}
          {activeTab === 'workspace' && (
            <div className="space-y-6">
              {/* Required Action Directive Banner */}
              {workspace.mandate?.requiredAction && (
                <div className="bg-gradient-to-r from-amber-950/40 via-neutral-900 to-neutral-900 border border-[#C8A96E]/35 rounded-2xl p-5 space-y-3 shadow-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-[#C8A96E]/15 text-[#A66A20] border border-[#C8A96E]/35 flex items-center justify-center font-bold text-xs">
                        ⚡
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-[#F4EFE6] tracking-wide uppercase font-mono">
                          Operator Directive: {workspace.mandate.requiredAction.title}
                        </h3>
                        <p className="text-xs text-amber-200/90">{workspace.mandate.requiredAction.summary}</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#C8A96E]/15 text-[#A66A20] border border-[#C8A96E]/35 uppercase font-semibold">
                      Action Required
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2 text-xs">
                    <div className="p-2.5 bg-[#0A0E14] rounded-xl border border-[#1E2736] space-y-1">
                      <div className="text-[10px] font-mono text-[#C4BCB0] font-semibold uppercase">Step 1: Contact Provider</div>
                      <div className="text-[#F4EFE6] text-[11px] leading-relaxed">{workspace.mandate.requiredAction.step1}</div>
                    </div>
                    <div className="p-2.5 bg-[#0A0E14] rounded-xl border border-[#1E2736] space-y-1">
                      <div className="text-[10px] font-mono text-[#C4BCB0] font-semibold uppercase">Step 2: State Mandate & Lock</div>
                      <div className="text-[#F4EFE6] text-[11px] leading-relaxed">{workspace.mandate.requiredAction.step2}</div>
                    </div>
                    <div className="p-2.5 bg-[#0A0E14] rounded-xl border border-[#1E2736] space-y-1">
                      <div className="text-[10px] font-mono text-[#C4BCB0] font-semibold uppercase">Step 3: Record Real Ref</div>
                      <div className="text-[#F4EFE6] text-[11px] leading-relaxed">{workspace.mandate.requiredAction.step3}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* AI Context Handoff Summary Card */}
              {workspace.aiHandoffSummary && (
                <div className="bg-[#141210] border border-[#8a7053]/50 rounded-2xl p-5 space-y-3 shadow-xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#A66A20]" />
                      <h3 className="text-sm font-bold text-amber-200 tracking-wide uppercase font-mono">
                        AI Context Handoff Summary
                      </h3>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#C8A96E]/15 text-[#A66A20] border border-[#C8A96E]/35 uppercase font-semibold">
                      Hybrid AI + Human Desk
                    </span>
                  </div>
                  <pre className="p-3.5 bg-black/60 rounded-xl border border-[#1E2736] text-xs font-mono text-[#F4EFE6] whitespace-pre-wrap leading-relaxed">
                    {workspace.aiHandoffSummary}
                  </pre>
                </div>
              )}

              {/* Customer Mandate & Operational Constraints Matrix */}
              <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                    <h3 className="text-sm font-semibold text-[#F4EFE6]">Complete Customer Mandate & Constraints</h3>
                  </div>
                  <span className="text-[10px] font-mono uppercase bg-[#161E2B] text-[#F4EFE6] border border-[#1E2736] px-2 py-0.5 rounded">
                    Zero Interpretation Required
                  </span>
                </div>

                <div className="p-3.5 bg-[#0A0E14] rounded-xl border border-[#1E2736] space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#C4BCB0] font-semibold">
                    Original Customer Request
                  </div>
                  <div className="text-sm text-[#F4EFE6] font-medium leading-relaxed">
                    "{workspace.originalRequest}"
                  </div>
                </div>

                {/* Constraints Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 bg-[#0A0E14] rounded-xl border border-[#1E2736] space-y-1">
                    <div className="text-[#C4BCB0] font-mono text-[10px] uppercase">Target Schedule</div>
                    <div className="text-[#F4EFE6] font-bold">
                      {workspace.mandate?.constraints?.targetDateTime || brief?.targetDateTime || 'Requested Date/Time'}
                    </div>
                  </div>

                  <div className="p-3 bg-[#0A0E14] rounded-xl border border-[#1E2736] space-y-1">
                    <div className="text-[#C4BCB0] font-mono text-[10px] uppercase">Party / Guest Count</div>
                    <div className="text-[#F4EFE6] font-bold">
                      {workspace.mandate?.constraints?.partySize || brief?.partySize || 2} Guests
                    </div>
                  </div>

                  <div className="p-3 bg-[#0A0E14] rounded-xl border border-[#1E2736] space-y-1">
                    <div className="text-[#C4BCB0] font-mono text-[10px] uppercase">Seating Preference</div>
                    <div className="text-[#F4EFE6] font-bold truncate">
                      {workspace.mandate?.constraints?.seatingPreference || 'Quiet / Prime Table'}
                    </div>
                  </div>

                  <div className="p-3 bg-[#0A0E14] rounded-xl border border-[#1E2736] space-y-1">
                    <div className="text-[#C4BCB0] font-mono text-[10px] uppercase">Payment Status</div>
                    <div className="flex items-center gap-1.5 font-mono font-bold">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] ${
                        workspace.mandate?.payment?.isPrePaid || workspace.mandate?.payment?.status === 'CAPTURED'
                          ? 'bg-emerald-500/20 text-[#28734D] border border-emerald-500/30'
                          : 'bg-[#C8A96E]/15 text-[#A66A20] border border-[#C8A96E]/35'
                      }`}>
                        {workspace.mandate?.payment?.status || 'CAPTURED'}
                      </span>
                      <span className="text-[#F4EFE6] text-[11px]">
                        {workspace.mandate?.payment?.amountFormatted || `₹${workspace.budgetAmount || 0}`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Dietary & Special Notes if any */}
                {workspace.mandate?.constraints?.dietaryRestrictions && workspace.mandate.constraints.dietaryRestrictions.length > 0 && (
                  <div className="p-3 bg-[#B44343]/10 border border-[#B44343]/25 rounded-xl flex items-center gap-2 text-xs text-[#B44343]">
                    <ShieldAlert className="h-4 w-4 text-[#B44343] shrink-0" />
                    <div>
                      <strong className="font-semibold">Dietary Restrictions: </strong>
                      <span>{workspace.mandate.constraints.dietaryRestrictions.join(', ')}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Approved Option Card (Target of Execution) */}
              <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                    <h3 className="text-sm font-semibold text-[#F4EFE6]">Customer-Approved Target Option</h3>
                  </div>
                  <span className="text-[10px] font-mono uppercase bg-emerald-500/10 text-[#28734D] border border-emerald-500/20 px-2 py-0.5 rounded">
                    Execution Mandate
                  </span>
                </div>

                {approvalHistory?.approvedOption ? (
                  <div className="bg-[#0A0E14] border border-[#1E2736] p-4 rounded-xl space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-base font-bold text-[#F4EFE6]">
                          {approvalHistory.approvedOption.title || approvalHistory.approvedOption.name}
                        </div>
                        <div className="text-xs text-[#A66A20] font-medium mt-0.5">
                          Provider: {approvalHistory.approvedOption.provider || approvalHistory.approvedOption.providerName || 'Curated Partner'}
                        </div>
                      </div>
                      {approvalHistory.approvedOption.price && (
                        <div className="text-right">
                          <div className="text-sm font-mono font-bold text-[#F4EFE6]">
                            ₹{approvalHistory.approvedOption.price}
                          </div>
                          <div className="text-[10px] text-[#C4BCB0]">Approved budget</div>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-[#F4EFE6] leading-relaxed">
                      {approvalHistory.approvedOption.description}
                    </p>
                  </div>
                ) : (
                  <div className="p-4 bg-[#0A0E14] rounded-xl text-xs text-[#C4BCB0]">
                    Task is in intake/research phase. No specific option approved yet. Proceed with standard intake protocols.
                  </div>
                )}

                {/* Quick Action Button Strip */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1E2736]">
                  <button
                    onClick={() => setLogContactModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#161E2B] hover:bg-[#DDE2DB] text-[#F4EFE6] text-xs font-medium rounded-lg border border-[#1E2736] transition-colors"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#A66A20]" />
                    <span>Log Provider Call</span>
                  </button>
                  <button
                    onClick={() => handleAction('AWAITING_PROVIDER')}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#161E2B] hover:bg-[#DDE2DB] text-[#F4EFE6] text-xs font-medium rounded-lg border border-[#1E2736] transition-colors"
                  >
                    <Clock className="h-3.5 w-3.5 text-[#C8A96E]" />
                    <span>Mark Awaiting Desk</span>
                  </button>
                  <button
                    onClick={() => setReqInfoModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#161E2B] hover:bg-[#DDE2DB] text-[#F4EFE6] text-xs font-medium rounded-lg border border-[#1E2736] transition-colors"
                  >
                    <Info className="h-3.5 w-3.5 text-[#A66A20]" />
                    <span>Request Member Info</span>
                  </button>
                  <button
                    onClick={() => setSendMsgModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#161E2B] hover:bg-[#DDE2DB] text-[#F4EFE6] text-xs font-medium rounded-lg border border-[#1E2736] transition-colors"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-[#28734D]" />
                    <span>Message Member</span>
                  </button>
                </div>
              </div>

              {/* Pre-Call Brief & Context */}
              <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#F4EFE6] flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#A66A20]" />
                    <span>AI Pre-Call Concierge Brief</span>
                  </h3>
                  <button
                    onClick={() => runCopilot('SUMMARIZE_TASK')}
                    className="text-[11px] text-[#A66A20] hover:text-[#A66A20] font-medium"
                  >
                    Re-Analyze
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-3 bg-[#0A0E14] rounded-xl border border-[#1E2736] space-y-1">
                    <div className="text-[#C4BCB0] font-mono text-[10px] uppercase">Reason for Human Desk</div>
                    <div className="text-[#F4EFE6] font-medium">{brief?.handoffReason || 'Direct venue verification required'}</div>
                  </div>
                  <div className="p-3 bg-[#0A0E14] rounded-xl border border-[#1E2736] space-y-1">
                    <div className="text-[#C4BCB0] font-mono text-[10px] uppercase">Recommended Action</div>
                    <div className="text-[#F4EFE6] font-medium">{brief?.recommendedNextAction || 'Call provider reservations'}</div>
                  </div>
                </div>

                {brief?.callScriptDraft && (
                  <div className="p-4 bg-[#0A0E14] rounded-xl border border-[#1E2736] space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-[#A66A20]">Suggested Phone Call Script</div>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(brief.callScriptDraft);
                          alert('Script copied to clipboard');
                        }}
                        className="text-[11px] text-[#C4BCB0] hover:text-[#C8A96E] flex items-center gap-1"
                      >
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </button>
                    </div>
                    <p className="text-xs text-[#F4EFE6] whitespace-pre-wrap leading-relaxed">
                      {brief.callScriptDraft}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: INTERNAL NOTES */}
          {activeTab === 'notes' && (
            <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-5 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#F4EFE6] flex items-center gap-2">
                    <Lock className="h-4 w-4 text-[#A66A20]" />
                    <span>Staff-Only Internal Notes</span>
                  </h3>
                  <p className="text-xs text-[#C4BCB0]">Strictly private to Proventa concierge employees. Never shown to member.</p>
                </div>
              </div>

              {/* Add note form */}
              <div className="space-y-2">
                <textarea
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Record provider desk notes, call outcomes, special arrangements, or shift handover context..."
                  className="w-full bg-[#0A0E14] border border-[#1E2736] rounded-xl p-3 text-xs text-[#F4EFE6] placeholder-neutral-500 focus:outline-none focus:border-amber-500/50 min-h-[80px]"
                />
                <div className="flex justify-end">
                  <button
                    onClick={async () => {
                      if (!newNote.trim()) return;
                      const ok = await handleAction('ADD_INTERNAL_NOTE', { note: newNote });
                      if (ok) setNewNote('');
                    }}
                    disabled={!newNote.trim() || actionLoading}
                    className="px-3.5 py-1.5 bg-[#161E2B] hover:bg-[#DDE2DB] text-[#F4EFE6] border border-[#1E2736] text-xs font-semibold rounded-lg transition-colors"
                  >
                    Save Note
                  </button>
                </div>
              </div>

              {/* Notes list */}
              <div className="space-y-3">
                {(internalNotes || []).map((note: any) => (
                  <div key={note.id} className="p-3.5 bg-[#0A0E14] border border-[#1E2736] rounded-xl space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#A66A20]">{note.author}</span>
                      <span className="text-[#C4BCB0] font-mono">{new Date(note.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-[#F4EFE6] whitespace-pre-wrap">{note.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: MEMBER COMMUNICATIONS */}
          {activeTab === 'comms' && (
            <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-5 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#F4EFE6] flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-[#28734D]" />
                    <span>Member Communication Feed</span>
                  </h3>
                  <p className="text-xs text-[#C4BCB0]">Direct notifications and messages sent to {customer.name}</p>
                </div>
                <button
                  onClick={() => setSendMsgModalOpen(true)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  Send Message
                </button>
              </div>

              <div className="space-y-3">
                {(communications || []).length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#C4BCB0]">No member communications sent yet.</div>
                ) : (
                  communications.map((comm: any) => (
                    <div key={comm.id} className="p-3.5 bg-[#0A0E14] border border-[#1E2736] rounded-xl space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#F4EFE6]">
                          {comm.channel === 'WHATSAPP' ? '📱 WhatsApp' : '✉️ Email / App Notice'}
                        </span>
                        <span className="text-[#C4BCB0] font-mono">{new Date(comm.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-xs text-[#F4EFE6]">{comm.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 4: AI COPILOT */}
          {activeTab === 'copilot' && (
            <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-[#F4EFE6] flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#A66A20]" />
                  <span>Proventa AI Copilot for Human Operators</span>
                </h3>
                <p className="text-xs text-[#C4BCB0]">Instant assistance for call scripts, dietary constraints, and member messaging</p>
              </div>

              {/* 1-Click Quick Copilot Actions */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  onClick={() => runCopilot('DRAFT_CALL_SCRIPT')}
                  className="p-2.5 bg-[#0A0E14] border border-[#1E2736] hover:border-[#C8A96E]/35 rounded-xl text-left text-xs text-[#F4EFE6] hover:text-[#C8A96E] transition-colors"
                >
                  <Phone className="h-3.5 w-3.5 text-[#A66A20] mb-1.5" />
                  <div className="font-semibold">Draft Call Script</div>
                  <div className="text-[10px] text-[#C4BCB0]">Venue phone script</div>
                </button>
                <button
                  onClick={() => runCopilot('CHECK_CONSTRAINTS')}
                  className="p-2.5 bg-[#0A0E14] border border-[#1E2736] hover:border-[#C8A96E]/35 rounded-xl text-left text-xs text-[#F4EFE6] hover:text-[#C8A96E] transition-colors"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#28734D] mb-1.5" />
                  <div className="font-semibold">Check Constraints</div>
                  <div className="text-[10px] text-[#C4BCB0]">Dietary & timing rules</div>
                </button>
                <button
                  onClick={() => runCopilot('DRAFT_CUSTOMER_MESSAGE')}
                  className="p-2.5 bg-[#0A0E14] border border-[#1E2736] hover:border-[#C8A96E]/35 rounded-xl text-left text-xs text-[#F4EFE6] hover:text-[#C8A96E] transition-colors"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-blue-400 mb-1.5" />
                  <div className="font-semibold">Draft Member Text</div>
                  <div className="text-[10px] text-[#C4BCB0]">Executive update</div>
                </button>
                <button
                  onClick={() => runCopilot('DRAFT_PROVIDER_EMAIL')}
                  className="p-2.5 bg-[#0A0E14] border border-[#1E2736] hover:border-[#C8A96E]/35 rounded-xl text-left text-xs text-[#F4EFE6] hover:text-[#C8A96E] transition-colors"
                >
                  <Mail className="h-3.5 w-3.5 text-[#A66A20] mb-1.5" />
                  <div className="font-semibold">Draft Booking Email</div>
                  <div className="text-[10px] text-[#C4BCB0]">Formal provider email</div>
                </button>
              </div>

              {/* Copilot Result Box */}
              {copilotLoading ? (
                <div className="p-8 text-center space-y-2 bg-[#0A0E14] rounded-xl border border-[#1E2736]">
                  <RefreshCw className="h-5 w-5 animate-spin text-[#A66A20] mx-auto" />
                  <div className="text-xs text-[#C4BCB0]">Generating operator intelligence...</div>
                </div>
              ) : copilotResult ? (
                <div className="p-4 bg-[#0A0E14] border border-[#1E2736] rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#A66A20]">Generated Copilot Response</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(copilotResult);
                        alert('Copied to clipboard');
                      }}
                      className="text-[11px] text-[#C4BCB0] hover:text-[#C8A96E] flex items-center gap-1"
                    >
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <p className="text-xs text-[#F4EFE6] whitespace-pre-wrap leading-relaxed font-sans">{copilotResult}</p>
                </div>
              ) : null}
            </div>
          )}

          {/* TAB 5: AUDIT TIMELINE */}
          {activeTab === 'timeline' && (
            <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[#F4EFE6]">Full Event & Audit Trail</h3>
              <div className="space-y-3">
                {(events || []).map((event: any) => (
                  <div key={event.id} className="p-3 bg-[#0A0E14] rounded-xl border border-[#1E2736] text-xs space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono text-[#A66A20] font-semibold">{event.eventType}</span>
                      <span className="text-[#C4BCB0] font-mono">{new Date(event.createdAt).toLocaleString()}</span>
                    </div>
                    <div className="text-[#F4EFE6]">{event.description}</div>
                    {event.agentRole && <div className="text-[10px] text-[#C4BCB0] font-mono">Role: {event.agentRole}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column (1 Col wide) - Context Cards */}
        <div className="space-y-6">
          {/* Customer Profile Card */}
          <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#C4BCB0]">Private Client Profile</h3>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded uppercase font-bold ${
                  customer.membershipTier === 'RESERVE'
                    ? 'bg-[#C8A96E]/15 text-[#A66A20] border border-[#C8A96E]/35'
                    : customer.membershipTier === 'PRIVATE'
                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                    : 'bg-[#161E2B] text-[#F4EFE6] border border-[#1E2736]'
                }`}
              >
                {customer.membershipTier === 'RESERVE'
                  ? 'RESERVE · Dedicated'
                  : customer.membershipTier === 'PRIVATE'
                  ? 'PRIVATE · Priority'
                  : 'SELECT · Standard'}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="text-base font-bold text-[#F4EFE6]">{customer.name}</div>
                <div className="text-[#C4BCB0] text-[11px]">{customer.city || 'Ahmedabad, India'}</div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#1E2736]">
                <div className="flex items-center justify-between text-[#C4BCB0]">
                  <span>Full Name:</span>
                  <span className="text-[#F4EFE6] font-medium">{customer.name}</span>
                </div>
                <div className="flex items-center justify-between text-[#C4BCB0]">
                  <span>Email Address:</span>
                  <a
                    href={`mailto:${customer.email}`}
                    className="text-[#F4EFE6] hover:text-[#C8A96E] truncate max-w-[180px] font-mono"
                    title={customer.email}
                  >
                    {customer.email}
                  </a>
                </div>
                <div className="flex items-center justify-between text-[#C4BCB0]">
                  <span>Contact No:</span>
                  {customer.phone ? (
                    <a
                      href={`tel:${customer.phone}`}
                      className="font-mono text-[#A66A20] hover:underline flex items-center gap-1"
                    >
                      <Phone className="h-3 w-3" />
                      <span>{customer.phone}</span>
                    </a>
                  ) : (
                    <span className="font-mono text-[#C4BCB0]">Not on file</span>
                  )}
                </div>
                <div className="flex items-center justify-between text-[#C4BCB0]">
                  <span>Active Tasks:</span>
                  <span className="font-mono text-[#F4EFE6]">{customer.activeTasksCount || 1}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#1E2736] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-[#C4BCB0]">Member Preferences</span>
                  <span className="text-[9px] font-mono text-[#A66A20]/80 bg-[#C8A96E]/15 px-1.5 py-0.5 rounded border border-[#C8A96E]/35">Tailored Profile</span>
                </div>
                {Array.isArray(customer.preferences) && customer.preferences.length > 0 ? (
                  <div className="space-y-1.5">
                    {customer.preferences.map((pref: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-2 rounded-lg bg-[#0A0E14] border border-[#1E2736] flex items-start justify-between gap-2"
                      >
                        <span className="text-[10px] font-mono text-[#C4BCB0] shrink-0">{pref.label || pref.key}:</span>
                        <span className="text-[11px] text-amber-200 font-medium text-right break-words">{pref.value}</span>
                      </div>
                    ))}
                  </div>
                ) : typeof customer.preferences === 'object' && customer.preferences && Object.keys(customer.preferences).length > 0 ? (
                  <div className="space-y-1.5">
                    {Object.entries(customer.preferences)
                      .filter(([k]) => !['batchHistory', 'claimedAt', 'assignedOperator', 'approvedAt', 'approvedOption', 'rawInput', 'isMock'].includes(k))
                      .map(([k, v], idx) => (
                        <div
                          key={idx}
                          className="p-2 rounded-lg bg-[#0A0E14] border border-[#1E2736] flex items-start justify-between gap-2"
                        >
                          <span className="text-[10px] font-mono text-[#C4BCB0] shrink-0">
                            {k.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}:
                          </span>
                          <span className="text-[11px] text-amber-200 font-medium text-right break-words">
                            {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                          </span>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="p-2.5 rounded-lg bg-[#0A0E14] border border-[#1E2736] text-[11px] text-[#C4BCB0] leading-relaxed">
                    Standard private member preferences apply. No custom dietary or restrictive vectors recorded.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Provider Contact Card */}
          {providerContact && (
            <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#C4BCB0]">Provider Contact Desk</h3>
                <span className="text-[10px] font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 px-2 py-0.5 rounded">
                  {providerContact.bookingMethod}
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="text-sm font-bold text-[#F4EFE6]">{providerContact.name}</div>
                  {providerContact.venueName && <div className="text-[#C4BCB0]">{providerContact.venueName}</div>}
                  {providerContact.address && <div className="text-[#C4BCB0] text-[11px] mt-0.5">{providerContact.address}</div>}
                </div>

                <div className="space-y-2 pt-2 border-t border-[#1E2736]">
                  {providerContact.phone && (
                    <div className="flex items-center justify-between">
                      <span className="text-[#C4BCB0]">Direct Phone:</span>
                      <a
                        href={`tel:${providerContact.phone}`}
                        className="font-mono text-[#A66A20] hover:underline flex items-center gap-1"
                      >
                        <Phone className="h-3 w-3" />
                        <span>{providerContact.phone}</span>
                      </a>
                    </div>
                  )}
                  {providerContact.email && (
                    <div className="flex items-center justify-between">
                      <span className="text-[#C4BCB0]">Email:</span>
                      <a href={`mailto:${providerContact.email}`} className="text-cyan-300 hover:underline">
                        {providerContact.email}
                      </a>
                    </div>
                  )}
                  {providerContact.website && (
                    <div className="flex items-center justify-between">
                      <span className="text-[#C4BCB0]">Website:</span>
                      <a
                        href={providerContact.website}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#F4EFE6] hover:text-[#C8A96E] flex items-center gap-1"
                      >
                        <span>Visit</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>

                {providerContact.notes && (
                  <div className="p-2.5 bg-[#0A0E14] rounded-lg text-[11px] text-[#C4BCB0]">
                    {providerContact.notes}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: CONFIRM GENUINE PROVIDER BOOKING */}
      {confirmModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80  flex items-center justify-center p-4">
          <div className="bg-[#111722] border border-[#1E2736] max-w-lg w-full rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-[#F4EFE6] font-bold text-base">
                <ShieldCheck className="h-5 w-5 text-[#28734D]" />
                <span>Confirm Genuine Provider Booking</span>
              </div>
              <button onClick={() => setConfirmModalOpen(false)} className="text-[#C4BCB0] hover:text-[#C8A96E] text-xs">
                ✕
              </button>
            </div>

            <div className="p-3 bg-[#C8A96E]/15 border border-[#C8A96E]/35 rounded-xl text-xs text-amber-200">
              <strong>Zero-Fabrication Mandate:</strong> Enter the genuine reference code and host name provided directly by the venue/service provider. Synthetic or mock references are rejected.
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[#C4BCB0] font-medium mb-1">Provider Confirmation Reference / PNR *</label>
                <input
                  type="text"
                  placeholder="e.g. AG-RES-88219 or 6E-P89X1"
                  value={confirmationRef}
                  onChange={(e) => setConfirmationRef(e.target.value)}
                  className="w-full bg-[#0A0E14] border border-[#1E2736] rounded-lg p-2.5 text-[#F4EFE6] font-mono focus:outline-none focus:border-amber-500/50"
                />
              </div>

              <div>
                <label className="block text-[#C4BCB0] font-medium mb-1">Host / Reservations Manager Name</label>
                <input
                  type="text"
                  placeholder="e.g. Vikram (Front Desk Manager)"
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                  className="w-full bg-[#0A0E14] border border-[#1E2736] rounded-lg p-2.5 text-[#F4EFE6] focus:outline-none focus:border-amber-500/50"
                />
              </div>

              <div>
                <label className="block text-[#C4BCB0] font-medium mb-1">Final Amount (₹)</label>
                <input
                  type="number"
                  placeholder="e.g. 4500"
                  value={finalAmount}
                  onChange={(e) => setFinalAmount(e.target.value)}
                  className="w-full bg-[#0A0E14] border border-[#1E2736] rounded-lg p-2.5 text-[#F4EFE6] font-mono focus:outline-none focus:border-amber-500/50"
                />
              </div>

              <div>
                <label className="block text-[#C4BCB0] font-medium mb-1">Special Notes & Confirmation Details</label>
                <textarea
                  placeholder="Table details, deposit confirmation, or special instructions..."
                  value={confirmationNotes}
                  onChange={(e) => setConfirmationNotes(e.target.value)}
                  className="w-full bg-[#0A0E14] border border-[#1E2736] rounded-lg p-2.5 text-[#F4EFE6] focus:outline-none focus:border-amber-500/50 min-h-[60px]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setConfirmModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-[#C4BCB0] hover:text-[#C8A96E]"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!confirmationRef.trim()) {
                    alert('Please enter a valid provider reference');
                    return;
                  }
                  const ok = await handleAction('CONFIRM', {
                    confirmationReference: confirmationRef.trim(),
                    hostName: hostName.trim(),
                    amount: finalAmount ? Number(finalAmount) : undefined,
                    notes: confirmationNotes.trim(),
                  });
                  if (ok) setConfirmModalOpen(false);
                }}
                disabled={actionLoading}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors"
              >
                {actionLoading ? 'Verifying...' : 'Submit Real Confirmation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: LOG PROVIDER CALL */}
      {logContactModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80  flex items-center justify-center p-4">
          <div className="bg-[#111722] border border-[#1E2736] max-w-lg w-full rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-[#F4EFE6] font-bold text-base">
                <Phone className="h-5 w-5 text-[#A66A20]" />
                <span>Log Provider Contact Record</span>
              </div>
              <button onClick={() => setLogContactModalOpen(false)} className="text-[#C4BCB0] hover:text-[#C8A96E] text-xs">
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[#C4BCB0] font-medium mb-1">Contact Method</label>
                <select
                  value={contactMethod}
                  onChange={(e) => setContactMethod(e.target.value)}
                  className="w-full bg-[#0A0E14] border border-[#1E2736] rounded-lg p-2.5 text-[#F4EFE6]"
                >
                  <option value="PHONE">Phone Call</option>
                  <option value="EMAIL">Email Inquiry</option>
                  <option value="WHATSAPP">WhatsApp Desk</option>
                  <option value="PORTAL">Provider Portal</option>
                </select>
              </div>

              <div>
                <label className="block text-[#C4BCB0] font-medium mb-1">Person / Host Contacted</label>
                <input
                  type="text"
                  placeholder="e.g. Ramesh (F&B Desk)"
                  value={personContacted}
                  onChange={(e) => setPersonContacted(e.target.value)}
                  className="w-full bg-[#0A0E14] border border-[#1E2736] rounded-lg p-2.5 text-[#F4EFE6]"
                />
              </div>

              <div>
                <label className="block text-[#C4BCB0] font-medium mb-1">Provider Desk Response / Status *</label>
                <textarea
                  placeholder="Availability confirmed for requested date, awaiting credit card authorization form..."
                  value={providerResponse}
                  onChange={(e) => setProviderResponse(e.target.value)}
                  className="w-full bg-[#0A0E14] border border-[#1E2736] rounded-lg p-2.5 text-[#F4EFE6] min-h-[70px]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button onClick={() => setLogContactModalOpen(false)} className="px-4 py-2 text-xs text-[#C4BCB0]">
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!providerResponse.trim()) {
                    alert('Please enter the provider response');
                    return;
                  }
                  const ok = await handleAction('CONTACT_PROVIDER', {
                    contactMethod,
                    personContacted,
                    providerResponse,
                  });
                  if (ok) setLogContactModalOpen(false);
                }}
                disabled={actionLoading}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold rounded-lg transition-colors"
              >
                Save Contact Log
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: REQUEST CUSTOMER INFO */}
      {reqInfoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80  flex items-center justify-center p-4">
          <div className="bg-[#111722] border border-[#1E2736] max-w-lg w-full rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-[#F4EFE6] font-bold text-base">
                <Info className="h-5 w-5 text-[#A66A20]" />
                <span>Request Information from Member</span>
              </div>
              <button onClick={() => setReqInfoModalOpen(false)} className="text-[#C4BCB0] hover:text-[#C8A96E] text-xs">
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[#C4BCB0] font-medium mb-1">Question / Clarification Required *</label>
                <textarea
                  placeholder="e.g. Could you kindly confirm whether indoor AC seating or rooftop terrace is preferred for your table?"
                  value={infoQuestion}
                  onChange={(e) => setInfoQuestion(e.target.value)}
                  className="w-full bg-[#0A0E14] border border-[#1E2736] rounded-lg p-2.5 text-[#F4EFE6] min-h-[90px]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button onClick={() => setReqInfoModalOpen(false)} className="px-4 py-2 text-xs text-[#C4BCB0]">
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!infoQuestion.trim()) return;
                  const ok = await handleAction('REQUEST_CUSTOMER_INFO', { question: infoQuestion });
                  if (ok) setReqInfoModalOpen(false);
                }}
                disabled={actionLoading}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold rounded-lg transition-colors"
              >
                Send Request to Member
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: SEND DIRECT CUSTOMER MESSAGE */}
      {sendMsgModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80  flex items-center justify-center p-4">
          <div className="bg-[#111722] border border-[#1E2736] max-w-lg w-full rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-[#F4EFE6] font-bold text-base">
                <Send className="h-5 w-5 text-[#28734D]" />
                <span>Send Executive Update to {customer.name}</span>
              </div>
              <button onClick={() => setSendMsgModalOpen(false)} className="text-[#C4BCB0] hover:text-[#C8A96E] text-xs">
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[#C4BCB0] font-medium mb-1">Message Content *</label>
                <textarea
                  placeholder="Dear Member, our concierge desk is coordinating with..."
                  value={customerMessage}
                  onChange={(e) => setCustomerMessage(e.target.value)}
                  className="w-full bg-[#0A0E14] border border-[#1E2736] rounded-lg p-2.5 text-[#F4EFE6] min-h-[100px]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button onClick={() => setSendMsgModalOpen(false)} className="px-4 py-2 text-xs text-[#C4BCB0]">
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!customerMessage.trim()) return;
                  const ok = await handleAction('SEND_CUSTOMER_MESSAGE', { message: customerMessage });
                  if (ok) setSendMsgModalOpen(false);
                }}
                disabled={actionLoading}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors"
              >
                Send Message
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: ESCALATE */}
      {escalateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80  flex items-center justify-center p-4">
          <div className="bg-[#111722] border border-[#1E2736] max-w-lg w-full rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-[#F4EFE6] font-bold text-base">
                <ShieldAlert className="h-5 w-5 text-[#B44343]" />
                <span>Escalate Task to Senior Concierge</span>
              </div>
              <button onClick={() => setEscalateModalOpen(false)} className="text-[#C4BCB0] hover:text-[#C8A96E] text-xs">
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[#C4BCB0] font-medium mb-1">Escalation Reason *</label>
                <textarea
                  placeholder="Venue fully booked, requires partner manager intervention, or VIP tier special handling..."
                  value={escalationReason}
                  onChange={(e) => setEscalationReason(e.target.value)}
                  className="w-full bg-[#0A0E14] border border-[#1E2736] rounded-lg p-2.5 text-[#F4EFE6] min-h-[90px]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button onClick={() => setEscalateModalOpen(false)} className="px-4 py-2 text-xs text-[#C4BCB0]">
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!escalationReason.trim()) return;
                  const ok = await handleAction('ESCALATE', { reason: escalationReason });
                  if (ok) setEscalateModalOpen(false);
                }}
                disabled={actionLoading}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors"
              >
                Confirm Escalation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

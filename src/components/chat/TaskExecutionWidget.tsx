'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Clock,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Plane,
  Building,
  Utensils,
  Car,
  Gift,
  Film,
  Calendar,
  CreditCard,
  Lock,
  ArrowRight,
  X,
} from 'lucide-react';
import { DAGGraphView, type DAGNodeViewProps } from '@/components/tasks/dag-graph-view';

export interface TaskExecutionWidgetProps {
  taskId: string;
  publicId?: string;
  status: string;
  assignedAgent?: string;
  category?: string;
  events?: Array<{
    id: string;
    eventType: string;
    actorRole: string;
    message: string;
    createdAt: string;
    data?: any;
  }>;
  proposedOptions?: Array<{
    id: string;
    providerName: string;
    title: string;
    description: string;
    priceAmount: number;
    priceFormatted: string;
    availability?: string;
    isMock?: boolean;
    verificationReference?: string;
  }>;
  dagNodes?: DAGNodeViewProps[];
  externalReferenceId?: string;
  onApproveOption?: (option: any) => void;
  onDeclineOption?: () => void;
  approving?: boolean;
}

const CATEGORY_ICONS: Record<string, any> = {
  flights: Plane,
  travel: Plane,
  hotel: Building,
  dining: Utensils,
  cabs: Car,
  mobility: Car,
  gifts: Gift,
  shopping: Gift,
  movies: Film,
  calendar: Calendar,
};

export function TaskExecutionWidget({
  taskId,
  publicId,
  status,
  assignedAgent = 'Concierge Specialist',
  category = 'concierge',
  events = [],
  proposedOptions = [],
  dagNodes = [],
  externalReferenceId,
  onApproveOption,
  onDeclineOption,
  approving = false,
}: TaskExecutionWidgetProps) {
  const [showDAG, setShowDAG] = useState(true);
  const [showEvents, setShowEvents] = useState(false);

  const isConfirmed = ['CONFIRMED', 'COMPLETED'].includes(status);
  const isAwaitingApproval = status === 'AWAITING_APPROVAL' || status === 'OPTIONS_READY';
  const isExecuting = status === 'EXECUTING' || status === 'SEARCHING' || status === 'VERIFYING';
  const isNeedsHuman = status === 'NEEDS_HUMAN';

  const IconComponent = CATEGORY_ICONS[category.toLowerCase()] || Sparkles;

  return (
    <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-5 shadow-xs space-y-4 my-3 font-sans">
      {/* Top Header: Agent & Live Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1E2736] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#0A0E14] border border-[#1E2736] text-[#F4EFE6]">
            <IconComponent className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#F4EFE6] uppercase tracking-wider">
                {assignedAgent}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#161E2B] border border-[#1E2736] text-[#F4EFE6] font-mono">
                #{publicId || taskId.slice(-6)}
              </span>
            </div>
            <p className="text-[11px] text-[#C4BCB0]">
              Coordinated via Proventa Multi-Agent Gateway
            </p>
          </div>
        </div>

        {/* Live Status Pill */}
        <div className="flex items-center gap-2">
          {isConfirmed ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[3px] text-xs font-semibold bg-[#10B981]/10 text-[#6EE7B7] border border-[#6EE7B7]/30">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#6EE7B7]" />
              Verified & Confirmed
            </span>
          ) : isAwaitingApproval ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[3px] text-xs font-semibold bg-[#161E2B] text-[#F4EFE6] border border-[#68736D] animate-pulse">
              <ShieldCheck className="h-3.5 w-3.5 text-[#F4EFE6]" />
              Member Approval Required
            </span>
          ) : isExecuting ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[3px] text-xs font-semibold bg-[#0A0E14] text-[#F4EFE6] border border-[#1E2736]">
              <Clock className="h-3.5 w-3.5 text-[#F4EFE6] animate-spin" />
              Autonomous Execution Active
            </span>
          ) : isNeedsHuman ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[3px] text-xs font-semibold bg-[#161E2B] text-[#F4EFE6] border border-[#1E2736]">
              <AlertCircle className="h-3.5 w-3.5 text-[#F4EFE6]" />
              Senior Concierge Triaged
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[3px] text-xs font-semibold bg-[#161E2B] text-[#F4EFE6] border border-[#1E2736]">
              {status}
            </span>
          )}
        </div>
      </div>

      {/* Authoritative Provider Verification Badge */}
      {externalReferenceId && (
        <div className="p-3.5 rounded-xl bg-[#10B981]/10 border border-[#6EE7B7]/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[#6EE7B7] shrink-0" />
            <div>
              <p className="text-xs font-semibold text-emerald-950">
                Authoritative External Reference Verified
              </p>
              <p className="text-[11px] text-[#6EE7B7] font-mono">
                Provider Reference: <span className="font-bold">{externalReferenceId}</span>
              </p>
            </div>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded bg-[#0D131D]/95 border border-[#6EE7B7]/30 font-mono text-[#6EE7B7] uppercase font-semibold">
            Zero-Fabrication Validated
          </span>
        </div>
      )}

      {/* Embedded DAG Execution Graph */}
      {dagNodes && dagNodes.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs uppercase font-semibold tracking-wider text-[#F4EFE6] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Execution Graph (DAG)
            </span>
            <button
              onClick={() => setShowDAG(!showDAG)}
              className="text-[11px] text-[#C4BCB0] hover:text-[#F4EFE6] hover:underline flex items-center gap-1"
            >
              {showDAG ? 'Collapse graph' : 'Expand graph'}
              {showDAG ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>

          {showDAG && (
            <DAGGraphView nodes={dagNodes} rootObjective={`Execution plan for ${assignedAgent}`} />
          )}
        </div>
      )}

      {/* In-Chat Proposal Cards for Immediate One-Click Approval */}
      {isAwaitingApproval && proposedOptions.length > 0 && (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-[#F4EFE6] uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#F4EFE6]" />
              <span>Select & Approve an Option to Execute</span>
            </div>
            {onDeclineOption && (
              <button
                onClick={onDeclineOption}
                disabled={approving}
                className="text-[11px] text-[#C4BCB0] hover:text-red-600 flex items-center gap-1 transition-colors disabled:opacity-50"
              >
                <X className="h-3 w-3" />
                <span>Decline all</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3">
            {proposedOptions.map((opt) => (
              <div
                key={opt.id}
                className="p-4 rounded-xl border border-[#1E2736] bg-[#0A0E14] hover:bg-[#111722] hover:border-[#C8A96E]/55 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold text-[#F4EFE6]">{opt.title}</h4>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[#111722] border border-[#1E2736] text-[#F4EFE6] font-mono font-semibold">
                      {opt.providerName}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#C4BCB0] mt-1">{opt.description}</p>
                  {opt.availability && (
                    <p className="text-[10px] text-[#6EE7B7] font-mono mt-1 font-medium">
                      ✓ {opt.availability}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
                  <span className="font-mono text-sm font-bold text-[#F4EFE6]">
                    {opt.priceFormatted || `₹${opt.priceAmount.toLocaleString('en-IN')}`}
                  </span>
                  {onApproveOption && (
                    <button
                      onClick={() => onApproveOption(opt)}
                      disabled={approving}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold shadow-xs disabled:opacity-50 transition-all"
                    >
                      <Lock className="h-3 w-3 text-[#C4BCB0]" />
                      <span>{approving ? 'Authorizing...' : 'Approve & Book'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step Timeline Drawer */}
      {events && events.length > 0 && (
        <div className="border-t border-[#1E2736] pt-3">
          <button
            onClick={() => setShowEvents(!showEvents)}
            className="w-full flex items-center justify-between text-xs text-[#C4BCB0] hover:text-[#F4EFE6] transition-colors"
          >
            <span>Live Audit Trail ({events.length} events logged)</span>
            {showEvents ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          {showEvents && (
            <div className="space-y-2 mt-3 pt-2 border-t border-[#1E2736] max-h-48 overflow-y-auto pr-1">
              {events.map((e) => (
                <div key={e.id} className="text-[11px] flex items-start gap-2 text-[#C4BCB0]">
                  <span className="font-mono text-[#C4BCB0] shrink-0">
                    {new Date(e.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="font-medium text-[#F4EFE6] shrink-0">[{e.actorRole}]:</span>
                  <span className="flex-1">{e.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}


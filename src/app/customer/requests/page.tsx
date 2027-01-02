'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Clock, 
  CalendarCheck, 
  Wrench, 
  ChevronRight, 
  PlusCircle, 
  AlertCircle, 
  CheckCircle2, 
  ArrowUpRight,
  Filter
} from 'lucide-react';
import { homeDataStore } from '@/lib/home/repository';
import { HomeServiceRequest } from '@/lib/home/types';

export default function CustomerRequestsPage() {
  const customerId = 'cust-bopal-01';
  const requests = homeDataStore.getAllRequests({ customerId });
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'ACTION_REQUIRED' | 'COMPLETED'>('ALL');

  const filteredRequests = requests.filter(req => {
    if (filter === 'ACTIVE') {
      return ['SUBMITTED', 'TECHNICIAN_ASSIGNED', 'WORK_STARTED'].includes(req.status);
    }
    if (filter === 'ACTION_REQUIRED') {
      return req.status === 'AWAITING_CUSTOMER_APPROVAL';
    }
    if (filter === 'COMPLETED') {
      return ['WORK_COMPLETED', 'CLOSED'].includes(req.status);
    }
    return true;
  });

  const getStatusBadge = (status: HomeServiceRequest['status']) => {
    switch (status) {
      case 'AWAITING_CUSTOMER_APPROVAL':
        return <span className="bg-[#F59E0B]/15 text-[#FCD34D] text-[11px] font-bold px-2.5 py-0.5 rounded-[3px] animate-pulse">Action Required: Approve Material</span>;
      case 'TECHNICIAN_ASSIGNED':
        return <span className="bg-[#3B82F6]/15 text-[#93C5FD] text-[11px] font-semibold px-2.5 py-0.5 rounded-[3px]">Technician Assigned</span>;
      case 'WORK_STARTED':
        return <span className="bg-[#161E2B] text-[#C8A96E] text-[11px] font-semibold px-2.5 py-0.5 rounded-[3px]">Work in Progress</span>;
      case 'WORK_COMPLETED':
      case 'CLOSED':
        return <span className="bg-[#10B981]/15 text-[#6EE7B7] text-[11px] font-semibold px-2.5 py-0.5 rounded-[3px]">Completed & Verified</span>;
      default:
        return <span className="bg-[#161E2B] text-[#C4BCB0] text-[11px] font-semibold px-2.5 py-0.5 rounded-[3px]">{status}</span>;
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E2736] pb-6">
        <div>
          <span className="text-xs uppercase font-bold tracking-wider text-[#C8A96E]">Member Service Logs</span>
          <h1 className="text-3xl font-bold text-[#F4EFE6] mt-1">Service Requests</h1>
          <p className="text-xs text-[#8A8374] mt-1">Real-time status tracking, arrival windows & technician records for your home</p>
        </div>

        <Link
          href="/customer/book"
          className="inline-flex items-center gap-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-5 py-2.5 rounded-xl shadow-xs transition self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Book New Request</span>
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-2">
        {(['ALL', 'ACTIVE', 'ACTION_REQUIRED', 'COMPLETED'] as const).map(tab => {
          const count = requests.filter(r => {
            if (tab === 'ACTIVE') return ['SUBMITTED', 'TECHNICIAN_ASSIGNED', 'WORK_STARTED'].includes(r.status);
            if (tab === 'ACTION_REQUIRED') return r.status === 'AWAITING_CUSTOMER_APPROVAL';
            if (tab === 'COMPLETED') return ['WORK_COMPLETED', 'CLOSED'].includes(r.status);
            return true;
          }).length;

          return (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                filter === tab
                  ? 'bg-[#C8A96E] text-[#0A0E14] shadow-xs'
                  : 'bg-[#111722] text-[#C4BCB0] border border-[#1E2736] hover:bg-[#0D131D]'
              }`}
            >
              {tab.replace('_', ' ')} ({count})
            </button>
          );
        })}
      </div>

      {/* Requests List */}
      <div className="space-y-4">
        {filteredRequests.length === 0 ? (
          <div className="bg-[#111722] rounded-2xl p-12 text-center border border-[#1E2736] space-y-3">
            <Clock className="w-8 h-8 text-[#8A8374] mx-auto" />
            <p className="text-[#C4BCB0] text-sm">No service requests match the selected filter.</p>
            <Link href="/customer/book" className="inline-block text-xs text-[#C8A96E] font-bold hover:underline">
              Create a service request →
            </Link>
          </div>
        ) : (
          filteredRequests.map(req => (
            <div
              key={req.id}
              className="bg-[#111722] rounded-2xl border border-[#1E2736] hover:border-[#C8A96E]/55 p-6 transition shadow-xs space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1E2736] pb-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-[#8A8374]">{req.requestCode}</span>
                  {getStatusBadge(req.status)}
                </div>
                <div className="text-xs text-[#8A8374]">
                  Logged on {new Date(req.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1 md:col-span-2">
                  <h3 className="text-lg font-bold text-[#F4EFE6]">{req.serviceName}</h3>
                  <p className="text-xs text-[#C4BCB0]">{req.issueDescription}</p>
                </div>

                <div className="bg-[#0D131D] p-3.5 rounded-xl border border-[#1E2736]/80 space-y-1 text-xs">
                  <div className="flex items-center justify-between text-[#C4BCB0]">
                    <span>Arrival Window:</span>
                    <strong className="text-[#F4EFE6]">{req.preferredTimeSlot}</strong>
                  </div>
                  <div className="flex items-center justify-between text-[#C4BCB0]">
                    <span>Scheduled Date:</span>
                    <strong className="text-[#F4EFE6]">{req.preferredDate}</strong>
                  </div>
                  {req.assignedTechnicianName && (
                    <div className="flex items-center justify-between text-[#C4BCB0] pt-1 border-t border-[#1E2736]">
                      <span>Technician:</span>
                      <strong className="text-[#C8A96E]">{req.assignedTechnicianName}</strong>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#1E2736] text-xs">
                <div className="flex items-center gap-4 text-[#8A8374]">
                  <span>Visit Entitlement: <strong className="text-[#6EE7B7]">{req.isSubscriptionCovered ? 'Included (1 Visit Deducted)' : 'Standard Callout'}</strong></span>
                  {req.totalCustomerPayable > 0 && (
                    <span>Additional Material: <strong className="text-[#F4EFE6]">₹{req.totalCustomerPayable}</strong></span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {req.status === 'AWAITING_CUSTOMER_APPROVAL' && (
                    <Link
                      href={`/customer/requests/${req.id}`}
                      className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-4 py-2 rounded-xl transition"
                    >
                      Approve Material Quote (₹{req.totalCustomerPayable})
                    </Link>
                  )}
                  <Link
                    href={`/customer/requests/${req.id}`}
                    className="inline-flex items-center gap-1.5 bg-[#161E2B] hover:bg-stone-200 text-[#F4EFE6] font-semibold px-4 py-2 rounded-xl transition"
                  >
                    <span>Full Job Tracker</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

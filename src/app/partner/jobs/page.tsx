'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Briefcase, 
  MapPin, 
  Phone, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Camera, 
  IndianRupee, 
  ArrowRight,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import { homeDataStore } from '@/lib/home/repository';
import { HomeServiceRequest } from '@/lib/home/types';

export default function PartnerJobsPage() {
  const techId = 'tech-elec-01'; // Jignesh Solanki
  const requests = homeDataStore.getAllRequests({ technicianId: techId });
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'ACTION_REQUIRED' | 'COMPLETED'>('ALL');

  const filteredRequests = requests.filter(req => {
    if (filter === 'ACTIVE') return ['TECHNICIAN_ASSIGNED', 'WORK_STARTED'].includes(req.status);
    if (filter === 'ACTION_REQUIRED') return req.status === 'AWAITING_CUSTOMER_APPROVAL';
    if (filter === 'COMPLETED') return ['WORK_COMPLETED', 'CLOSED'].includes(req.status);
    return true;
  });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E2736] pb-6">
        <div>
          <span className="text-xs uppercase font-bold tracking-wider text-[#C8A96E]">Dispatched Jobs</span>
          <h1 className="text-3xl font-bold text-[#F4EFE6] mt-1">Job Queue & Service Logs</h1>
          <p className="text-xs text-[#8A8374] mt-1">Assigned service calls across Bopal, South Bopal & Satellite localities</p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Link
            href="/partner/dashboard"
            className="inline-flex items-center gap-1.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
          >
            <Briefcase className="w-4 h-4" />
            <span>Open Active Workbench</span>
          </Link>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-2">
        {(['ALL', 'ACTIVE', 'ACTION_REQUIRED', 'COMPLETED'] as const).map(tab => {
          const count = requests.filter(r => {
            if (tab === 'ACTIVE') return ['TECHNICIAN_ASSIGNED', 'WORK_STARTED'].includes(r.status);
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

      {/* Job Cards */}
      <div className="space-y-4">
        {filteredRequests.length === 0 ? (
          <div className="bg-[#111722] rounded-2xl p-12 text-center border border-[#1E2736] text-[#8A8374] text-sm">
            No jobs found under the selected filter.
          </div>
        ) : (
          filteredRequests.map(req => (
            <div
              key={req.id}
              className="bg-[#111722] rounded-2xl border border-[#1E2736] p-6 shadow-xs space-y-4 hover:border-[#C8A96E]/55 transition"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1E2736] pb-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-[#8A8374]">{req.requestCode}</span>
                  <span className={`px-2.5 py-0.5 rounded-[3px] text-[11px] font-bold ${
                    req.status === 'AWAITING_CUSTOMER_APPROVAL' ? 'bg-[#F59E0B]/15 text-[#FCD34D] animate-pulse' :
                    req.status === 'WORK_STARTED' ? 'bg-[#161E2B] text-[#C8A96E]' :
                    req.status === 'WORK_COMPLETED' ? 'bg-[#10B981]/15 text-[#6EE7B7]' :
                    'bg-[#161E2B] text-[#C4BCB0]'
                  }`}>
                    {req.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="text-xs text-[#8A8374]">
                  Scheduled: {req.preferredDate} ({req.preferredTimeSlot})
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 space-y-1">
                  <h3 className="text-lg font-bold text-[#F4EFE6]">{req.serviceName}</h3>
                  <p className="text-xs text-[#C4BCB0]">{req.issueDescription}</p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#8A8374] pt-2">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#C8A96E]" /> South Bopal, Ahmedabad
                    </span>
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-[#8A8374]" /> +91 98250 12345 (Customer)
                    </span>
                  </div>
                </div>

                <div className="bg-[#0D131D] p-4 rounded-xl border border-[#1E2736]/80 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[#C4BCB0]">
                    <span>Base Payout:</span>
                    <strong className="text-[#6EE7B7]">₹280 (Bundled Visit)</strong>
                  </div>
                  {req.totalCustomerPayable > 0 && (
                    <div className="flex items-center justify-between text-[#C4BCB0]">
                      <span>Approved Material:</span>
                      <strong className="text-[#F4EFE6]">₹{req.totalCustomerPayable}</strong>
                    </div>
                  )}
                  <div className="pt-2 border-t border-[#1E2736] flex items-center justify-between font-bold text-[#F4EFE6]">
                    <span>Total Technician Settlement:</span>
                    <span>₹{280 + (req.totalCustomerPayable || 0)}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#1E2736] flex items-center justify-end gap-3">
                <Link
                  href="/partner/dashboard"
                  className="inline-flex items-center gap-1.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-4 py-2 rounded-xl transition"
                >
                  <span>Open in Workbench</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

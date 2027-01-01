'use client';

import React from 'react';
import Link from 'next/link';
import { 
  MapPin, 
  CheckCircle2, 
  Users, 
  Clock, 
  Building, 
  ShieldCheck, 
  Sparkles 
} from 'lucide-react';
import { AHMEDABAD_LOCALITIES } from '@/lib/home/constants';
import { homeDataStore } from '@/lib/home/repository';

export default function AdminServiceAreasPage() {
  const technicians = homeDataStore.getAllTechnicians();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E2736] pb-6">
        <div>
          <span className="text-xs uppercase font-bold tracking-wider text-[#C8A96E]">Operations • Urban Clusters</span>
          <h1 className="text-3xl font-bold text-[#F4EFE6] mt-1">Operational Service Areas</h1>
          <p className="text-xs text-[#8A8374] mt-1">Live coverage map, technician density & response SLA across Ahmedabad</p>
        </div>

        <span className="inline-flex items-center gap-1.5 bg-emerald-950/40 border border-emerald-700/50 text-emerald-300 text-xs font-bold px-3 py-1.5 rounded-full self-start sm:self-auto">
          <CheckCircle2 className="w-3.5 h-3.5" /> 10 Urban Sectors Live
        </span>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Active Sectors</span>
          <div className="text-2xl font-bold text-[#F4EFE6] mt-1">{AHMEDABAD_LOCALITIES.length}</div>
          <span className="text-[11px] text-emerald-300">Western Ahmedabad Hub</span>
        </div>

        <div className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Primary Dispatch Hub</span>
          <div className="text-2xl font-bold text-[#F4EFE6] mt-1">South Bopal</div>
          <span className="text-[11px] text-[#8A8374]">Fastest response cluster</span>
        </div>

        <div className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Average Arrival SLA</span>
          <div className="text-2xl font-bold text-[#C8A96E] mt-1">84 mins</div>
          <span className="text-[11px] text-[#8A8374]">Inside confirmed 2-hr window</span>
        </div>

        <div className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Household Coverage</span>
          <div className="text-2xl font-bold text-[#F4EFE6] mt-1">100%</div>
          <span className="text-[11px] text-emerald-300">All registered societies</span>
        </div>
      </div>

      {/* Localities Table */}
      <div className="bg-[#111722] rounded-3xl p-6 border border-[#1E2736] shadow-xs space-y-4">
        <h2 className="text-lg font-bold text-[#F4EFE6]">Ahmedabad Operational Hubs Roster</h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#1E2736] text-[#8A8374] uppercase tracking-wider font-semibold">
                <th className="py-3 px-4">Sector / Locality</th>
                <th className="py-3 px-4">PIN Code(s)</th>
                <th className="py-3 px-4">Active Technicians</th>
                <th className="py-3 px-4">Standard Arrival Window</th>
                <th className="py-3 px-4">Emergency Standby</th>
                <th className="py-3 px-4 text-right">Cluster Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2736] text-[#C4BCB0]">
              {AHMEDABAD_LOCALITIES.map((loc) => {
                const techCount = technicians.filter(t => t.operatingLocality === loc.name).length;
                return (
                  <tr key={loc.name} className="hover:bg-[#161E2B]/70 transition">
                    <td className="py-4 px-4 font-bold text-[#F4EFE6] flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#C8A96E]" />
                      <span>{loc.name}</span>
                    </td>
                    <td className="py-4 px-4 font-mono text-[#C4BCB0]">
                      {loc.pincodes.join(', ')}
                    </td>
                    <td className="py-4 px-4 font-semibold text-[#F4EFE6]">
                      {techCount > 0 ? `${techCount} dedicated leads` : 'Covered via central hub'}
                    </td>
                    <td className="py-4 px-4 text-[#C4BCB0]">
                      2-Hour Scheduled Window
                    </td>
                    <td className="py-4 px-4">
                      <span className="text-emerald-300 font-medium">✓ Active</span>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <span className="inline-block bg-emerald-950/40 text-emerald-300 text-[10px] font-bold px-2.5 py-0.5 rounded-[3px] border border-emerald-700/50">
                        OPERATIONAL
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

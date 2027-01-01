'use client';

import React from 'react';
import Link from 'next/link';
import { 
  Building, 
  Users, 
  MapPin, 
  CheckCircle2, 
  CalendarCheck, 
  ShieldCheck, 
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { homeDataStore } from '@/lib/home/repository';

export default function AdminSocietiesPage() {
  const societies = homeDataStore.getAllSocieties();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E2736] pb-6">
        <div>
          <span className="text-xs uppercase font-bold tracking-wider text-[#C8A96E]">Operations • Residential Communities</span>
          <h1 className="text-3xl font-bold text-[#F4EFE6] mt-1">Society Partnerships & Accounts</h1>
          <p className="text-xs text-[#8A8374] mt-1">Bulk residential society tie-ups, RWA maintenance drives & common infrastructure audits</p>
        </div>

        <Link
          href="/societies"
          className="inline-flex items-center gap-1.5 text-xs text-[#C8A96E] hover:underline font-semibold self-start sm:self-auto"
        >
          <span>View Public Societies Portal</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Partner Societies</span>
          <div className="text-2xl font-bold text-[#F4EFE6] mt-1">{societies.length}</div>
          <span className="text-[11px] text-emerald-300">RWA MoUs Signed</span>
        </div>

        <div className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Total Residential Units</span>
          <div className="text-2xl font-bold text-[#F4EFE6] mt-1">
            {societies.reduce((acc, s) => acc + s.totalFlatsOrUnits, 0)} Flats
          </div>
          <span className="text-[11px] text-[#8A8374]">Addressable households</span>
        </div>

        <div className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Subscribed Households</span>
          <div className="text-2xl font-bold text-emerald-300 mt-1">
            {societies.reduce((acc, s) => acc + s.enrolledHouseholdsCount, 0)} Homes
          </div>
          <span className="text-[11px] text-[#8A8374]">Active member penetration</span>
        </div>

        <div className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Maintenance Drives</span>
          <div className="text-2xl font-bold text-[#C8A96E] mt-1">3 Active</div>
          <span className="text-[11px] text-[#8A8374]">Pre-monsoon & electrical audits</span>
        </div>
      </div>

      {/* Societies Table */}
      <div className="bg-[#111722] rounded-3xl p-6 border border-[#1E2736] shadow-xs space-y-4">
        <h2 className="text-lg font-bold text-[#F4EFE6]">Partner Society Accounts Roster</h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#1E2736] text-[#8A8374] uppercase tracking-wider font-semibold">
                <th className="py-3 px-4">Society Name / ID</th>
                <th className="py-3 px-4">Locality</th>
                <th className="py-3 px-4">Total Flats</th>
                <th className="py-3 px-4">Subscribed Homes</th>
                <th className="py-3 px-4">Penetration</th>
                <th className="py-3 px-4 text-right">MOU Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2736] text-[#C4BCB0]">
              {societies.map(soc => {
                const percentage = Math.round((soc.enrolledHouseholdsCount / soc.totalFlatsOrUnits) * 100);
                return (
                  <tr key={soc.id} className="hover:bg-[#161E2B]/70 transition">
                    <td className="py-4 px-4">
                      <div className="font-bold text-[#F4EFE6] flex items-center gap-1.5">
                        <Building className="w-3.5 h-3.5 text-[#C8A96E]" />
                        <span>{soc.societyName}</span>
                      </div>
                      <div className="font-mono text-[11px] text-[#8A8374]">{soc.id}</div>
                    </td>
                    <td className="py-4 px-4 font-medium text-[#C4BCB0]">
                      {soc.locality}
                    </td>
                    <td className="py-4 px-4 font-semibold text-[#F4EFE6]">
                      {soc.totalFlatsOrUnits} units
                    </td>
                    <td className="py-4 px-4 font-bold text-emerald-300">
                      {soc.enrolledHouseholdsCount} members
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-20 bg-[#1E2736] rounded-full h-1.5 overflow-hidden">
                          <div className="bg-[#C8A96E] h-1.5 rounded-full" style={{ width: `${percentage}%` }}></div>
                        </div>
                        <span className="font-semibold text-[#C4BCB0]">{percentage}%</span>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <span className="inline-block bg-emerald-950/40 text-emerald-300 text-[10px] font-bold px-2.5 py-0.5 rounded-[3px] border border-emerald-700/50">
                        {soc.contractStatus}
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

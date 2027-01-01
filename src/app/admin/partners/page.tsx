'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Wrench, 
  ShieldCheck, 
  Star, 
  MapPin, 
  Phone, 
  CheckCircle2, 
  AlertCircle,
  PlusCircle,
  Search,
  Filter
} from 'lucide-react';
import { homeDataStore } from '@/lib/home/repository';
import { HomeServiceCategoryKey } from '@/lib/home/types';

export default function AdminPartnersPage() {
  const technicians = homeDataStore.getAllTechnicians();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTrade, setSelectedTrade] = useState<string>('ALL');

  const filteredTechs = technicians.filter(tech => {
    const matchesSearch = tech.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          tech.operatingLocality.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          tech.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTrade = selectedTrade === 'ALL' || tech.serviceCategories.includes(selectedTrade as HomeServiceCategoryKey);
    return matchesSearch && matchesTrade;
  });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E2736] pb-6">
        <div>
          <span className="text-xs uppercase font-bold tracking-wider text-[#C8A96E]">Operations • Network Governance</span>
          <h1 className="text-3xl font-bold text-[#F4EFE6] mt-1">Technician Partners & KYC</h1>
          <p className="text-xs text-[#8A8374] mt-1">Vetted service professionals across Ahmedabad clusters with police verification & trade audits</p>
        </div>

        <Link
          href="/partner/register"
          className="inline-flex items-center gap-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Onboard New Technician</span>
        </Link>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Total Active Partners</span>
          <div className="text-2xl font-bold text-[#F4EFE6] mt-1">{technicians.length}</div>
          <span className="text-[11px] text-emerald-300">100% Background Cleared</span>
        </div>

        <div className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Available for Dispatch</span>
          <div className="text-2xl font-bold text-emerald-300 mt-1">
            {technicians.filter(t => t.isAvailableForDispatch).length}
          </div>
          <span className="text-[11px] text-[#8A8374]">Live in Ahmedabad now</span>
        </div>

        <div className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Average Rating</span>
          <div className="text-2xl font-bold text-amber-600 mt-1 flex items-center gap-1">
            4.86 <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
          </div>
          <span className="text-[11px] text-[#8A8374]">Across 320+ member reviews</span>
        </div>

        <div className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Bundled Visit Settlement</span>
          <div className="text-2xl font-bold text-[#F4EFE6] mt-1">₹280</div>
          <span className="text-[11px] text-[#8A8374]">Fixed labour compensation</span>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#8A8374] absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search by name, ID or locality..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full text-xs pl-9 pr-4 py-2.5 rounded-xl border border-[#1E2736] focus:outline-none focus:border-[#C8A96E]"
          />
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto overflow-x-auto scrollbar-none">
          {['ALL', 'ELECTRICAL', 'PLUMBING', 'CARPENTRY', 'APPLIANCE'].map(trade => (
            <button
              key={trade}
              onClick={() => setSelectedTrade(trade)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                selectedTrade === trade
                  ? 'bg-[#C8A96E] text-[#0A0E14]'
                  : 'bg-[#111722] text-[#C4BCB0] border border-[#1E2736] hover:bg-[#161E2B]'
              }`}
            >
              {trade}
            </button>
          ))}
        </div>
      </div>

      {/* Partner Table */}
      <div className="bg-[#111722] rounded-3xl p-6 border border-[#1E2736] shadow-xs space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#1E2736] text-[#8A8374] uppercase tracking-wider font-semibold">
                <th className="py-3 px-4">Technician / ID</th>
                <th className="py-3 px-4">Trade Categories</th>
                <th className="py-3 px-4">Locality & Radius</th>
                <th className="py-3 px-4">Rating / Jobs</th>
                <th className="py-3 px-4">Verification</th>
                <th className="py-3 px-4 text-right">Dispatch Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2736] text-[#C4BCB0]">
              {filteredTechs.map(tech => (
                <tr key={tech.id} className="hover:bg-[#161E2B]/70 transition">
                  <td className="py-4 px-4">
                    <div className="font-bold text-[#F4EFE6]">{tech.fullName}</div>
                    <div className="font-mono text-[11px] text-[#8A8374]">{tech.id}</div>
                  </td>
                  <td className="py-4 px-4">
                    <span className="inline-block bg-[#C8A96E]/10 text-[#C8A96E] font-semibold px-2 py-0.5 rounded text-[11px]">
                      {tech.serviceCategories.join(', ')}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <div className="text-[#F4EFE6] font-medium">{tech.operatingLocality}</div>
                    <div className="text-[#8A8374] text-[11px]">{tech.serviceRadiusKm} km radius</div>
                  </td>
                  <td className="py-4 px-4">
                    <div className="font-bold text-amber-300 flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      <span>{tech.ratingAverage} ★</span>
                    </div>
                    <div className="text-[#8A8374] text-[11px]">{tech.completedJobsCount} completed jobs</div>
                  </td>
                  <td className="py-4 px-4">
                    <span className="inline-flex items-center gap-1 bg-emerald-950/40 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded border border-emerald-700/50">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                      {tech.kycStatus}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-right">
                    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-[3px] ${
                      tech.isAvailableForDispatch
                        ? 'bg-emerald-950/50 text-emerald-300'
                        : 'bg-[#161E2B] text-[#C4BCB0]'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${tech.isAvailableForDispatch ? 'bg-emerald-500' : 'bg-stone-400'}`}></span>
                      <span>{tech.isAvailableForDispatch ? 'Available' : 'Busy'}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

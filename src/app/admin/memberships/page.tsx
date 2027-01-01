'use client';

import { CreditCard, CheckCircle2 } from 'lucide-react';
import { REAL_ESTATE_MEMBERSHIP_PLANS } from '@/lib/real-estate/constants';

export default function AdminMembershipsPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-[#1E2736] pb-4">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#C8A96E] font-bold">
          Commercial Governance
        </span>
        <h1 className="font-display text-2xl font-bold text-[#F4EFE6]">
          Canonical Real Estate Membership Tiers
        </h1>
        <p className="text-xs text-[#C4BCB0] mt-1">
          Centrally managed pricing and usage limit definitions for all customer tiers.
        </p>
      </div>

      <div className="bg-[#111722] border border-[#1E2736] overflow-hidden">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#0D131D] border-b border-[#1E2736] text-[#F4EFE6]">
              <th className="p-3.5 font-bold uppercase tracking-wider">Plan Name</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Monthly Price</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Annual Price</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Vault Limit</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Reports / Mo</th>
              <th className="p-3.5 font-bold uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E2736]/50 font-mono">
            {REAL_ESTATE_MEMBERSHIP_PLANS.map((p) => (
              <tr key={p.id} className="hover:bg-[#161E2B]/40 transition-colors">
                <td className="p-3.5 font-sans font-bold text-[#F4EFE6]">{p.name}</td>
                <td className="p-3.5 text-[#F4EFE6]">₹{p.monthlyPrice.toLocaleString('en-IN')}</td>
                <td className="p-3.5 font-bold text-[#C8A96E]">₹{p.annualPrice.toLocaleString('en-IN')}</td>
                <td className="p-3.5 text-[#F4EFE6]">{p.trackedPropertiesLimit} Units</td>
                <td className="p-3.5 text-[#F4EFE6]">{p.reportsPerMonth}</td>
                <td className="p-3.5 font-sans">
                  <span className="px-2 py-0.5 bg-emerald-950/40 text-emerald-300 border border-emerald-700/50 text-[10px] font-mono font-bold">
                    ACTIVE
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

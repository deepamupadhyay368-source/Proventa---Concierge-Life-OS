'use client';

import { CreditCard, CheckCircle2 } from 'lucide-react';
import { REAL_ESTATE_MEMBERSHIP_PLANS } from '@/lib/real-estate/constants';

export default function AdminMembershipsPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-[#DDE2DB] pb-4">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#173C32] font-bold">
          Commercial Governance
        </span>
        <h1 className="font-display text-2xl font-bold text-[#263238]">
          Canonical Real Estate Membership Tiers
        </h1>
        <p className="text-xs text-[#68736D] mt-1">
          Centrally managed pricing and usage limit definitions for all customer tiers.
        </p>
      </div>

      <div className="bg-white border border-[#DDE2DB] overflow-hidden">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#EEF0EA] border-b border-[#DDE2DB] text-[#263238]">
              <th className="p-3.5 font-bold uppercase tracking-wider">Plan Name</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Monthly Price</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Annual Price</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Vault Limit</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Reports / Mo</th>
              <th className="p-3.5 font-bold uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DDE2DB]/50 font-mono">
            {REAL_ESTATE_MEMBERSHIP_PLANS.map((p) => (
              <tr key={p.id} className="hover:bg-[#EEF0EA]/40 transition-colors">
                <td className="p-3.5 font-sans font-bold text-[#263238]">{p.name}</td>
                <td className="p-3.5 text-[#263238]">₹{p.monthlyPrice.toLocaleString('en-IN')}</td>
                <td className="p-3.5 font-bold text-[#173C32]">₹{p.annualPrice.toLocaleString('en-IN')}</td>
                <td className="p-3.5 text-[#263238]">{p.trackedPropertiesLimit} Units</td>
                <td className="p-3.5 text-[#263238]">{p.reportsPerMonth}</td>
                <td className="p-3.5 font-sans">
                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-300 text-[10px] font-mono font-bold">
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

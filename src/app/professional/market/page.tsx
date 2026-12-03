'use client';

import { TrendingUp, BarChart2, MapPin, Download } from 'lucide-react';
import { AHMEDABAD_LOCALITIES } from '@/lib/real-estate/constants';

export default function ProfessionalMarketPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DDE2DB] pb-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#173C32] font-bold">
            Empirical Market Matrix
          </span>
          <h1 className="font-display text-2xl font-bold text-[#263238]">
            Ahmedabad Transaction Velocity & Absorption
          </h1>
        </div>

        <button
          onClick={() => alert('Exporting full Excel transaction evidence dataset for professional subscribers.')}
          className="px-3.5 py-2 bg-[#173C32] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#102B24] shadow-xs"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export Excel Dataset (.xlsx)</span>
        </button>
      </div>

      <div className="bg-white border border-[#DDE2DB] overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#EEF0EA] border-b border-[#DDE2DB] text-[#263238]">
              <th className="p-3.5 font-bold uppercase tracking-wider">Locality</th>
              <th className="p-3.5 font-bold uppercase tracking-wider">Zone</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Weighted ₹/Sq Ft</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Quarterly Volume</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Rental Yield</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">1-Yr Growth</th>
              <th className="p-3.5 font-bold uppercase tracking-wider font-mono">RERA Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DDE2DB]/50 font-mono">
            {AHMEDABAD_LOCALITIES.map((loc) => (
              <tr key={loc.slug} className="hover:bg-[#EEF0EA]/40 transition-colors">
                <td className="p-3.5 font-sans font-bold text-[#263238]">{loc.name}</td>
                <td className="p-3.5 font-sans text-[#68736D]">{loc.zone}</td>
                <td className="p-3.5 font-bold text-[#263238]">₹{loc.avgPriceSqFt.toLocaleString('en-IN')}</td>
                <td className="p-3.5 text-[#263238]">{loc.transactionVolumeQuarter} units</td>
                <td className="p-3.5 text-[#173C32] font-bold">{loc.grossRentalYield}%</td>
                <td className="p-3.5 text-[#173C32]">+{loc.historicalGrowth1Yr}%</td>
                <td className="p-3.5 text-[#263238]">{loc.reraRegisteredShare}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

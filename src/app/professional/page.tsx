'use client';

import Link from 'next/link';
import { Users, FileBarChart, TrendingUp, Building, ArrowUpRight, Plus } from 'lucide-react';

export default function ProfessionalOverviewPage() {
  const clients = [
    { id: 'cli-01', name: 'Dr. Vikram Patel & Family', propertiesCount: 4, aumLakhs: 412, city: 'Ahmedabad' },
    { id: 'cli-02', name: 'Aashna Shah Family Trust', propertiesCount: 7, aumLakhs: 840, city: 'Ahmedabad / GIFT City' },
    { id: 'cli-03', name: 'Kiran Desai (NRI Portfolio)', propertiesCount: 3, aumLakhs: 295, city: 'Ahmedabad' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DDE2DB] pb-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#173C32] font-bold">
            Institutional Advisory Console
          </span>
          <h1 className="font-editorial text-2xl font-normal text-[#263238]">
            Professional Portfolio Dashboard
          </h1>
        </div>

        <Link
          href="/professional/clients?action=new"
          className="h-10 px-4 bg-[#173C32] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 hover:bg-[#102B24]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Onboard Client</span>
        </Link>
      </div>

      {/* Aggregate Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DDE2DB] p-5 space-y-1">
          <span className="text-[11px] font-mono text-[#68736D] uppercase tracking-wider">
            Total Monitored AUM
          </span>
          <div className="font-mono text-2xl font-bold text-[#263238] tabular-nums">
            ₹15.47 Cr
          </div>
          <p className="text-[11px] text-[#173C32] font-mono">14 Monitored Properties</p>
        </div>

        <div className="bg-white border border-[#DDE2DB] p-5 space-y-1">
          <span className="text-[11px] font-mono text-[#68736D] uppercase tracking-wider">
            Active Advisory Clients
          </span>
          <div className="font-mono text-2xl font-bold text-[#263238] tabular-nums">
            3 Accounts
          </div>
          <p className="text-[11px] text-[#68736D] font-mono">150 Unit Limit</p>
        </div>

        <div className="bg-white border border-[#DDE2DB] p-5 space-y-1">
          <span className="text-[11px] font-mono text-[#68736D] uppercase tracking-wider">
            Reports Dispatched
          </span>
          <div className="font-mono text-2xl font-bold text-[#263238] tabular-nums">
            12 / 50
          </div>
          <p className="text-[11px] text-[#173C32] font-mono">Current Billing Month</p>
        </div>

        <div className="bg-white border border-[#DDE2DB] p-5 space-y-1">
          <span className="text-[11px] font-mono text-[#68736D] uppercase tracking-wider">
            Average Portfolio Yield
          </span>
          <div className="font-mono text-2xl font-bold text-[#173C32] tabular-nums">
            3.6%
          </div>
          <p className="text-[11px] text-[#68736D] font-mono">Net of AUDA municipal taxes</p>
        </div>
      </div>

      {/* Client Portfolios Table */}
      <div className="bg-white border border-[#DDE2DB] p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#DDE2DB]/50 pb-3">
          <h2 className="font-editorial text-lg font-normal text-[#263238]">
            Segregated Client Portfolios
          </h2>
          <Link
            href="/professional/clients"
            className="text-xs font-semibold text-[#173C32] hover:underline flex items-center gap-1"
          >
            <span>Manage All Clients</span>
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="divide-y divide-[#DDE2DB]/50 text-xs">
          {clients.map((cli) => (
            <div key={cli.id} className="py-3 flex items-center justify-between hover:bg-[#EEF0EA]/40 px-2 transition-colors">
              <div>
                <p className="font-bold text-[#263238]">{cli.name}</p>
                <p className="text-[11px] text-[#68736D] font-mono">{cli.city} • {cli.propertiesCount} properties</p>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-mono font-bold text-[#263238] tabular-nums">₹{(cli.aumLakhs / 100).toFixed(2)} Cr</span>
                <Link
                  href={`/professional/clients?id=${cli.id}`}
                  className="h-8 px-3 bg-[#173C32] text-white text-[11px] font-bold uppercase tracking-wider inline-flex items-center hover:bg-[#102B24]"
                >
                  Portfolio
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

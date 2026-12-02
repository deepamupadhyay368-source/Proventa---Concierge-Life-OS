'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Users,
  Search,
  RefreshCw,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Layers,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';

export default function ConciergeCustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadCustomers() {
    try {
      setLoading(true);
      const params = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await fetch(`/api/concierge/customers${params}`);
      if (res.ok) {
        const json = await res.json();
        setCustomers(json.customers || []);
      }
    } catch (err) {
      console.error('Failed to load customers', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCustomers();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#263238] flex items-center gap-2.5">
            <Users className="h-6 w-6 text-[#A66A20]" />
            <span>Private Clients Directory</span>
          </h1>
          <p className="text-xs text-[#68736D] mt-1">
            Access member profiles, VIP preferences, past booking history, and contact details
          </p>
        </div>

        <button
          onClick={loadCustomers}
          disabled={loading}
          className="flex items-center gap-1.5 text-xs font-medium text-[#263238] hover:text-[#173C32] bg-[#FFFFFF] border border-[#DDE2DB] px-3 py-1.5 rounded-lg hover:bg-[#EEF0EA] transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#68736D]" />
        <input
          type="text"
          placeholder="Search private clients by name, email, or phone number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && loadCustomers()}
          className="w-full bg-[#FFFFFF] border border-[#DDE2DB] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#263238] placeholder-neutral-500 focus:outline-none focus:border-amber-500/50"
        />
      </div>

      {/* Customer List */}
      <div className="bg-[#FFFFFF] border border-[#DDE2DB] rounded-2xl overflow-hidden shadow-lg">
        {loading ? (
          <div className="p-16 text-center text-[#68736D] text-xs">Loading clients...</div>
        ) : customers.length === 0 ? (
          <div className="p-16 text-center text-[#68736D] text-xs">No matching client records found.</div>
        ) : (
          <div className="divide-y divide-[#DDE2DB]">
            {customers.map((c) => (
              <div
                key={c.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#EEF0EA] transition-colors"
              >
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-[#EEF0EA] border border-[#DDE2DB] flex items-center justify-center font-bold text-[#A66A20] text-sm">
                    {c.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#263238]">{c.name}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#B59A70]/15 text-[#A66A20] border border-[#B59A70]/35">
                        {c.membershipTier}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#68736D]">
                      <span className="flex items-center gap-1">
                        <Mail className="h-3 w-3 text-[#68736D]" />
                        <span>{c.email}</span>
                      </span>
                      {c.phone && (
                        <span className="flex items-center gap-1 font-mono">
                          <Phone className="h-3 w-3 text-[#68736D]" />
                          <span>{c.phone}</span>
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-[#68736D]" />
                        <span>{c.city}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 self-end sm:self-center">
                  <div className="text-right text-xs">
                    <div className="font-mono font-bold text-[#263238]">{c.tasksCount} Requests</div>
                    <div className="text-[10px] text-[#68736D]">Lifetime handled</div>
                  </div>
                  <Link
                    href={`/concierge/tasks?search=${encodeURIComponent(c.name)}`}
                    className="px-3 py-1.5 bg-[#EEF0EA] hover:bg-[#DDE2DB] border border-[#DDE2DB] rounded-lg text-xs font-medium text-[#263238] hover:text-[#173C32] flex items-center gap-1 transition-colors"
                  >
                    <span>View Tasks</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

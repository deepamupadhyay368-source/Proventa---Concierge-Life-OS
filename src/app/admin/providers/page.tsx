'use client';

import { useState, useEffect } from 'react';
import { Store, CheckCircle2, Plus, Phone, Globe, MapPin, Cpu, ShieldCheck, AlertCircle, RefreshCw } from 'lucide-react';

export default function AdminProvidersPage() {
  const [activeTab, setActiveTab] = useState<'LOCAL_NETWORK' | 'GATEWAY_INTEGRATIONS' | 'TRANSACTIONS'>('GATEWAY_INTEGRATIONS');
  const [providers, setProviders] = useState<any[]>([]);
  const [gatewayData, setGatewayData] = useState<{
    gatewayProviders?: any[];
    transactions?: any[];
    webhookLogs?: any[];
  }>({});
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [bookingMethod, setBookingMethod] = useState('PHONE');
  const [notes, setNotes] = useState('');
  const [adding, setAdding] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [provRes, gwRes] = await Promise.all([
        fetch('/api/admin/providers'),
        fetch('/api/admin/gateway-integrations'),
      ]);
      const provData = await provRes.json();
      const gwData = await gwRes.json();
      if (provData.providers) setProviders(provData.providers);
      setGatewayData(gwData);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    try {
      const res = await fetch('/api/admin/providers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          categoryId: categoryId || 'cat_dining',
          address,
          phone,
          bookingMethod,
          notes,
        }),
      });
      if (res.ok) {
        setName('');
        setAddress('');
        setPhone('');
        setNotes('');
        loadData();
      }
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#F4EFE6]">Provider Gateway & Partner Operations</h1>
          <p className="text-xs text-neutral-500 mt-0.5">Configure live external connectors, inspect multi-provider routing, and audit transactions.</p>
        </div>
        <button
          onClick={loadData}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-[#111722] border border-[#1E2736] rounded-lg hover:bg-[#0D131D] shadow-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh Status</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#1E2736] pb-2">
        <button
          onClick={() => setActiveTab('GATEWAY_INTEGRATIONS')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'GATEWAY_INTEGRATIONS'
              ? 'bg-[#C8A96E] text-[#0A0E14] shadow-xs'
              : 'text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#161E2B]'
          }`}
        >
          Standard Gateway Connectors
        </button>
        <button
          onClick={() => setActiveTab('TRANSACTIONS')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'TRANSACTIONS'
              ? 'bg-[#C8A96E] text-[#0A0E14] shadow-xs'
              : 'text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#161E2B]'
          }`}
        >
          Live Transaction Ledger ({gatewayData.transactions?.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('LOCAL_NETWORK')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'LOCAL_NETWORK'
              ? 'bg-[#C8A96E] text-[#0A0E14] shadow-xs'
              : 'text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#161E2B]'
          }`}
        >
          Local Verified Network ({providers.length})
        </button>
      </div>

      {/* GATEWAY INTEGRATIONS TAB */}
      {activeTab === 'GATEWAY_INTEGRATIONS' && (
        <div className="space-y-6">
          {/* OPERATIONAL CAPABILITY STATUS (Private Beta) */}
          <div className="bg-[#111722] border border-[#1E2736] text-[#F4EFE6] rounded-[4px] p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#1E2736]">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#C8A96E] font-semibold">Architecture Overview</span>
                <h2 className="text-base font-bold text-[#F4EFE6] mt-0.5">Authoritative Operational Capability Status</h2>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1 rounded-[3px] bg-[#28734D]/10 text-emerald-300 border border-[#28734D]/25">
                <ShieldCheck className="h-3.5 w-3.5" />
                Zero-Fabrication Enforced
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
              {/* Card 1: DUFFEL FLIGHTS */}
              <div className="bg-[#0A0E14] border border-[#1E2736] rounded-[4px] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-[#C4BCB0]">Provider Gateway</span>
                  <span className="px-2 py-0.5 rounded-[3px] text-[10px] font-bold font-mono bg-[#A66A20]/10 text-amber-300 border border-[#A66A20]/25">
                    CONFIGURED_BUT_UNVERIFIED
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#F4EFE6]">DUFFEL FLIGHTS</h3>
                <p className="text-[11px] text-[#C4BCB0] leading-snug">
                  Integrated adapter awaiting live production credentials. Auto-ticketing safely paused; routes to Operations.
                </p>
              </div>

              {/* Card 2: DUFFEL STAYS */}
              <div className="bg-[#0A0E14] border border-[#1E2736] rounded-[4px] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-[#C4BCB0]">Provider Gateway</span>
                  <span className="px-2 py-0.5 rounded-[3px] text-[10px] font-bold font-mono bg-[#A66A20]/10 text-amber-300 border border-[#A66A20]/25">
                    CONFIGURED_BUT_UNVERIFIED
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#F4EFE6]">DUFFEL STAYS</h3>
                <p className="text-[11px] text-[#C4BCB0] leading-snug">
                  Integrated adapter awaiting live production credentials. Stays booking safely paused; routes to Operations.
                </p>
              </div>

              {/* Card 3: CONCIERGE FLIGHT EXECUTION */}
              <div className="bg-[#0A0E14] border border-[#1E2736] rounded-[4px] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-[#C4BCB0]">Execution Desk</span>
                  <span className="px-2 py-0.5 rounded-[3px] text-[10px] font-bold font-mono bg-[#28734D]/10 text-emerald-300 border border-[#28734D]/25">
                    AVAILABLE
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#F4EFE6]">OPERATIONS FLIGHT EXECUTION</h3>
                <p className="text-[11px] text-[#C4BCB0] leading-snug">
                  Verified Operations Aviation Desk with PNR verification, schedule locks, and member ticketing.
                </p>
              </div>

              {/* Card 4: CONCIERGE HOTEL EXECUTION */}
              <div className="bg-[#0A0E14] border border-[#1E2736] rounded-[4px] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-[#C4BCB0]">Execution Desk</span>
                  <span className="px-2 py-0.5 rounded-[3px] text-[10px] font-bold font-mono bg-[#28734D]/10 text-emerald-300 border border-[#28734D]/25">
                    AVAILABLE
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#F4EFE6]">OPERATIONS HOTEL EXECUTION</h3>
                <p className="text-[11px] text-[#C4BCB0] leading-snug">
                  Verified Operations Stays Desk with direct CRS confirmation, room upgrades, and property billing.
                </p>
              </div>
            </div>
          </div>

          {/* Standard Gateway Connectors Grid */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-700">Active Connectors & Gateways</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(gatewayData.gatewayProviders || []).map((gw: any) => (
                <div key={gw.providerKey} className="bg-[#111722] border border-[#1E2736] rounded-xl p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-brand-50 text-brand-900 border border-brand-200/60">
                      {gw.category}
                    </span>
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      gw.status === 'PRODUCTION_ACTIVE' ? 'bg-emerald-950/40 text-emerald-300' :
                      gw.status === 'SANDBOX' ? 'bg-amber-950/40 text-amber-300 border border-amber-700/50/60' :
                      'bg-[#161E2B] text-[#C4BCB0]'
                    }`}>
                      {gw.status === 'SANDBOX' && <Cpu className="h-3 w-3 text-amber-600" />}
                      {gw.status === 'PRODUCTION_ACTIVE' && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                      {gw.status === 'NOT_CONNECTED' && <AlertCircle className="h-3 w-3 text-neutral-400" />}
                      <span>{gw.status}</span>
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[#F4EFE6]">{gw.name}</h3>
                    <p className="text-xs text-neutral-400 font-mono mt-0.5">{gw.providerKey}</p>
                  </div>

                  <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
                    <span>Routing Priority: #{gw.priority}</span>
                    <span className="font-semibold text-neutral-700">{gw.isSandbox ? 'Test Sandbox Active' : 'Live Gateway'}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TRANSACTIONS TAB */}
      {activeTab === 'TRANSACTIONS' && (
        <div className="bg-[#111722] border border-[#1E2736] rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0D131D] border-b border-[#1E2736] text-neutral-500 uppercase font-semibold">
                <tr>
                  <th className="px-4 py-3">Txn ID</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Reference / PNR</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {(gatewayData.transactions || []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-neutral-400">No external transactions recorded yet.</td>
                  </tr>
                ) : (
                  (gatewayData.transactions || []).map((tx: any) => (
                    <tr key={tx.id} className="hover:bg-[#0D131D]/50">
                      <td className="px-4 py-3 font-mono font-medium text-[#F4EFE6]">{tx.transactionId}</td>
                      <td className="px-4 py-3 uppercase text-[10px] font-bold text-brand-800">{tx.service}</td>
                      <td className="px-4 py-3 text-neutral-700 font-medium">{tx.providerName}</td>
                      <td className="px-4 py-3 font-semibold text-[#F4EFE6]">₹{(tx.amount / 100).toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3 font-mono text-[#C4BCB0]">{tx.providerReference || 'Pending'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          tx.status === 'CONFIRMED' ? 'bg-emerald-950/40 text-emerald-300' :
                          tx.status === 'FAILED' ? 'bg-rose-950/40 text-rose-300' :
                          tx.status === 'PROCESSING' ? 'bg-[#C8A96E]/10 text-[#C8A96E]' :
                          'bg-amber-950/40 text-amber-300'
                        }`}>
                          {tx.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-neutral-400">{new Date(tx.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* LOCAL NETWORK TAB */}
      {activeTab === 'LOCAL_NETWORK' && (
        <div className="space-y-6">

      {/* Add Provider Form */}
      <form onSubmit={handleAddProvider} className="bg-[#111722] border border-[#1E2736] rounded-xl p-5 shadow-sm space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-700">Add & Verify New Provider</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[#C4BCB0] font-medium mb-1">Provider Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. The Oberoi, Private Dining Desk"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-[#1E2736] rounded-lg focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[#C4BCB0] font-medium mb-1">Direct Phone</label>
            <input
              type="tel"
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 border border-[#1E2736] rounded-lg focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[#C4BCB0] font-medium mb-1">Booking Method</label>
            <select
              value={bookingMethod}
              onChange={(e) => setBookingMethod(e.target.value)}
              className="w-full px-3 py-2 border border-[#1E2736] rounded-lg bg-[#111722] focus:outline-none"
            >
              <option value="PHONE">Phone Reservation</option>
              <option value="WHATSAPP">WhatsApp Business</option>
              <option value="EMAIL">Email Confirmation</option>
              <option value="API">API Integration</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[#C4BCB0] font-medium mb-1">Address / Venue</label>
            <input
              type="text"
              placeholder="e.g. Dr. Zakir Hussain Marg, New Delhi"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 border border-[#1E2736] rounded-lg focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[#C4BCB0] font-medium mb-1">Concierge Notes</label>
            <input
              type="text"
              placeholder="e.g. 24h notice needed for weekend dinner"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 border border-[#1E2736] rounded-lg focus:outline-none"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={adding}
          className="px-4 py-2 bg-[#C8A96E] text-[#0A0E14] rounded-lg text-xs font-medium hover:bg-[#D9BC84] disabled:opacity-50"
        >
          {adding ? 'Saving...' : 'Add Verified Provider'}
        </button>
      </form>

      {/* Providers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <p className="text-xs text-neutral-400 col-span-3">Loading network...</p>
        ) : (
          providers.map((p) => (
            <div key={p.id} className="bg-[#111722] border border-[#1E2736] rounded-xl p-5 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-brand-800 bg-brand-50 px-2 py-0.5 rounded">
                  {p.category?.name || 'Category'}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300 bg-emerald-950/40 px-2 py-0.5 rounded-full">
                  <CheckCircle2 className="h-3 w-3" /> Score {p.reliabilityScore}%
                </span>
              </div>

              <h3 className="text-sm font-bold text-[#F4EFE6]">{p.name}</h3>
              {p.description && <p className="text-xs text-neutral-500 line-clamp-2">{p.description}</p>}

              <div className="text-xs text-[#C4BCB0] space-y-1 pt-2 border-t border-neutral-100">
                {p.address && (
                  <p className="flex items-center gap-1.5 line-clamp-1">
                    <MapPin className="h-3 w-3 text-neutral-400 flex-shrink-0" />
                    <span>{p.address}</span>
                  </p>
                )}
                {p.phone && (
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3 w-3 text-neutral-400 flex-shrink-0" />
                    <span>{p.phone}</span>
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
        </div>
      )}
    </div>
  );
}

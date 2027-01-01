'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Activity,
  Sliders,
  CheckCircle2,
  AlertCircle,
  FileText,
  DollarSign,
  ShieldCheck,
  RefreshCw,
  Search,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';

export default function AdminValuationsPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingPrice, setEditingPrice] = useState(false);
  const [newPrice, setNewPrice] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/valuations');
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to fetch admin data');
      setData(json);
      if (json.pricingConfigs?.[0]) {
        setNewPrice(json.pricingConfigs[0].priceRupees.toString());
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUpdatePrice = async () => {
    try {
      setActionLoading(true);
      const res = await fetch('/api/admin/valuations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_PRICE',
          newPriceRupees: newPrice,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to update price');
      setEditingPrice(false);
      await fetchData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleApproveReview = async (requestId: string) => {
    if (!confirm('Approve manual valuation review for this property?')) return;
    try {
      setActionLoading(true);
      const res = await fetch('/api/admin/valuations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APPROVE_MANUAL_REVIEW',
          requestId,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to approve');
      await fetchData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRefund = async (requestId: string) => {
    const reason = prompt('Enter refund reason:');
    if (!reason) return;
    try {
      setActionLoading(true);
      const res = await fetch('/api/admin/valuations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'PROCESS_REFUND',
          requestId,
          refundReason: reason,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to refund');
      await fetchData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center font-mono text-xs text-[#C4BCB0] flex items-center justify-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin text-[#C8A96E]" />
        <span>Loading Administrative Operations...</span>
      </div>
    );
  }

  const { requests = [], stats = {}, pricingConfigs = [], methodology } = data || {};
  const currentPricing = pricingConfigs[0] || { priceRupees: 999 };

  return (
    <div className="space-y-8 font-sans">
      
      {/* Header */}
      <div className="border-b border-[#1E2736] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#C8A96E] font-bold">
            PROVENTA Operations &bull; Valuation Desk
          </span>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#F4EFE6]">
            Valuation Engine & Requests Console
          </h1>
          <p className="text-xs text-[#C4BCB0] mt-1">
            Real-time audit trail of client valuation requests, payment capture verification, evidence ledger matches, and pricing controls.
          </p>
        </div>

        <button
          onClick={fetchData}
          className="h-9 px-4 border border-[#1E2736] text-xs font-mono uppercase tracking-wider text-[#F4EFE6] hover:bg-[#161E2B] flex items-center gap-2"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono text-xs">
        <div className="p-4 bg-[#111722] border border-[#1E2736]">
          <span className="text-[10px] uppercase text-[#C4BCB0] block">Total Valuation Requests</span>
          <span className="font-editorial text-2xl font-bold text-[#F4EFE6] mt-1 block">
            {stats.totalRequests || 0}
          </span>
        </div>

        <div className="p-4 bg-[#111722] border border-[#1E2736]">
          <span className="text-[10px] uppercase text-[#C4BCB0] block">Paid / Captured</span>
          <span className="font-editorial text-2xl font-bold text-[#C8A96E] mt-1 block">
            {stats.paidRequests || 0}
          </span>
        </div>

        <div className="p-4 bg-[#111722] border border-[#1E2736]">
          <span className="text-[10px] uppercase text-[#C4BCB0] block">Manual Review Queue</span>
          <span className="font-editorial text-2xl font-bold text-amber-300 mt-1 block">
            {stats.manualReviewQueue || 0}
          </span>
        </div>

        <div className="p-4 bg-[#111722] border border-[#1E2736]">
          <span className="text-[10px] uppercase text-[#C4BCB0] block">Registered Deeds Indexed</span>
          <span className="font-editorial text-2xl font-bold text-[#F4EFE6] mt-1 block">
            {stats.totalTransactions || 0}
          </span>
        </div>
      </div>

      {/* Central Pricing Control Panel */}
      <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-4">
        <div className="border-b border-[#1E2736] pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-[#C8A96E]" />
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-[#F4EFE6]">
              Centrally Configured Report Pricing
            </h2>
          </div>
          <span className="text-[10px] font-mono text-[#C8A96E] font-bold">Database Backed</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs font-mono">
          <div>
            <span className="text-[#C4BCB0] block text-[10px] uppercase">Plan Specification</span>
            <span className="font-bold text-[#F4EFE6] text-sm">{currentPricing.name || 'RESIDENTIAL_STANDARD'}</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-baseline gap-1">
              <span className="text-[#C4BCB0] text-xs">Official Price:</span>
              {editingPrice ? (
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="w-24 h-8 px-2 border border-[#C8A96E] font-bold text-sm"
                />
              ) : (
                <span className="font-editorial text-2xl font-bold text-[#F4EFE6]">
                  ₹{currentPricing.priceRupees}
                </span>
              )}
            </div>

            {editingPrice ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleUpdatePrice}
                  disabled={actionLoading}
                  className="h-8 px-3 bg-[#C8A96E] text-[#0A0E14] text-[11px] font-bold uppercase hover:bg-[#C8A96E]/90"
                >
                  Save
                </button>
                <button
                  onClick={() => setEditingPrice(false)}
                  className="h-8 px-3 border border-[#1E2736] text-[11px] uppercase hover:bg-[#161E2B]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setEditingPrice(true)}
                className="h-8 px-3 border border-[#1E2736] text-[11px] uppercase text-[#F4EFE6] hover:bg-[#161E2B]"
              >
                Edit Price
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Valuation Requests Table */}
      <div className="bg-[#111722] border border-[#1E2736] space-y-4 p-6">
        <div className="border-b border-[#1E2736] pb-3 flex items-center justify-between">
          <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-[#F4EFE6] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#C8A96E]" />
            <span>Valuation Requests Ledger</span>
          </h2>
          <span className="text-[10px] font-mono text-[#C4BCB0]">Showing latest 50 submissions</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#0D131D] border-b border-[#1E2736] text-[#F4EFE6] text-[10px] uppercase">
              <tr>
                <th className="p-3">Reference</th>
                <th className="p-3">Client</th>
                <th className="p-3">Property</th>
                <th className="p-3">Carpet Area</th>
                <th className="p-3">Status</th>
                <th className="p-3">Payment</th>
                <th className="p-3 text-right">Derived Midpoint</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2736]">
              {requests.map((req: any) => (
                <tr key={req.id} className="hover:bg-[#161E2B]/40 transition-colors">
                  <td className="p-3 font-bold text-[#F4EFE6]">{req.referenceNo}</td>
                  <td className="p-3 text-[#C4BCB0] font-sans">
                    <span className="block text-[#F4EFE6] font-medium">{req.user?.name || 'Client'}</span>
                    <span className="text-[10px] text-[#C4BCB0]">{req.user?.email}</span>
                  </td>
                  <td className="p-3 font-sans">
                    <span className="text-[#F4EFE6] font-medium block">
                      {req.bhk} BHK &bull; {req.locality?.name}
                    </span>
                    <span className="text-[10px] text-[#C4BCB0] truncate block max-w-xs">{req.address}</span>
                  </td>
                  <td className="p-3 font-bold">{req.carpetAreaSqFt} sq.ft</td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        req.status === 'COMPLETED'
                          ? 'bg-emerald-950/50 text-emerald-300'
                          : req.status === 'MANUAL_REVIEW'
                          ? 'bg-amber-950/50 text-amber-300'
                          : req.status === 'PAID'
                          ? 'bg-[#C8A96E]/15 text-[#C8A96E]'
                          : 'bg-[#161E2B] text-[#C4BCB0]'
                      }`}
                    >
                      {req.status}
                    </span>
                  </td>
                  <td className="p-3">
                    <span
                      className={`text-[10px] font-bold uppercase ${
                        req.payment?.status === 'CAPTURED' ? 'text-[#C8A96E]' : 'text-[#C4BCB0]'
                      }`}
                    >
                      {req.payment?.status || 'PENDING'}
                    </span>
                  </td>
                  <td className="p-3 text-right font-bold text-[#F4EFE6]">
                    {req.valuation?.estimatedMidpointLakhs ? `₹${req.valuation.estimatedMidpointLakhs}L` : '—'}
                  </td>
                  <td className="p-3 text-right space-x-2">
                    {req.status === 'COMPLETED' ? (
                      <Link
                        href={`/price/report/${req.id}`}
                        target="_blank"
                        className="inline-block px-2.5 py-1 bg-[#C8A96E] text-[#0A0E14] text-[10px] uppercase hover:bg-[#D9BC84]"
                      >
                        Inspect
                      </Link>
                    ) : (
                      <Link
                        href={`/price/preview/${req.id}`}
                        target="_blank"
                        className="inline-block px-2.5 py-1 border border-[#1E2736] text-[10px] uppercase hover:bg-[#161E2B]"
                      >
                        Preview
                      </Link>
                    )}

                    {req.status === 'MANUAL_REVIEW' && (
                      <button
                        onClick={() => handleApproveReview(req.id)}
                        disabled={actionLoading}
                        className="px-2 py-1 bg-emerald-700 text-white text-[10px] uppercase font-bold"
                      >
                        Approve
                      </button>
                    )}

                    {req.payment?.status === 'CAPTURED' && (
                      <button
                        onClick={() => handleRefund(req.id)}
                        disabled={actionLoading}
                        className="px-2 py-1 border border-rose-700/50 text-rose-300 text-[10px] uppercase hover:bg-rose-950/40"
                      >
                        Refund
                      </button>
                    )}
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

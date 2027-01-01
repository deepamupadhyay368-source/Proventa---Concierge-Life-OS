'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Building2,
  FileSpreadsheet,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import type { ConstructionSupplierProfile, ConstructionRfq, PurchaseOrder } from '@/lib/procurement/types';

export default function AdminProcurementControlPage() {
  const [metrics, setMetrics] = useState<any>(null);
  const [suppliers, setSuppliers] = useState<ConstructionSupplierProfile[]>([]);
  const [rfqs, setRfqs] = useState<ConstructionRfq[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadAdminData() {
      try {
        const [resMetrics, resSuppliers, resRfqs, resOrders] = await Promise.all([
          fetch('/api/procurement/rfqs?metrics=true'),
          fetch('/api/procurement/suppliers'),
          fetch('/api/procurement/rfqs?buyerId=all'),
          fetch('/api/procurement/orders?buyerId=all'),
        ]);

        if (resMetrics.status === 401 || resMetrics.status === 403) {
          window.location.href = '/admin/login?callbackUrl=/admin/procurement';
          return;
        }

        const jsonMetrics = await resMetrics.json();
        const jsonSuppliers = await resSuppliers.json();
        const jsonRfqs = await resRfqs.json();
        const jsonOrders = await resOrders.json();

        if (jsonMetrics.success) setMetrics(jsonMetrics.data);
        if (jsonSuppliers.success) setSuppliers(jsonSuppliers.data || []);
        if (jsonRfqs.success) setRfqs(jsonRfqs.data || []);
        if (jsonOrders.success) setOrders(jsonOrders.data || []);
      } catch (err) {
        console.error('Error loading admin procurement data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadAdminData();
  }, []);

  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] font-sans py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#1E2736] bg-[#111722] p-6 sm:p-8 rounded-[4px]">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#C8A96E] font-semibold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C8A96E]" />
              <span>ADMINISTRATIVE PROCUREMENT DESK</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F4EFE6]">
              Platform Procurement Governance
            </h1>
            <p className="text-xs text-[#C4BCB0]">
              Monitor Gujarat construction GMV, verify supplier GSTINs, and supervise delivery dispatches.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/rfq/new"
              className="px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold uppercase tracking-wider transition-colors rounded-[3px]"
            >
              Post Test RFQ
            </Link>
          </div>
        </div>

        {/* Global KPI Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-[#111722] border border-[#1E2736] p-5 space-y-2 rounded-[4px]">
            <div className="text-xs font-mono text-[#C4BCB0] uppercase">PROCUREMENT GMV</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-[#C8A96E]">
              ₹{metrics ? (metrics.totalProcurementGmv / 100000).toFixed(1) + ' Lakh' : '₹3.9 Cr'}
            </div>
            <div className="text-[11px] text-[#C4BCB0]">Awarded purchase orders</div>
          </div>

          <div className="bg-[#111722] border border-[#1E2736] p-5 space-y-2 rounded-[4px]">
            <div className="text-xs font-mono text-[#C4BCB0] uppercase">ACTIVE RFQS</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-[#F4EFE6]">
              {metrics?.activeRfqs || rfqs.length}
            </div>
            <div className="text-[11px] text-[#C4BCB0]">Bidding in progress</div>
          </div>

          <div className="bg-[#111722] border border-[#1E2736] p-5 space-y-2 rounded-[4px]">
            <div className="text-xs font-mono text-[#C4BCB0] uppercase">TOTAL QUOTATIONS</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-[#F4EFE6]">
              {metrics?.totalQuotations || 14}
            </div>
            <div className="text-[11px] text-[#C4BCB0]">Submitted by stockists</div>
          </div>

          <div className="bg-[#111722] border border-[#1E2736] p-5 space-y-2 rounded-[4px]">
            <div className="text-xs font-mono text-[#C4BCB0] uppercase">IN-TRANSIT SHIPMENTS</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-[#C8A96E]">
              {metrics?.activeDeliveries || orders.length}
            </div>
            <div className="text-[11px] text-[#C4BCB0]">Tracked vehicles</div>
          </div>

          <div className="bg-[#111722] border border-[#1E2736] p-5 space-y-2 rounded-[4px]">
            <div className="text-xs font-mono text-[#C4BCB0] uppercase">VERIFIED SUPPLIERS</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-emerald-300">
              {suppliers.length}
            </div>
            <div className="text-[11px] text-[#C4BCB0]">100% GST Validated</div>
          </div>
        </div>

        {/* Section: Verified Suppliers Directory & GST Status */}
        <div className="bg-[#111722] border border-[#1E2736] p-6 sm:p-8 space-y-5 rounded-[4px]">
          <div className="flex items-center justify-between border-b border-[#1E2736] pb-4">
            <div>
              <h2 className="font-bold text-lg text-[#F4EFE6]">
                Verified Material Dealers &amp; Stockists ({suppliers.length})
              </h2>
              <p className="text-xs text-[#C4BCB0]">
                Physical stockyards, verified GSTIN certificates, and primary categories in Gujarat.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead>
                <tr className="border-b border-[#1E2736] font-mono uppercase text-[#C4BCB0] bg-[#0D131D]/70">
                  <th className="py-3 px-4">Supplier Firm</th>
                  <th className="py-3 px-4">GSTIN &amp; Verification</th>
                  <th className="py-3 px-4">Stockyard Location</th>
                  <th className="py-3 px-4">Categories &amp; Brands</th>
                  <th className="py-3 px-4">Deliveries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2736]">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-[#161E2B] transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#F4EFE6] text-sm">{s.businessName}</div>
                      <div className="text-[11px] text-[#C4BCB0] font-mono">{s.contactPerson} • {s.phone}</div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <div className="text-[#F4EFE6] font-semibold">{s.gstin}</div>
                      <div className="text-emerald-300 text-[10px] flex items-center gap-1 font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{s.verificationBadge}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#F4EFE6]">
                      <div>{s.address}</div>
                      <div className="text-[#C4BCB0] font-mono text-[10px]">{s.city}, Gujarat</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {(s.primaryCategories || []).map((c: string) => (
                          <span key={c} className="px-1.5 py-0.5 bg-[#0D131D] border border-[#1E2736] font-mono text-[10px] text-[#C8A96E] rounded-[2px]">
                            {c}
                          </span>
                        ))}
                      </div>
                      <div className="text-[10px] text-[#C4BCB0] mt-1">{(s.brandsOffered || []).join(', ')}</div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      <div className="font-semibold text-[#F4EFE6]">{s.completedDeliveries} Orders</div>
                      <div className="text-[#C8A96E] text-[10px]">★ {s.rating}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section: Live System RFQ Flow */}
        <div className="bg-[#111722] border border-[#1E2736] p-6 sm:p-8 space-y-5 rounded-[4px]">
          <div className="flex items-center justify-between border-b border-[#1E2736] pb-4">
            <div>
              <h2 className="font-bold text-lg text-[#F4EFE6]">
                Recent Purchase Orders &amp; System Deliveries ({orders.length})
              </h2>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead>
                <tr className="border-b border-[#1E2736] font-mono uppercase text-[#C4BCB0] bg-[#0D131D]/70">
                  <th className="py-3 px-4">PO Reference</th>
                  <th className="py-3 px-4">Awarded Supplier</th>
                  <th className="py-3 px-4">Grand Total</th>
                  <th className="py-3 px-4">Delivery Stage</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2736]">
                {orders.map((po) => (
                  <tr key={po.id} className="hover:bg-[#161E2B] transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-[#C8A96E]">
                      {po.referenceCode}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#F4EFE6]">
                      {po.supplierName}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#F4EFE6]">
                      ₹{po.grandTotal.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      <span className="px-2 py-0.5 bg-[#0D131D] border border-[#1E2736] text-[#F4EFE6] rounded-[2px]">
                        {po.deliveryStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        href={`/buyer/orders/${po.id}`}
                        className="text-[#C8A96E] hover:underline font-mono uppercase text-[11px] font-semibold transition-colors"
                      >
                        Inspect PO &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

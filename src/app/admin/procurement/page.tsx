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
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] font-sans py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#DDE2DB] bg-[#FFFFFF] p-6 sm:p-8 rounded-[4px]">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#B59A70] font-semibold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5 text-[#173C32]" />
              <span>ADMINISTRATIVE PROCUREMENT DESK</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#263238]">
              Platform Procurement Governance
            </h1>
            <p className="text-xs text-[#68736D]">
              Monitor Gujarat construction GMV, verify supplier GSTINs, and supervise delivery dispatches.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/rfq/new"
              className="px-4 py-2 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] text-xs font-semibold uppercase tracking-wider transition-colors rounded-[3px]"
            >
              Post Test RFQ
            </Link>
          </div>
        </div>

        {/* Global KPI Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-[#FFFFFF] border border-[#DDE2DB] p-5 space-y-2 rounded-[4px]">
            <div className="text-xs font-mono text-[#68736D] uppercase">PROCUREMENT GMV</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-[#173C32]">
              ₹{metrics ? (metrics.totalProcurementGmv / 100000).toFixed(1) + ' Lakh' : '₹3.9 Cr'}
            </div>
            <div className="text-[11px] text-[#68736D]">Awarded purchase orders</div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#DDE2DB] p-5 space-y-2 rounded-[4px]">
            <div className="text-xs font-mono text-[#68736D] uppercase">ACTIVE RFQS</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-[#263238]">
              {metrics?.activeRfqs || rfqs.length}
            </div>
            <div className="text-[11px] text-[#68736D]">Bidding in progress</div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#DDE2DB] p-5 space-y-2 rounded-[4px]">
            <div className="text-xs font-mono text-[#68736D] uppercase">TOTAL QUOTATIONS</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-[#263238]">
              {metrics?.totalQuotations || 14}
            </div>
            <div className="text-[11px] text-[#68736D]">Submitted by stockists</div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#DDE2DB] p-5 space-y-2 rounded-[4px]">
            <div className="text-xs font-mono text-[#68736D] uppercase">IN-TRANSIT SHIPMENTS</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-[#B59A70]">
              {metrics?.activeDeliveries || orders.length}
            </div>
            <div className="text-[11px] text-[#68736D]">Tracked vehicles</div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#DDE2DB] p-5 space-y-2 rounded-[4px]">
            <div className="text-xs font-mono text-[#68736D] uppercase">VERIFIED SUPPLIERS</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-[#28734D]">
              {suppliers.length}
            </div>
            <div className="text-[11px] text-[#68736D]">100% GST Validated</div>
          </div>
        </div>

        {/* Section: Verified Suppliers Directory & GST Status */}
        <div className="bg-[#FFFFFF] border border-[#DDE2DB] p-6 sm:p-8 space-y-5 rounded-[4px]">
          <div className="flex items-center justify-between border-b border-[#DDE2DB] pb-4">
            <div>
              <h2 className="font-bold text-lg text-[#263238]">
                Verified Material Dealers &amp; Stockists ({suppliers.length})
              </h2>
              <p className="text-xs text-[#68736D]">
                Physical stockyards, verified GSTIN certificates, and primary categories in Gujarat.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead>
                <tr className="border-b border-[#DDE2DB] font-mono uppercase text-[#68736D] bg-[#EEF0EA]/70">
                  <th className="py-3 px-4">Supplier Firm</th>
                  <th className="py-3 px-4">GSTIN &amp; Verification</th>
                  <th className="py-3 px-4">Stockyard Location</th>
                  <th className="py-3 px-4">Categories &amp; Brands</th>
                  <th className="py-3 px-4">Deliveries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE2DB]">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F7F7F2] transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#263238] text-sm">{s.businessName}</div>
                      <div className="text-[11px] text-[#68736D] font-mono">{s.contactPerson} • {s.phone}</div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <div className="text-[#263238] font-semibold">{s.gstin}</div>
                      <div className="text-[#28734D] text-[10px] flex items-center gap-1 font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{s.verificationBadge}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#263238]">
                      <div>{s.address}</div>
                      <div className="text-[#68736D] font-mono text-[10px]">{s.city}, Gujarat</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {(s.primaryCategories || []).map((c: string) => (
                          <span key={c} className="px-1.5 py-0.5 bg-[#EEF0EA] border border-[#DDE2DB] font-mono text-[10px] text-[#173C32] rounded-[2px]">
                            {c}
                          </span>
                        ))}
                      </div>
                      <div className="text-[10px] text-[#68736D] mt-1">{(s.brandsOffered || []).join(', ')}</div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      <div className="font-semibold text-[#263238]">{s.completedDeliveries} Orders</div>
                      <div className="text-[#B59A70] text-[10px]">★ {s.rating}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section: Live System RFQ Flow */}
        <div className="bg-[#FFFFFF] border border-[#DDE2DB] p-6 sm:p-8 space-y-5 rounded-[4px]">
          <div className="flex items-center justify-between border-b border-[#DDE2DB] pb-4">
            <div>
              <h2 className="font-bold text-lg text-[#263238]">
                Recent Purchase Orders &amp; System Deliveries ({orders.length})
              </h2>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead>
                <tr className="border-b border-[#DDE2DB] font-mono uppercase text-[#68736D] bg-[#EEF0EA]/70">
                  <th className="py-3 px-4">PO Reference</th>
                  <th className="py-3 px-4">Awarded Supplier</th>
                  <th className="py-3 px-4">Grand Total</th>
                  <th className="py-3 px-4">Delivery Stage</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE2DB]">
                {orders.map((po) => (
                  <tr key={po.id} className="hover:bg-[#F7F7F2] transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-[#173C32]">
                      {po.referenceCode}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#263238]">
                      {po.supplierName}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#263238]">
                      ₹{po.grandTotal.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      <span className="px-2 py-0.5 bg-[#EEF0EA] border border-[#DDE2DB] text-[#263238] rounded-[2px]">
                        {po.deliveryStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        href={`/buyer/orders/${po.id}`}
                        className="text-[#173C32] hover:underline font-mono uppercase text-[11px] font-semibold transition-colors"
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

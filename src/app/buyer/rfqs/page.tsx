'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileSpreadsheet,
  PlusCircle,
  ArrowRight,
  Building2,
  Calendar,
  MapPin,
  Clock,
  Layers,
  CheckCircle2,
  AlertCircle,
  Filter,
} from 'lucide-react';
import type { ConstructionRfq } from '@/lib/procurement/types';

export default function BuyerRfqsPage() {
  const [rfqs, setRfqs] = useState<ConstructionRfq[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<string>('ALL');

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const res = await fetch('/api/procurement/rfqs?buyerId=all');
        const json = await res.json();
        if (json.success) {
          setRfqs(json.data || []);
        }
      } catch (err) {
        console.error('Error loading RFQs:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const filteredRfqs = rfqs.filter((rfq) => {
    if (activeFilter === 'ALL') return true;
    if (activeFilter === 'OPEN') return rfq.status === 'OPEN' || rfq.status === 'SUPPLIERS_INVITED';
    if (activeFilter === 'QUOTES') return rfq.status === 'QUOTATIONS_RECEIVED' || (rfq.quotationIds && rfq.quotationIds.length > 0);
    if (activeFilter === 'PO_ISSUED') return rfq.status === 'PO_ISSUED';
    if (activeFilter === 'FULFILLED') return rfq.status === 'FULFILLED';
    if (activeFilter === 'CANCELLED') return rfq.status === 'CANCELLED';
    return true;
  });

  const getStatusBadge = (status: string, quotesCount: number) => {
    switch (status) {
      case 'OPEN':
      case 'SUPPLIERS_INVITED':
        return (
          <span className="font-mono text-[11px] px-2.5 py-1 bg-[#EEF0EA] border border-[#173C32]/40 text-[#173C32] rounded-sm uppercase tracking-wider font-bold">
            {quotesCount > 0 ? `${quotesCount} Quotes Received` : 'Awaiting Quotations'}
          </span>
        );
      case 'QUOTATIONS_RECEIVED':
        return (
          <span className="font-mono text-[11px] px-2.5 py-1 bg-[#A66A20]/10 border border-[#B59A70]/35 text-[#A66A20] rounded-sm uppercase tracking-wider font-bold">
            Ready to Compare ({quotesCount})
          </span>
        );
      case 'PO_ISSUED':
        return (
          <span className="font-mono text-[11px] px-2.5 py-1 bg-[#28734D]/10 border border-emerald-500/40 text-[#28734D] rounded-sm uppercase tracking-wider font-bold">
            PO Issued
          </span>
        );
      case 'FULFILLED':
        return (
          <span className="font-mono text-[11px] px-2.5 py-1 bg-blue-950/60 border border-blue-500/40 text-blue-400 rounded-sm uppercase tracking-wider font-bold">
            Fulfilled
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="font-mono text-[11px] px-2.5 py-1 bg-red-950/60 border border-red-500/40 text-red-400 rounded-sm uppercase tracking-wider font-bold">
            Cancelled
          </span>
        );
      default:
        return (
          <span className="font-mono text-[11px] px-2.5 py-1 bg-[#EEF0EA] text-[#68736D] rounded-sm uppercase tracking-wider">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] font-sans py-10">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#DDE2DB] pb-6 bg-[#FFFFFF] p-6 sm:p-8 border shadow-sm rounded-sm">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#173C32] font-bold uppercase tracking-wider">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>MATERIAL PROCUREMENT SCHEDULES</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#263238] font-heading">
              Material Requirements &amp; RFQs
            </h1>
            <p className="text-xs text-[#68736D]">
              Manage procurement requisitions, review incoming supplier bids, and compare landed costs.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/rfq/new"
              className="px-5 py-2.5 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] font-bold text-xs uppercase tracking-wider transition-colors flex items-center gap-2 shadow-sm rounded-sm"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Create New Requirement</span>
            </Link>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#DDE2DB] pb-4">
          {[
            { id: 'ALL', label: 'All RFQs', count: rfqs.length },
            { id: 'OPEN', label: 'Open', count: rfqs.filter((r) => r.status === 'OPEN' || r.status === 'SUPPLIERS_INVITED').length },
            { id: 'QUOTES', label: 'Quotations Received', count: rfqs.filter((r) => (r.quotationIds?.length || 0) > 0).length },
            { id: 'PO_ISSUED', label: 'PO Issued', count: rfqs.filter((r) => r.status === 'PO_ISSUED').length },
            { id: 'FULFILLED', label: 'Fulfilled', count: rfqs.filter((r) => r.status === 'FULFILLED').length },
            { id: 'CANCELLED', label: 'Cancelled', count: rfqs.filter((r) => r.status === 'CANCELLED').length },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider rounded-sm transition-colors flex items-center gap-1.5 ${
                activeFilter === tab.id
                  ? 'bg-[#173C32] text-[#FFFFFF] font-bold'
                  : 'bg-[#FFFFFF] text-[#68736D] hover:text-[#263238] border border-[#DDE2DB]'
              }`}
            >
              <span>{tab.label}</span>
              <span className="text-[10px] px-1.5 py-0.2 bg-[#EEF0EA] rounded-xs">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* RFQ List */}
        {loading ? (
          <div className="py-16 text-center text-xs font-mono text-[#68736D] bg-[#FFFFFF] border border-[#DDE2DB] rounded-sm">
            Loading procurement requirements...
          </div>
        ) : filteredRfqs.length === 0 ? (
          <div className="py-16 text-center space-y-4 bg-[#FFFFFF] border border-[#DDE2DB] p-8 rounded-sm">
            <FileSpreadsheet className="w-10 h-10 text-[#414957] mx-auto" />
            <h3 className="font-heading font-black text-lg uppercase text-[#263238]">
              No Requirements Found
            </h3>
            <p className="text-xs text-[#68736D] max-w-md mx-auto">
              {activeFilter === 'ALL'
                ? 'You have not created any material requirements yet. Create your first RFQ to invite verified suppliers.'
                : `No requirements matching the "${activeFilter}" filter.`}
            </p>
            <Link
              href="/rfq/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] font-bold text-xs uppercase tracking-wider transition-colors rounded-sm shadow-sm"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Create First RFQ</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredRfqs.map((rfq) => {
              const quoteCount = rfq.quotationIds?.length || 0;
              return (
                <div
                  key={rfq.id}
                  className="bg-[#FFFFFF] border border-[#DDE2DB] p-6 hover:border-[#173C32] transition-colors rounded-sm space-y-4"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#DDE2DB] pb-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="font-mono text-xs font-bold text-[#263238] px-2 py-0.5 bg-[#EEF0EA] border border-[#DDE2DB] rounded-sm">
                        {rfq.referenceCode}
                      </span>
                      {getStatusBadge(rfq.status, quoteCount)}
                      <span className="text-xs text-[#68736D] flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#173C32]" />
                        <span>{rfq.delivery?.siteName || rfq.delivery?.city || 'Project Site'}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs font-mono text-[#68736D]">
                      {rfq.requiredDeliveryDate && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>Required: {new Date(rfq.requiredDeliveryDate).toLocaleDateString('en-IN')}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <h3 className="font-heading font-black text-lg text-[#263238]">
                        {rfq.title}
                      </h3>

                      <div className="flex flex-wrap gap-2 text-xs">
                        {rfq.items.map((it, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-1 bg-[#F7F7F2] border border-[#DDE2DB] font-mono text-[11px] text-[#263238] rounded-sm"
                          >
                            <strong className="text-[#263238]">{it.materialName}</strong>: {it.quantity} {it.unit}
                            {it.gradeOrSpec && <span className="text-[#68736D]"> &bull; {it.gradeOrSpec}</span>}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-[#DDE2DB]">
                      {quoteCount > 0 ? (
                        <Link
                          href={`/buyer/rfqs/${rfq.id}/compare`}
                          className="px-5 py-2.5 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] font-bold text-xs uppercase tracking-wider transition-colors flex items-center gap-2 shadow-sm rounded-sm"
                        >
                          <span>Compare {quoteCount} Quotes</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      ) : (
                        <Link
                          href={`/buyer/rfqs/${rfq.id}/compare`}
                          className="px-4 py-2 bg-[#F7F7F2] hover:bg-[#EEF0EA] border border-[#DDE2DB] text-[#68736D] hover:text-[#263238] text-xs font-mono uppercase tracking-wider transition-colors flex items-center gap-1.5 rounded-sm"
                        >
                          <span>View Details</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

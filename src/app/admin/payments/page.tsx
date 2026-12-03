'use client';

import { useState, useEffect } from 'react';
import { 
  CreditCard, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCcw, 
  Search, 
  RotateCcw,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Filter
} from 'lucide-react';
import Link from 'next/link';

interface PaymentItem {
  id: string;
  amountRupees: number;
  currency: string;
  status: string;
  method: string;
  providerRef: string | null;
  providerOrderId: string | null;
  idempotencyKey: string;
  refundStatus: string | null;
  refundAmount: number | null;
  refundRef: string | null;
  createdAt: string;
  customer?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
  } | null;
  task?: {
    id: string;
    publicId: string;
    intent: string;
    category: string;
    status: string;
    vendorName: string | null;
  } | null;
}

export default function AdminPaymentsPage() {
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [stats, setStats] = useState({
    totalCapturedVolumeRupees: 0,
    totalRefundVolumeRupees: 0,
  });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [refundModal, setRefundModal] = useState<{ open: boolean; payment: PaymentItem | null; amount: number; reason: string }>({
    open: false,
    payment: null,
    amount: 0,
    reason: '',
  });
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '20',
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
        ...(searchQuery ? { search: searchQuery } : {}),
      });

      const res = await fetch(`/api/admin/payments?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setPayments(data.payments);
        setStats(data.stats);
        setTotalPages(data.pagination.totalPages || 1);
      }
    } catch (err: any) {
      console.error('Failed to fetch admin payments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, [page, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchPayments();
  };

  const handleProcessRefund = async () => {
    if (!refundModal.payment) return;
    try {
      setActionLoading(true);
      setFeedback(null);
      const res = await fetch(`/api/admin/payments/${refundModal.payment.id}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountPaise: refundModal.amount * 100,
          reason: refundModal.reason,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setFeedback({ type: 'success', text: `Refund of ₹${refundModal.amount.toLocaleString('en-IN')} processed successfully.` });
        setRefundModal({ open: false, payment: null, amount: 0, reason: '' });
        fetchPayments();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Refund failed' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Refund error' });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-8 text-[#263238] p-2 sm:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DDE2DB] pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-[3px] text-[10px] font-semibold uppercase tracking-wider bg-[#EEF0EA] text-[#173C32] border border-[#DDE2DB]">
              Admin Console
            </span>
            <span className="text-xs text-[#68736D]">Payment &amp; Reconciliation Ledger</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#263238] mt-1">
            Payment Management Center
          </h1>
          <p className="text-xs text-[#68736D] mt-0.5">
            Real-time transaction settlement, UPI mandate tracking, and authoritative refund processing.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchPayments}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[3px] bg-[#FFFFFF] border border-[#DDE2DB] text-xs font-medium text-[#263238] hover:border-[#173C32] hover:bg-[#EEF0EA] transition-colors"
          >
            <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-[4px] text-sm flex items-center gap-3 border ${
            feedback.type === 'success'
              ? 'bg-[#28734D]/10 border-[#28734D]/25 text-[#28734D]'
              : 'bg-[#B44343]/10 border-[#B44343]/25 text-[#B44343]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-[#28734D] shrink-0" />
          ) : (
            <AlertCircle className="h-5 w-5 text-[#B44343] shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-[4px] bg-[#FFFFFF] border border-[#DDE2DB]">
          <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#68736D]">Total Captured Volume</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#28734D] mt-1">
            ₹{stats.totalCapturedVolumeRupees.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-[#68736D] mt-1">Settled across member transactions</div>
        </div>

        <div className="p-5 rounded-[4px] bg-[#FFFFFF] border border-[#DDE2DB]">
          <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#68736D]">Total Refunds Processed</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#B44343] mt-1">
            ₹{stats.totalRefundVolumeRupees.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-[#68736D] mt-1">Returned to source accounts</div>
        </div>

        <div className="p-5 rounded-[4px] bg-[#FFFFFF] border border-[#DDE2DB]">
          <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#68736D]">Security Architecture</div>
          <div className="text-sm font-semibold text-[#173C32] flex items-center gap-1.5 mt-1.5">
            <ShieldCheck className="h-4 w-4 text-[#B59A70]" />
            <span>Zero Custodial Storage</span>
          </div>
          <div className="text-[11px] text-[#68736D] mt-1">No UPI PIN / CVV / Card Numbers Persisted</div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Payment ID, customer name, email..."
            className="w-full h-10 pl-9 pr-4 py-2 rounded-[3px] bg-[#FFFFFF] border border-[#DDE2DB] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32]"
          />
        </form>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="h-4 w-4 text-[#68736D]" />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 px-3 py-2 rounded-[3px] bg-[#FFFFFF] border border-[#DDE2DB] text-xs text-[#263238] focus:outline-none focus:border-[#173C32]"
          >
            <option value="ALL">All Statuses</option>
            <option value="CAPTURED">Captured</option>
            <option value="PENDING">Pending</option>
            <option value="REFUNDED">Refunded</option>
            <option value="FAILED">Failed</option>
          </select>
        </div>
      </div>

      {/* Payment Ledger Table */}
      <div className="p-5 rounded-[4px] bg-[#FFFFFF] border border-[#DDE2DB] space-y-4">
        {loading ? (
          <div className="py-12 text-center text-xs text-[#68736D]">Loading payment ledger...</div>
        ) : payments.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#68736D]">No payment records found matching criteria.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[#68736D] border-b border-[#DDE2DB] bg-[#EEF0EA]/70 text-[11px] uppercase tracking-[0.08em]">
                  <th className="py-2.5 px-3 font-semibold">Payment Ref</th>
                  <th className="py-2.5 px-3 font-semibold">Customer</th>
                  <th className="py-2.5 px-3 font-semibold">Task Intent</th>
                  <th className="py-2.5 px-3 font-semibold">Method</th>
                  <th className="py-2.5 px-3 font-semibold">Amount</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE2DB]">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F7F7F2] transition-colors">
                    <td className="py-3.5 px-3">
                      <div className="font-mono text-[#263238] font-semibold">
                        {p.providerRef || p.id.slice(0, 16)}
                      </div>
                      <div className="text-[10px] text-[#68736D] font-mono">
                        {new Date(p.createdAt).toLocaleDateString('en-IN')}
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="font-medium text-[#263238]">{p.customer?.name || 'Anonymous'}</div>
                      <div className="text-[11px] text-[#68736D]">{p.customer?.email}</div>
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="truncate max-w-[200px] text-[#263238]">
                        {p.task?.intent || 'Valuation / Advisory Service'}
                      </div>
                      {p.task && (
                        <Link
                          href={`/tasks/${p.task.id}`}
                          className="text-[10px] text-[#173C32] hover:underline inline-flex items-center gap-0.5 mt-0.5 font-mono"
                        >
                          <span>{p.task.publicId}</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </Link>
                      )}
                    </td>

                    <td className="py-3.5 px-3">
                      <span className="px-2 py-0.5 rounded-[3px] bg-[#EEF0EA] border border-[#DDE2DB] text-[#263238] font-mono text-[10px]">
                        {p.method}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 font-mono tabular-nums font-semibold text-[#263238]">
                      ₹{p.amountRupees.toLocaleString('en-IN')}
                      {p.refundStatus === 'COMPLETED' && (
                        <div className="text-[10px] text-[#B44343] font-normal">
                          Refunded ₹{p.refundAmount?.toLocaleString('en-IN')}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-[3px] text-[10px] font-semibold uppercase border ${
                          p.status === 'CAPTURED'
                            ? 'bg-[#28734D]/10 text-[#28734D] border-[#28734D]/25'
                            : p.status === 'REFUNDED'
                            ? 'bg-[#B59A70]/15 text-[#7A623E] border-[#B59A70]/35'
                            : p.status === 'FAILED'
                            ? 'bg-[#B44343]/10 text-[#B44343] border-[#B44343]/25'
                            : 'bg-[#A66A20]/10 text-[#A66A20] border-[#A66A20]/25'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>

                    <td className="py-3.5 px-3">
                      {p.status === 'CAPTURED' && p.refundStatus !== 'COMPLETED' ? (
                        <button
                          onClick={() =>
                            setRefundModal({
                              open: true,
                              payment: p,
                              amount: p.amountRupees,
                              reason: '',
                            })
                          }
                          className="px-2.5 py-1 rounded-[3px] bg-[#FFFFFF] hover:bg-[#B44343]/10 text-[#B44343] border border-[#B44343]/30 text-[11px] font-medium transition-colors"
                        >
                          Issue Refund
                        </button>
                      ) : (
                        <span className="text-[#68736D] text-xs">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-[#DDE2DB]">
            <span className="text-xs text-[#68736D]">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="p-1.5 rounded-[3px] bg-[#FFFFFF] border border-[#DDE2DB] text-[#263238] disabled:opacity-30 hover:bg-[#EEF0EA] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="p-1.5 rounded-[3px] bg-[#FFFFFF] border border-[#DDE2DB] text-[#263238] disabled:opacity-30 hover:bg-[#EEF0EA] transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Refund Modal */}
      {refundModal.open && refundModal.payment && (
        <div className="fixed inset-0 z-50 bg-[#263238]/40 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-[4px] bg-[#FFFFFF] border border-[#DDE2DB] p-6 space-y-5 shadow-[0_8px_24px_rgba(38,50,56,0.14)]">
            <div className="flex items-center justify-between border-b border-[#DDE2DB] pb-3">
              <div className="flex items-center gap-2 text-[#B44343] font-semibold">
                <RotateCcw className="h-4 w-4" />
                <span>Issue Payment Refund</span>
              </div>
              <button
                onClick={() => setRefundModal({ open: false, payment: null, amount: 0, reason: '' })}
                className="text-[#68736D] hover:text-[#263238]"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[#68736D]">
              Process authoritative refund to customer account. This will record in audit logs and update task state.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#263238] font-medium mb-1">Refund Amount (₹)</label>
                <input
                  type="number"
                  value={refundModal.amount}
                  onChange={(e) => setRefundModal({ ...refundModal, amount: Number(e.target.value) })}
                  className="w-full h-10 px-3 py-2 rounded-[3px] bg-[#FFFFFF] border border-[#DDE2DB] text-xs text-[#263238] font-mono tabular-nums focus:outline-none focus:border-[#173C32]"
                  max={refundModal.payment.amountRupees}
                />
              </div>

              <div>
                <label className="block text-xs text-[#263238] font-medium mb-1">Reason for Refund</label>
                <input
                  type="text"
                  value={refundModal.reason}
                  onChange={(e) => setRefundModal({ ...refundModal, reason: e.target.value })}
                  placeholder="e.g. Member request"
                  className="w-full h-10 px-3 py-2 rounded-[3px] bg-[#FFFFFF] border border-[#DDE2DB] text-xs text-[#263238] focus:outline-none focus:border-[#173C32]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#DDE2DB]">
              <button
                onClick={() => setRefundModal({ open: false, payment: null, amount: 0, reason: '' })}
                className="px-4 py-2 rounded-[3px] bg-[#EEF0EA] hover:bg-[#DDE2DB] text-[#263238] text-xs font-semibold border border-[#DDE2DB]"
              >
                Cancel
              </button>
              <button
                onClick={handleProcessRefund}
                disabled={actionLoading || refundModal.amount <= 0}
                className="px-4 py-2 rounded-[3px] bg-[#B44343] hover:bg-[#993636] text-white text-xs font-semibold disabled:opacity-50 transition-colors"
              >
                {actionLoading ? 'Processing...' : 'Confirm Refund'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

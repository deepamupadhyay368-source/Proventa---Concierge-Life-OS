'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Building2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Eye,
  FileText,
  Search,
  Filter,
  ArrowRight,
  X,
  Check,
} from 'lucide-react';

export default function AdminVerificationDeskPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedApp, setSelectedApp] = useState<any | null>(null);
  const [reviewStatus, setReviewStatus] = useState<'VERIFIED' | 'REJECTED' | 'ADDITIONAL_INFO_REQUIRED'>('VERIFIED');
  const [reviewNotes, setReviewNotes] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const fetchApplications = async (filter: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/verification?status=${filter}`);
      if (res.status === 401 || res.status === 403) {
        router.push('/sign-in?callbackUrl=/admin/verification');
        return;
      }
      const json = await res.json();
      if (json.success) {
        setApplications(json.data || []);
      }
    } catch (err) {
      console.error('Failed to load applications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications(statusFilter);
  }, [statusFilter]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp) return;
    setSubmittingReview(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/admin/verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: selectedApp.id,
          status: reviewStatus,
          notes: reviewNotes || `Decision: ${reviewStatus}`,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Failed to submit review');
      setFeedbackMsg(`Application for "${selectedApp.name}" updated to ${reviewStatus}.`);
      setSelectedApp(null);
      setReviewNotes('');
      fetchApplications(statusFilter);
    } catch (err: any) {
      setFeedbackMsg(`Error: ${err.message}`);
    } finally {
      setSubmittingReview(false);
    }
  };

  const pendingCount = applications.filter((a) => a.verificationStatus === 'UNDER_REVIEW' || a.verificationStatus === 'SUBMITTED').length;
  const verifiedCount = applications.filter((a) => a.verificationStatus === 'VERIFIED').length;
  const rejectedCount = applications.filter((a) => a.verificationStatus === 'REJECTED').length;

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] font-sans flex flex-col">
      {/* Header Bar */}
      <div className="border-b border-[#DDE2DB] bg-[#FFFFFF] py-6 sm:py-8 px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs text-[#173C32] font-semibold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-[#B59A70]" />
              <span>PROVENTA COMPLIANCE &amp; VERIFICATION DESK</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#263238] mt-1">
              Enterprise Business Verification Desk
            </h1>
            <p className="text-xs sm:text-sm text-[#68736D] mt-1">
              Audit corporate identity records, validate MCA/GST registrations, inspect compliance documents, and issue badges.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/admin/procurement"
              className="px-4 py-2 bg-[#EEF0EA] hover:bg-[#DDE2DB] border border-[#DDE2DB] text-[#263238] text-xs font-mono uppercase rounded-[3px] transition-colors"
            >
              Procurement Desk
            </Link>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-7xl mx-auto w-full px-6 lg:px-8 py-8 space-y-6">
        {/* KPI Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="bg-[#FFFFFF] border border-[#DDE2DB] p-5 rounded-[4px]">
            <span className="text-xs font-mono text-[#68736D] uppercase font-semibold">Total Applications</span>
            <div className="text-2xl font-bold text-[#263238] font-mono tabular-nums mt-1">{applications.length}</div>
          </div>
          <div className="bg-[#FFFFFF] border border-[#A66A20]/30 p-5 rounded-[4px]">
            <span className="text-xs font-mono text-[#A66A20] uppercase font-semibold">Pending Review</span>
            <div className="text-2xl font-bold text-[#A66A20] font-mono tabular-nums mt-1">{pendingCount}</div>
          </div>
          <div className="bg-[#FFFFFF] border border-[#28734D]/30 p-5 rounded-[4px]">
            <span className="text-xs font-mono text-[#28734D] uppercase font-semibold">Verified Enterprises</span>
            <div className="text-2xl font-bold text-[#28734D] font-mono tabular-nums mt-1">{verifiedCount}</div>
          </div>
          <div className="bg-[#FFFFFF] border border-[#B44343]/30 p-5 rounded-[4px]">
            <span className="text-xs font-mono text-[#B44343] uppercase font-semibold">Rejected / Remediation</span>
            <div className="text-2xl font-bold text-[#B44343] font-mono tabular-nums mt-1">{rejectedCount}</div>
          </div>
        </div>

        {feedbackMsg && (
          <div className="p-4 bg-[#EEF0EA] border border-[#173C32]/30 text-xs sm:text-sm text-[#263238] rounded-[4px] flex items-center justify-between">
            <span>{feedbackMsg}</span>
            <button type="button" onClick={() => setFeedbackMsg(null)} className="text-[#68736D] hover:text-[#263238]">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#FFFFFF] border border-[#DDE2DB] p-4 rounded-[4px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-[#68736D] uppercase px-1">Filter Status:</span>
            {['ALL', 'UNDER_REVIEW', 'SUBMITTED', 'VERIFIED', 'REJECTED'].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setStatusFilter(f)}
                className={`px-3 py-1 text-xs font-mono uppercase rounded-[3px] border transition-colors ${
                  statusFilter === f
                    ? 'bg-[#173C32] border-[#173C32] text-[#FFFFFF] font-semibold'
                    : 'bg-[#F7F7F2] border-[#DDE2DB] text-[#68736D] hover:text-[#263238]'
                }`}
              >
                {f.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {/* Applications Table */}
        <div className="bg-[#FFFFFF] border border-[#DDE2DB] rounded-[4px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead className="bg-[#EEF0EA]/70 text-[#68736D] uppercase font-mono border-b border-[#DDE2DB] text-[11px]">
                <tr>
                  <th className="py-3 px-4">Business / Legal Name</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Tax IDs</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Docs</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE2DB]">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#68736D] font-mono">
                      Loading verification queue...
                    </td>
                  </tr>
                ) : applications.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#68736D] font-mono">
                      No business applications found matching filter.
                    </td>
                  </tr>
                ) : (
                  applications.map((app) => (
                    <tr key={app.id} className="hover:bg-[#F7F7F2] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#263238] text-sm">{app.name}</div>
                        <div className="text-[#68736D] text-[11px] font-mono">{app.legalName || 'Legal Name Pending'}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#173C32]">
                        {app.platformRole}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px]">
                        <div>GST: <span className="text-[#263238]">{app.gstNumber || 'None'}</span></div>
                        <div>PAN: <span className="text-[#263238]">{app.pan || 'None'}</span></div>
                      </td>
                      <td className="py-3.5 px-4 text-[#68736D]">
                        {app.city}, {app.state}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#263238]">
                        {app.documents?.length || 0} attached
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-[3px] text-[10px] font-mono uppercase font-semibold border ${
                            app.verificationStatus === 'VERIFIED'
                              ? 'bg-[#28734D]/10 text-[#28734D] border-[#28734D]/25'
                              : app.verificationStatus === 'UNDER_REVIEW' || app.verificationStatus === 'SUBMITTED'
                              ? 'bg-[#A66A20]/10 text-[#A66A20] border-[#A66A20]/25'
                              : app.verificationStatus === 'REJECTED'
                              ? 'bg-[#B44343]/10 text-[#B44343] border-[#B44343]/25'
                              : 'bg-[#EEF0EA] text-[#68736D] border-[#DDE2DB]'
                          }`}
                        >
                          {app.verificationStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedApp(app)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFFFFF] hover:bg-[#EEF0EA] border border-[#DDE2DB] hover:border-[#173C32] text-xs font-mono uppercase text-[#263238] rounded-[3px] transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#173C32]" />
                          <span>Audit</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Audit Inspector */}
        {selectedApp && (
          <div className="fixed inset-0 z-50 bg-[#263238]/40 flex items-center justify-center p-4">
            <div className="bg-[#FFFFFF] border border-[#DDE2DB] max-w-2xl w-full rounded-[4px] shadow-[0_8px_24px_rgba(38,50,56,0.14)] p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#DDE2DB] pb-4">
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#B59A70] font-semibold">
                    COMPLIANCE AUDIT DOSSIER
                  </span>
                  <h3 className="text-xl font-bold text-[#263238] mt-0.5">
                    {selectedApp.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="text-[#68736D] hover:text-[#263238] p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Dossier details */}
              <div className="grid grid-cols-2 gap-4 bg-[#F7F7F2] p-4 rounded-[4px] border border-[#DDE2DB] text-xs font-sans">
                <div>
                  <span className="font-mono uppercase text-[10px] text-[#68736D] block">Legal Name:</span>
                  <span className="font-semibold text-[#263238]">{selectedApp.legalName || 'Not Set'}</span>
                </div>
                <div>
                  <span className="font-mono uppercase text-[10px] text-[#68736D] block">Entity Type:</span>
                  <span className="font-semibold text-[#263238]">{selectedApp.entityType || 'Not Set'}</span>
                </div>
                <div>
                  <span className="font-mono uppercase text-[10px] text-[#68736D] block">GSTIN:</span>
                  <span className="font-mono font-semibold text-[#173C32]">{selectedApp.gstNumber || 'Not Set'}</span>
                </div>
                <div>
                  <span className="font-mono uppercase text-[10px] text-[#68736D] block">PAN:</span>
                  <span className="font-mono font-semibold text-[#173C32]">{selectedApp.pan || 'Not Set'}</span>
                </div>
                <div>
                  <span className="font-mono uppercase text-[10px] text-[#68736D] block">Registered Address:</span>
                  <span className="text-[#263238]">{selectedApp.addressLine1}, {selectedApp.city}, {selectedApp.state} - {selectedApp.postalCode}</span>
                </div>
                <div>
                  <span className="font-mono uppercase text-[10px] text-[#68736D] block">Platform Role:</span>
                  <span className="font-semibold text-[#263238]">{selectedApp.platformRole}</span>
                </div>
              </div>

              {/* Documents attached */}
              <div>
                <span className="text-xs font-mono uppercase text-[#68736D] font-semibold block mb-2">
                  Attached Verification Documents ({selectedApp.documents?.length || 0})
                </span>
                <div className="space-y-2">
                  {selectedApp.documents && selectedApp.documents.length > 0 ? (
                    selectedApp.documents.map((doc: any) => (
                      <div key={doc.id} className="flex items-center justify-between p-3 bg-[#F7F7F2] border border-[#DDE2DB] rounded-[3px] text-xs">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-[#173C32]" />
                          <span className="font-semibold text-[#263238]">{doc.fileName}</span>
                          <span className="text-[10px] font-mono text-[#68736D]">({doc.documentType})</span>
                        </div>
                        <span className="text-[10px] font-mono uppercase bg-[#28734D]/10 text-[#28734D] px-2 py-0.5 rounded-[3px] border border-[#28734D]/25">
                          Ready for Review
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="p-3 bg-[#F7F7F2] border border-[#DDE2DB] rounded-[3px] text-xs text-[#68736D]">
                      No documents attached.
                    </div>
                  )}
                </div>
              </div>

              {/* Action Form */}
              <form onSubmit={handleReviewSubmit} className="space-y-4 pt-4 border-t border-[#DDE2DB]">
                <div>
                  <label className="block text-xs font-mono uppercase text-[#68736D] mb-1.5 font-semibold">
                    Compliance Decision *
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { val: 'VERIFIED', label: 'Approve & Verify', color: 'emerald' },
                      { val: 'ADDITIONAL_INFO_REQUIRED', label: 'Request Info', color: 'amber' },
                      { val: 'REJECTED', label: 'Reject Profile', color: 'red' },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => setReviewStatus(opt.val as any)}
                        className={`p-2.5 rounded-[3px] border text-xs font-mono uppercase font-semibold text-center transition-colors ${
                          reviewStatus === opt.val
                            ? 'bg-[#173C32] border-[#173C32] text-[#FFFFFF]'
                            : 'bg-[#F7F7F2] border-[#DDE2DB] text-[#68736D]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase text-[#68736D] mb-1.5 font-semibold">
                    Auditor Notes &amp; Feedback *
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Enter compliance decision rationale, verified GST registration state, or specific missing items..."
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    className="w-full bg-[#FFFFFF] border border-[#DDE2DB] p-2.5 text-xs text-[#263238] rounded-[3px] focus:outline-none focus:border-[#173C32]"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedApp(null)}
                    className="px-4 py-2 border border-[#DDE2DB] text-[#68736D] hover:text-[#263238] text-xs font-mono uppercase rounded-[3px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="px-6 py-2 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] font-semibold text-xs font-mono uppercase rounded-[3px] transition-colors disabled:opacity-50"
                  >
                    {submittingReview ? 'Submitting...' : 'Confirm Decision'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  ShieldCheck, 
  Clock, 
  Phone, 
  MapPin, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  ArrowLeft,
  Star,
  Camera,
  FileText
} from 'lucide-react';
import { HomeServiceRequest } from '@/lib/home/types';

export default function CustomerRequestDetailPage() {
  const params = useParams();
  const router = useRouter();
  const requestId = params.id as string;

  const [request, setRequest] = useState<HomeServiceRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [ratingSubmitted, setRatingSubmitted] = useState(false);

  const fetchRequest = async () => {
    try {
      const res = await fetch(`/api/home/requests/${requestId}`);
      const data = await res.json();
      if (data.success && data.request) {
        setRequest(data.request);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequest();
  }, [requestId]);

  const handleRespondCharge = async (chargeId: string, approved: boolean) => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/home/requests/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RESPOND_ADDITIONAL_CHARGE',
          chargeId,
          approved
        })
      });
      const data = await res.json();
      if (data.success) {
        await fetchRequest();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRatingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const res = await fetch(`/api/home/requests/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_STATUS',
          status: 'CLOSED',
          metadata: { customerRating: rating, customerFeedback: feedback }
        })
      });
      const data = await res.json();
      if (data.success) {
        setRatingSubmitted(true);
        await fetchRequest();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return <div className="p-16 text-center text-sm text-[#8A8374]">Loading service request details...</div>;
  }

  if (!request) {
    return (
      <div className="p-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-[#F4EFE6]">Request Not Found</h2>
        <Link href="/customer/dashboard" className="text-xs text-[#C8A96E] underline">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const pendingCharge = request.additionalCharges.find(c => c.status === 'PENDING_APPROVAL');

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      
      {/* Top Breadcrumb & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E2736] pb-4">
        <div>
          <Link href="/customer/dashboard" className="text-xs text-[#C8A96E] font-semibold flex items-center gap-1 mb-2 hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </Link>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-sm font-bold text-[#8A8374]">{request.requestCode}</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-[3px] bg-[#161E2B] text-[#F4EFE6] border border-[#1E2736]">
              {request.status.replace(/_/g, ' ')}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[#F4EFE6] mt-1">{request.serviceName}</h1>
        </div>

        <div className="text-right">
          <div className="text-xs text-[#8A8374]">Scheduled Date:</div>
          <div className="font-bold text-sm text-[#F4EFE6]">{request.preferredDate} ({request.preferredTimeSlot})</div>
        </div>
      </div>

      {/* PENDING APPROVAL ALERT BANNER */}
      {pendingCharge && (
        <div className="bg-[#F59E0B]/10 border-2 border-amber-400 rounded-3xl p-6 sm:p-8 space-y-4 shadow-sm animate-fade-in">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="font-bold text-base text-[#FCD34D]">
                Action Required: Additional Spare Parts Approval
              </h3>
              <p className="text-xs text-[#FCD34D] leading-relaxed">
                Your assigned technician diagnosed that replacement components are required to complete this repair safely. Diagnostic labour is fully covered by your membership. Please approve the spare parts charge below:
              </p>
            </div>
          </div>

          <div className="bg-[#111722] p-4 rounded-2xl border border-[#FCD34D]/30 space-y-2 text-xs">
            <div className="flex justify-between font-semibold text-[#F4EFE6]">
              <span>Required Component:</span>
              <span className="text-[#F4EFE6]">{pendingCharge.description}</span>
            </div>
            <div className="flex justify-between text-[#C4BCB0]">
              <span>Material Cost (at MRP):</span>
              <span>₹{pendingCharge.materialCost}</span>
            </div>
            <div className="flex justify-between text-[#C4BCB0]">
              <span>Additional Labour:</span>
              <span>₹{pendingCharge.labourExtraCost} (Covered / Free)</span>
            </div>
            <div className="flex justify-between font-bold text-sm text-[#FCD34D] pt-2 border-t border-[#1E2736]">
              <span>Total Customer Payable:</span>
              <span>₹{pendingCharge.totalAmount}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={() => handleRespondCharge(pendingCharge.id, true)}
              disabled={actionLoading}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-3 rounded-xl shadow-xs transition flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Approve & Authorize Part (₹{pendingCharge.totalAmount})</span>
            </button>
            <button
              onClick={() => handleRespondCharge(pendingCharge.id, false)}
              disabled={actionLoading}
              className="px-5 bg-[#111722] hover:bg-[#161E2B] text-[#C4BCB0] text-xs font-semibold py-3 rounded-xl border border-[#2B3648] transition"
            >
              Decline Part
            </button>
          </div>
        </div>
      )}

      {/* Main Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        
        {/* Left: Issue & Work Summary */}
        <div className="md:col-span-7 bg-[#111722] p-6 sm:p-8 rounded-3xl border border-[#1E2736] shadow-xs space-y-5">
          <h3 className="font-bold text-base text-[#F4EFE6] pb-2 border-b border-[#1E2736]">
            Reported Issue
          </h3>
          <p className="text-xs text-[#C4BCB0] leading-relaxed bg-[#0D131D] p-4 rounded-2xl border border-[#1E2736]/60">
            {request.issueDescription}
          </p>

          {request.technicianWorkNotes && (
            <div className="space-y-2 pt-2">
              <h4 className="font-bold text-xs uppercase tracking-wider text-[#8A8374]">Technician Diagnostic Findings</h4>
              <p className="text-xs text-[#C4BCB0] bg-[#10B981]/10 p-4 rounded-2xl border border-[#6EE7B7]/30/60 leading-relaxed">
                {request.technicianWorkNotes}
              </p>
            </div>
          )}

          {/* Evidence photos */}
          {(request.beforePhotos.length > 0 || request.afterPhotos.length > 0) && (
            <div className="space-y-3 pt-2">
              <h4 className="font-bold text-xs uppercase tracking-wider text-[#8A8374]">Job Evidence Photographs</h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {request.beforePhotos.length > 0 && (
                  <div className="p-3 rounded-xl bg-[#0D131D] border border-[#1E2736] space-y-1">
                    <span className="text-[10px] font-bold text-[#8A8374] uppercase">Before Repair</span>
                    <div className="text-[11px] text-[#C4BCB0] truncate">{request.beforePhotos[0]}</div>
                  </div>
                )}
                {request.afterPhotos.length > 0 && (
                  <div className="p-3 rounded-xl bg-[#10B981]/10 border border-[#6EE7B7]/30 space-y-1">
                    <span className="text-[10px] font-bold text-[#6EE7B7] uppercase">After Repair</span>
                    <div className="text-[11px] text-[#6EE7B7] truncate">{request.afterPhotos[0]}</div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Assigned Partner & Address */}
        <div className="md:col-span-5 space-y-6">
          {/* Technician Info */}
          <div className="bg-[#111722] p-6 rounded-3xl border border-[#1E2736] shadow-xs space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8A8374]">Assigned Professional</span>
            {request.assignedTechnicianName ? (
              <div className="space-y-3">
                <div>
                  <h4 className="font-bold text-base text-[#F4EFE6]">{request.assignedTechnicianName}</h4>
                  <p className="text-xs text-[#8A8374]">Verified Local Technician Partner</p>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono text-[#F4EFE6] bg-[#0D131D] p-2.5 rounded-xl border border-[#1E2736]">
                  <Phone className="w-3.5 h-3.5 text-[#C8A96E]" />
                  <span>{request.assignedTechnicianPhone}</span>
                </div>
                <div className="text-[11px] text-[#6EE7B7] font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#6EE7B7]" />
                  <span>Police Verified • Aadhaar KYC Complete</span>
                </div>
              </div>
            ) : (
              <div className="text-xs text-[#8A8374] py-2">
                Technician being allocated by dispatch engine based on locality proximity.
              </div>
            )}
          </div>

          {/* Location */}
          <div className="bg-[#111722] p-6 rounded-3xl border border-[#1E2736] shadow-xs space-y-2 text-xs">
            <span className="font-bold uppercase tracking-wider text-[#8A8374]">Service Location</span>
            <p className="text-[#C4BCB0] leading-relaxed font-medium">
              {request.address.fullAddress}
            </p>
          </div>
        </div>

      </div>

      {/* RATING & SIGN-OFF (When completed or closed) */}
      {(request.status === 'WORK_COMPLETED' || request.status === 'CLOSED') && (
        <div className="bg-[#111722] rounded-3xl p-6 sm:p-8 border border-[#1E2736] shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#1E2736]">
            <div>
              <h3 className="font-bold text-base text-[#F4EFE6]">30-Day Workmanship Warranty Active</h3>
              <p className="text-xs text-[#8A8374]">This repair is covered against recurring defects until 30 days from sign-off.</p>
            </div>
            <CheckCircle2 className="w-6 h-6 text-[#6EE7B7]" />
          </div>

          {request.customerRating ? (
            <div className="p-4 rounded-2xl bg-[#0D131D] border border-[#1E2736] flex items-center justify-between text-xs">
              <div>
                <span className="text-[#8A8374] block">Your Rating:</span>
                <span className="font-bold text-amber-600 text-sm">{request.customerRating} ★</span>
                {request.customerFeedback && <p className="text-[#C4BCB0] italic mt-1">"{request.customerFeedback}"</p>}
              </div>
              <span className="text-[11px] font-semibold text-[#6EE7B7] bg-[#10B981]/10 px-2 py-1 rounded">
                Sign-off Confirmed
              </span>
            </div>
          ) : (
            <form onSubmit={handleRatingSubmit} className="space-y-3 text-xs">
              <label className="block font-semibold text-[#C4BCB0]">Rate your technician's workmanship (1 to 5 Stars):</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className={`p-2 rounded-xl border flex items-center gap-1 font-bold ${
                      rating >= star ? 'bg-[#F59E0B]/10 border-amber-400 text-[#FCD34D]' : 'bg-[#0D131D] border-[#1E2736] text-[#8A8374]'
                    }`}
                  >
                    <span>{star}</span>
                    <Star className="w-3.5 h-3.5 fill-current" />
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="Optional feedback for Jignesh / Farooq..."
                value={feedback}
                onChange={e => setFeedback(e.target.value)}
                className="w-full text-sm rounded-xl border border-[#1E2736] px-3.5 py-2.5 bg-[#0D131D]"
              />
              <button
                type="submit"
                disabled={actionLoading}
                className="bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-5 py-2.5 rounded-xl shadow-xs transition"
              >
                Submit Sign-off & Rating
              </button>
            </form>
          )}
        </div>
      )}

    </div>
  );
}

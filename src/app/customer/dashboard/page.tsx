'use client';

import React from 'react';
import Link from 'next/link';
import { 
  ShieldCheck, 
  CalendarCheck, 
  Clock, 
  FileText, 
  PlusCircle, 
  ChevronRight, 
  AlertCircle, 
  CheckCircle2, 
  Wrench,
  User,
  ArrowUpRight
} from 'lucide-react';
import { homeDataStore } from '@/lib/home/repository';
import { HomeServiceRequest } from '@/lib/home/types';

export default function CustomerDashboardPage() {
  // Active household customer: Rajesh & Meera Patel in South Bopal
  const customerId = 'cust-bopal-01';
  const customer = homeDataStore.getCustomerById(customerId);
  const subscription = homeDataStore.getSubscriptionByCustomerId(customerId);
  const requests = homeDataStore.getAllRequests({ customerId });
  const passport = homeDataStore.getPassportEntries(customerId);

  const getStatusBadge = (status: HomeServiceRequest['status']) => {
    switch (status) {
      case 'AWAITING_CUSTOMER_APPROVAL':
        return <span className="bg-[#F59E0B]/15 text-[#FCD34D] text-[11px] font-bold px-2.5 py-0.5 rounded-[3px] animate-pulse">Action Required: Approve Charge</span>;
      case 'TECHNICIAN_ASSIGNED':
        return <span className="bg-[#3B82F6]/15 text-[#93C5FD] text-[11px] font-semibold px-2.5 py-0.5 rounded-[3px]">Technician Assigned</span>;
      case 'WORK_STARTED':
        return <span className="bg-[#161E2B] text-[#C8A96E] text-[11px] font-semibold px-2.5 py-0.5 rounded-[3px]">In Progress</span>;
      case 'WORK_COMPLETED':
      case 'CLOSED':
        return <span className="bg-[#10B981]/15 text-[#6EE7B7] text-[11px] font-semibold px-2.5 py-0.5 rounded-[3px]">Completed & Verified</span>;
      default:
        return <span className="bg-[#161E2B] text-[#C4BCB0] text-[11px] font-semibold px-2.5 py-0.5 rounded-[3px]">{status}</span>;
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Welcome & Quick Actions */}
      <div className="bg-[#111722] rounded-3xl p-6 sm:p-8 border border-[#1E2736] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#C8A96E]">Member Dashboard</span>
            <span className="text-stone-300">•</span>
            <span className="text-xs text-[#8A8374]">{customer?.locality}, Ahmedabad</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F4EFE6]">{customer?.fullName}</h1>
          <p className="text-xs text-[#8A8374] mt-1">{customer?.apartmentOrSociety}, Flat {customer?.flatOrHouseNumber}</p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/customer/passport"
            className="inline-flex items-center gap-1.5 bg-[#161E2B] hover:bg-stone-200 text-[#F4EFE6] text-xs font-semibold px-4 py-2.5 rounded-xl border border-[#1E2736] transition"
          >
            <FileText className="w-4 h-4 text-[#C8A96E]" />
            <span>Home Passport ({passport.length})</span>
          </Link>
          <Link
            href="/customer/book"
            className="inline-flex items-center gap-1.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-5 py-2.5 rounded-xl shadow-md transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Book a Service</span>
          </Link>
        </div>
      </div>

      {/* Membership Card & Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Active Plan */}
        <div className="bg-[#111722] p-6 rounded-2xl border border-[#1E2736] shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Active Subscription</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#10B981]/10 text-[#6EE7B7] border border-[#6EE7B7]/30">
              Active Member
            </span>
          </div>
          <div className="text-2xl font-bold text-[#F4EFE6]">{subscription?.planTier} Plan</div>
          <div className="text-xs text-[#C4BCB0]">
            Next renewal: {subscription?.nextBillingDate ? new Date(subscription.nextBillingDate).toLocaleDateString() : 'N/A'} ({subscription?.billingFrequency.toLowerCase()})
          </div>
          <div className="pt-2 border-t border-[#1E2736]">
            <Link href="/customer/subscription" className="text-xs text-[#C8A96E] font-semibold hover:underline">
              Manage / Upgrade Plan →
            </Link>
          </div>
        </div>

        {/* Visit Entitlement Balance */}
        <div className="bg-[#111722] border border-[#1E2736] border-t-2 border-t-[#C8A96E] text-[#F4EFE6] p-6 rounded-2xl shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-200 uppercase tracking-wider">Visits Remaining</span>
            <CalendarCheck className="w-5 h-5 text-emerald-300" />
          </div>
          <div className="text-4xl font-extrabold">{subscription?.visitsRemainingCurrentPeriod || 0} Visits</div>
          <div className="text-xs text-stone-200">
            Used {subscription?.visitsUsedCurrentPeriod || 0} of {subscription?.visitsEntitlementTotal || 0} monthly visits • {subscription?.visitsRolloverCount || 0} rolled over
          </div>
          <div className="pt-2 border-t border-white/20 text-[11px] text-stone-200">
            Zero labour diagnostic charge on all included visits
          </div>
        </div>

        {/* Preferred Technician Hub */}
        <div className="bg-[#111722] p-6 rounded-2xl border border-[#1E2736] shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Assigned Local Hub</span>
            <Wrench className="w-4 h-4 text-[#C8A96E]" />
          </div>
          <div className="font-bold text-base text-[#F4EFE6]">South Bopal Technician Cluster</div>
          <div className="text-xs text-[#C4BCB0]">
            Primary Contact: Jignesh Solanki (Electrical Lead) • 4.88 ★ Rating
          </div>
          <div className="pt-2 border-t border-[#1E2736] text-xs text-[#6EE7B7] font-semibold">
            ✓ Priority 2-hour response active
          </div>
        </div>

      </div>

      {/* Service Requests Table */}
      <div className="bg-[#111722] rounded-3xl p-6 sm:p-8 border border-[#1E2736] shadow-xs space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#1E2736]">
          <div>
            <h2 className="text-xl font-bold text-[#F4EFE6]">Household Service Requests</h2>
            <p className="text-xs text-[#8A8374]">Track real-time status, approve materials, and view past job logs</p>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/customer/requests" className="text-xs font-semibold text-[#C4BCB0] hover:text-[#C8A96E]">
              View All Requests
            </Link>
            <Link href="/customer/book" className="text-xs font-semibold text-[#C8A96E] hover:underline flex items-center gap-1">
              New Request <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {requests.length === 0 ? (
          <div className="text-center py-12 text-[#8A8374] text-sm">
            No service requests found. Click "Book a Service" to schedule your first maintenance visit.
          </div>
        ) : (
          <div className="space-y-4">
            {requests.map(req => (
              <div 
                key={req.id} 
                className="p-5 rounded-2xl border border-[#1E2736] hover:border-[#C8A96E]/55 bg-[#0D131D] hover:bg-[#111722] transition flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-[#8A8374]">{req.requestCode}</span>
                    {getStatusBadge(req.status)}
                    <span className="text-xs text-[#8A8374]">• {new Date(req.createdAt).toLocaleDateString()}</span>
                  </div>

                  <h3 className="font-bold text-base text-[#F4EFE6]">{req.serviceName}</h3>
                  <p className="text-xs text-[#C4BCB0] line-clamp-1">{req.issueDescription}</p>

                  <div className="flex items-center gap-4 text-xs text-[#8A8374] pt-1">
                    <span>Scheduled: <strong>{req.preferredDate} ({req.preferredTimeSlot})</strong></span>
                    {req.assignedTechnicianName && (
                      <span>Technician: <strong className="text-[#F4EFE6]">{req.assignedTechnicianName}</strong></span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {req.status === 'AWAITING_CUSTOMER_APPROVAL' && (
                    <Link
                      href={`/customer/requests/${req.id}`}
                      className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-xs transition"
                    >
                      Review Material (₹{req.totalCustomerPayable})
                    </Link>
                  )}
                  <Link
                    href={`/customer/requests/${req.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C8A96E] hover:text-[#102B24] bg-[#111722] px-3.5 py-2 rounded-xl border border-[#1E2736] hover:border-[#2B3648] shadow-2xs transition"
                  >
                    <span>View Details</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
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

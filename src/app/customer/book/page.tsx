'use client';

import React, { useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  Zap, 
  Droplet, 
  Hammer, 
  Wind, 
  Sparkles, 
  Clock, 
  CheckCircle2, 
  ArrowRight, 
  ArrowLeft,
  ShieldCheck,
  Calendar,
  AlertCircle
} from 'lucide-react';
import { HOME_SERVICE_CATEGORIES, AHMEDABAD_TIME_SLOTS } from '@/lib/home/constants';
import { homeDataStore } from '@/lib/home/repository';

function BookServiceWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialServiceCode = searchParams.get('service');

  const customerId = 'cust-bopal-01'; // Mock active session customer
  const customer = homeDataStore.getCustomerById(customerId);
  const subscription = homeDataStore.getSubscriptionByCustomerId(customerId);

  const [step, setStep] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState<string>('ELECTRICAL');
  const [selectedServiceCode, setSelectedServiceCode] = useState<string>(initialServiceCode || 'ELEC-MCB-01');
  const [customServiceName, setCustomServiceName] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [preferredDate, setPreferredDate] = useState('2026-11-25');
  const [preferredTimeSlot, setPreferredTimeSlot] = useState(AHMEDABAD_TIME_SLOTS[0]);
  const [urgency, setUrgency] = useState<'STANDARD' | 'PRIORITY'>('STANDARD');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const currentCategory = HOME_SERVICE_CATEGORIES.find(c => c.key === selectedCategory) || HOME_SERVICE_CATEGORIES[0];
  const currentServiceItem = currentCategory.services.find(s => s.code === selectedServiceCode);

  const isCovered = Boolean(subscription && subscription.visitsRemainingCurrentPeriod > 0);

  const handleNext = () => {
    if (step < 3) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const serviceName = currentServiceItem ? currentServiceItem.name : (customServiceName || 'General Domestic Service');
      const serviceCode = currentServiceItem ? currentServiceItem.code : 'CUSTOM-SRV-01';

      const response = await fetch('/api/home/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId,
          categoryKey: selectedCategory,
          serviceCode,
          serviceName,
          issueDescription,
          preferredDate,
          preferredTimeSlot,
          urgency,
          autoDispatch: true
        })
      });

      const res = await response.json();
      if (res.success && res.request) {
        router.push(`/customer/requests/${res.request.id}`);
      } else {
        alert(res.error || 'Failed to submit service booking');
        setIsSubmitting(false);
      }
    } catch (err: any) {
      alert(err.message || 'Error creating booking');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-12 space-y-8">
      
      {/* Wizard Header */}
      <div className="flex items-center justify-between border-b border-[#1E2736] pb-4">
        <div>
          <span className="text-xs uppercase font-semibold tracking-wider text-[#C8A96E]">Step {step} of 3</span>
          <h1 className="text-2xl font-bold text-[#F4EFE6]">Schedule a Household Maintenance Visit</h1>
        </div>
        <Link href="/customer/dashboard" className="text-xs text-[#8A8374] hover:text-[#F4EFE6]">
          Cancel & Exit
        </Link>
      </div>

      {/* Step Indicators */}
      <div className="grid grid-cols-3 gap-2 text-xs font-semibold">
        <div className={`p-2.5 rounded-xl border text-center transition ${step >= 1 ? 'bg-[#C8A96E] text-[#0A0E14] border-[#C8A96E]/55' : 'bg-[#111722] text-[#8A8374] border-[#1E2736]'}`}>
          1. Select Trade & Issue
        </div>
        <div className={`p-2.5 rounded-xl border text-center transition ${step >= 2 ? 'bg-[#C8A96E] text-[#0A0E14] border-[#C8A96E]/55' : 'bg-[#111722] text-[#8A8374] border-[#1E2736]'}`}>
          2. Slot & Details
        </div>
        <div className={`p-2.5 rounded-xl border text-center transition ${step >= 3 ? 'bg-[#C8A96E] text-[#0A0E14] border-[#C8A96E]/55' : 'bg-[#111722] text-[#8A8374] border-[#1E2736]'}`}>
          3. Entitlement & Review
        </div>
      </div>

      {/* STEP 1: CATEGORY & SERVICE PICKER */}
      {step === 1 && (
        <div className="space-y-6 bg-[#111722] p-6 sm:p-8 rounded-3xl border border-[#1E2736] shadow-xs">
          <div>
            <h2 className="text-lg font-bold text-[#F4EFE6]">Select Household Trade</h2>
            <p className="text-xs text-[#8A8374]">What type of maintenance do you need assistance with?</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {HOME_SERVICE_CATEGORIES.map(cat => (
              <button
                key={cat.key}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.key);
                  setSelectedServiceCode(cat.services[0]?.code || '');
                }}
                className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between space-y-2 ${
                  selectedCategory === cat.key
                    ? 'bg-[#C8A96E]/10 border-[#C8A96E]/55 text-[#F4EFE6] ring-1 ring-[#C8A96E]/45'
                    : 'bg-[#0D131D] border-[#1E2736] text-[#C4BCB0] hover:bg-[#161E2B]'
                }`}
              >
                <div className="font-bold text-sm">{cat.name}</div>
                <div className="text-[11px] text-[#8A8374]">{cat.services.length} services</div>
              </button>
            ))}
          </div>

          <div className="space-y-3 pt-4 border-t border-[#1E2736]">
            <h3 className="text-sm font-bold text-[#F4EFE6]">Standard Services in {currentCategory.name}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentCategory.services.map(s => (
                <button
                  key={s.code}
                  type="button"
                  onClick={() => setSelectedServiceCode(s.code)}
                  className={`p-3.5 rounded-xl border text-left text-xs transition flex flex-col justify-between space-y-1.5 ${
                    selectedServiceCode === s.code
                      ? 'bg-[#111722] border-[#C8A96E]/55 ring-2 ring-[#C8A96E]/45 shadow-xs'
                      : 'bg-[#0D131D] border-[#1E2736] hover:bg-[#111722]'
                  }`}
                >
                  <div className="font-semibold text-[#F4EFE6]">{s.name}</div>
                  <div className="text-[11px] text-[#8A8374]">Duration: ~{s.estimatedDurationMin} mins • Standard: ₹{s.standardPrice}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-6 py-3 rounded-xl shadow-xs transition"
            >
              <span>Continue to Schedule</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: DATE, TIME & DESCRIPTION */}
      {step === 2 && (
        <div className="space-y-6 bg-[#111722] p-6 sm:p-8 rounded-3xl border border-[#1E2736] shadow-xs">
          <div>
            <h2 className="text-lg font-bold text-[#F4EFE6]">Appointment Time & Issue Details</h2>
            <p className="text-xs text-[#8A8374]">Technicians arrive within your confirmed 2-hour window.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div>
              <label className="block font-semibold text-[#C4BCB0] mb-1.5">Preferred Date *</label>
              <input
                type="date"
                required
                value={preferredDate}
                onChange={e => setPreferredDate(e.target.value)}
                className="w-full text-sm rounded-xl border border-[#1E2736] px-3.5 py-2.5 bg-[#0D131D] focus:outline-none focus:ring-2 focus:ring-[#C8A96E]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#C4BCB0] mb-1.5">2-Hour Arrival Window *</label>
              <select
                value={preferredTimeSlot}
                onChange={e => setPreferredTimeSlot(e.target.value)}
                className="w-full text-sm rounded-xl border border-[#1E2736] px-3.5 py-2.5 bg-[#0D131D] focus:outline-none focus:ring-2 focus:ring-[#C8A96E]"
              >
                {AHMEDABAD_TIME_SLOTS.map((slot: string) => (
                  <option key={slot} value={slot}>{slot}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#C4BCB0] mb-1.5">Issue Description & Notes *</label>
            <textarea
              required
              rows={3}
              placeholder="Please describe symptoms, e.g. 'Kitchen MCB trips whenever geyser and induction are both turned on'..."
              value={issueDescription}
              onChange={e => setIssueDescription(e.target.value)}
              className="w-full text-sm rounded-xl border border-[#1E2736] p-3.5 bg-[#0D131D] focus:outline-none focus:ring-2 focus:ring-[#C8A96E]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#C4BCB0] mb-1.5">Urgency Level</label>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <button
                type="button"
                onClick={() => setUrgency('STANDARD')}
                className={`p-3 rounded-xl border text-left transition ${
                  urgency === 'STANDARD' ? 'bg-[#C8A96E]/10 border-[#C8A96E]/55 font-semibold text-[#F4EFE6]' : 'bg-[#0D131D] border-[#1E2736]'
                }`}
              >
                <div className="font-bold">Standard Appointment</div>
                <div className="text-[11px] text-[#8A8374]">Scheduled in requested slot</div>
              </button>
              <button
                type="button"
                onClick={() => setUrgency('PRIORITY')}
                className={`p-3 rounded-xl border text-left transition ${
                  urgency === 'PRIORITY' ? 'bg-[#F59E0B]/10 border-amber-500 font-semibold text-[#FCD34D]' : 'bg-[#0D131D] border-[#1E2736]'
                }`}
              >
                <div className="font-bold text-[#FCD34D]">Priority Dispatch</div>
                <div className="text-[11px] text-[#FCD34D]">&lt; 90 min emergency response</div>
              </button>
            </div>
          </div>

          <div className="pt-4 flex items-center justify-between border-t border-[#1E2736]">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C4BCB0] hover:text-[#F4EFE6]"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              type="button"
              disabled={!issueDescription.trim()}
              onClick={handleNext}
              className="inline-flex items-center gap-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-6 py-3 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              <span>Review & Confirm</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: ENTITLEMENT & CONFIRMATION */}
      {step === 3 && (
        <form onSubmit={handleSubmitBooking} className="space-y-6 bg-[#111722] p-6 sm:p-8 rounded-3xl border border-[#1E2736] shadow-xs">
          <div>
            <h2 className="text-lg font-bold text-[#F4EFE6]">Review Booking & Membership Coverage</h2>
            <p className="text-xs text-[#8A8374]">Confirm visit deduction and service location.</p>
          </div>

          {/* Entitlement Banner */}
          {isCovered ? (
            <div className="p-4 rounded-2xl bg-[#10B981]/10 border border-[#6EE7B7]/30 space-y-1.5 text-xs">
              <div className="flex items-center gap-2 text-[#6EE7B7] font-bold">
                <CheckCircle2 className="w-5 h-5 text-[#6EE7B7]" />
                <span>Covered under your {subscription?.planTier} Membership</span>
              </div>
              <p className="text-[#6EE7B7] pl-7 leading-relaxed">
                1 visit will be deducted from your {subscription?.visitsRemainingCurrentPeriod} remaining visits this billing cycle. Complete labour and diagnostics are ₹0.
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[#F59E0B]/10 border border-[#FCD34D]/30 space-y-1 text-xs">
              <div className="flex items-center gap-2 text-[#FCD34D] font-bold">
                <AlertCircle className="w-5 h-5 text-amber-600" />
                <span>Monthly Visit Limit Reached or Non-Member Callout</span>
              </div>
              <p className="text-[#FCD34D] pl-7">
                This visit will be billed at preferential rate ₹399 upon completion.
              </p>
            </div>
          )}

          {/* Booking Summary Card */}
          <div className="p-5 rounded-2xl bg-[#0D131D] border border-[#1E2736] space-y-3 text-xs">
            <div className="flex justify-between py-1 border-b border-[#1E2736]/60">
              <span className="text-[#8A8374]">Service:</span>
              <strong className="text-[#F4EFE6]">{currentServiceItem?.name || customServiceName}</strong>
            </div>
            <div className="flex justify-between py-1 border-b border-[#1E2736]/60">
              <span className="text-[#8A8374]">Category:</span>
              <span className="font-semibold text-[#F4EFE6]">{selectedCategory}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#1E2736]/60">
              <span className="text-[#8A8374]">Scheduled Window:</span>
              <strong className="text-[#F4EFE6]">{preferredDate} ({preferredTimeSlot})</strong>
            </div>
            <div className="flex justify-between py-1 border-b border-[#1E2736]/60">
              <span className="text-[#8A8374]">Service Address:</span>
              <span className="text-[#F4EFE6] text-right max-w-xs">{customer?.apartmentOrSociety}, Flat {customer?.flatOrHouseNumber}, {customer?.locality}, Ahmedabad</span>
            </div>
            <div className="flex justify-between py-1 text-sm font-bold text-[#F4EFE6]">
              <span>Customer Payable Now:</span>
              <span className="text-[#C8A96E]">{isCovered ? '₹0 (Included)' : '₹399'}</span>
            </div>
          </div>

          <div className="pt-4 flex items-center justify-between border-t border-[#1E2736]">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C4BCB0] hover:text-[#F4EFE6]"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-7 py-3.5 rounded-xl shadow-md transition"
            >
              <span>{isSubmitting ? 'Booking & Allocating Technician...' : 'Confirm Booking'}</span>
              <CheckCircle2 className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

    </div>
  );
}

export default function BookServicePage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-[#8A8374]">Loading booking wizard...</div>}>
      <BookServiceWizard />
    </Suspense>
  );
}

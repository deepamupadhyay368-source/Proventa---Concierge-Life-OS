'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react';

export function InstitutionalDemoForm() {
  const [form, setForm] = useState({
    organisation: '',
    organisationType: 'BANK_NBFC_HFC',
    contactPerson: '',
    businessEmail: '',
    designation: '',
    phone: '',
    intendedUseCase: '',
    estimatedPortfolioSize: '6_TO_25',
    preferredMeetingDate: '',
    selectedPackage: '',
    consentToContact: false,
    websiteUrl: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{ referenceId: string; message: string; disclaimer?: string } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const useCase = sp.get('useCase');
    const pkg = sp.get('package');
    if (useCase || pkg) {
      const id = window.setTimeout(() => {
        setForm((prev) => ({
          ...prev,
          intendedUseCase: prev.intendedUseCase || (useCase ? useCase.replace(/-/g, ' ') : ''),
          selectedPackage: prev.selectedPackage || pkg || '',
        }));
      }, 0);
      return () => window.clearTimeout(id);
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/institutional/demo-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error || `Submission failed (HTTP ${res.status}).`);
      }
      setResult({
        referenceId: json?.referenceId || 'PRV-DEMO',
        message: json?.message || 'Enquiry recorded.',
        disclaimer: json?.disclaimer,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit enquiry.');
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <div className="py-10 px-4 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-[#C8A96E]/20 border border-[#C8A96E]/60 text-[#C8A96E] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h3 className="font-editorial text-2xl text-[#F4EFE6]">Institutional Enquiry Recorded</h3>
        <div className="inline-block px-4 py-2 bg-[#0A0E14] border border-[#C8A96E]/40 rounded-[3px] font-mono text-xs text-[#C8A96E]">
          Reference ID: {result.referenceId}
        </div>
        <p className="text-xs text-[#C4BCB0] max-w-md mx-auto leading-relaxed">{result.message}</p>
        {result.disclaimer && (
          <p className="text-[11px] text-[#8A8374] max-w-md mx-auto">{result.disclaimer}</p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
      <h2 className="font-editorial text-2xl text-[#F4EFE6] pb-3 border-b border-[#1E2736]">
        Request Institutional Demo or Pilot Briefing
      </h2>

      {/* Honeypot anti-spam field — hidden from humans */}
      <input
        type="text"
        name="websiteUrl"
        tabIndex={-1}
        autoComplete="off"
        value={form.websiteUrl}
        onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
        className="hidden"
        aria-hidden="true"
      />

      {errorMsg && (
        <div className="bg-rose-950/40 border border-rose-500/40 text-rose-200 px-3.5 py-2.5 rounded-[3px] flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="inst-org" className="block font-semibold text-[#C4BCB0] mb-1">
            Organisation *
          </label>
          <input
            id="inst-org"
            type="text"
            required
            placeholder="e.g. Example NBFC / Law Chambers"
            value={form.organisation}
            onChange={(e) => setForm({ ...form, organisation: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6] focus:outline-none focus:ring-1 focus:ring-[#C8A96E]"
          />
        </div>
        <div>
          <label htmlFor="inst-org-type" className="block font-semibold text-[#C4BCB0] mb-1">
            Organisation Type *
          </label>
          <select
            id="inst-org-type"
            value={form.organisationType}
            onChange={(e) => setForm({ ...form, organisationType: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6] focus:outline-none focus:ring-1 focus:ring-[#C8A96E]"
          >
            <option value="BANK_NBFC_HFC">Bank / NBFC / HFC</option>
            <option value="REAL_ESTATE_AIF_FAMILY_OFFICE">Real Estate AIF / Family Office</option>
            <option value="IBBI_REGISTERED_VALUER">IBBI-Registered Valuer</option>
            <option value="PROPERTY_LAW_FIRM">Property Law Firm / Advocate</option>
            <option value="INSTITUTIONAL_INVESTOR">Institutional Investor</option>
            <option value="CORPORATE_DEVELOPER">Corporate / Developer</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="inst-contact" className="block font-semibold text-[#C4BCB0] mb-1">
            Contact Person *
          </label>
          <input
            id="inst-contact"
            type="text"
            required
            value={form.contactPerson}
            onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6] focus:outline-none focus:ring-1 focus:ring-[#C8A96E]"
          />
        </div>
        <div>
          <label htmlFor="inst-designation" className="block font-semibold text-[#C4BCB0] mb-1">
            Designation *
          </label>
          <input
            id="inst-designation"
            type="text"
            required
            placeholder="e.g. Head of Credit / Partner"
            value={form.designation}
            onChange={(e) => setForm({ ...form, designation: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6] focus:outline-none focus:ring-1 focus:ring-[#C8A96E]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="inst-email" className="block font-semibold text-[#C4BCB0] mb-1">
            Official Business Email *
          </label>
          <input
            id="inst-email"
            type="email"
            required
            placeholder="name@institution.in"
            value={form.businessEmail}
            onChange={(e) => setForm({ ...form, businessEmail: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6] focus:outline-none focus:ring-1 focus:ring-[#C8A96E]"
          />
        </div>
        <div>
          <label htmlFor="inst-phone" className="block font-semibold text-[#C4BCB0] mb-1">
            Phone Number *
          </label>
          <input
            id="inst-phone"
            type="tel"
            required
            placeholder="+91 98250 XXXXX"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6] focus:outline-none focus:ring-1 focus:ring-[#C8A96E]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="inst-size" className="block font-semibold text-[#C4BCB0] mb-1">
            Estimated Portfolio Size *
          </label>
          <select
            id="inst-size"
            value={form.estimatedPortfolioSize}
            onChange={(e) => setForm({ ...form, estimatedPortfolioSize: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6] focus:outline-none focus:ring-1 focus:ring-[#C8A96E]"
          >
            <option value="EVALUATING_SINGLE_ASSET">Evaluating single asset</option>
            <option value="1_TO_5">1–5 properties</option>
            <option value="6_TO_25">6–25 properties</option>
            <option value="26_TO_100">26–100 properties</option>
            <option value="100_PLUS">100+ properties</option>
          </select>
        </div>
        <div>
          <label htmlFor="inst-date" className="block font-semibold text-[#C4BCB0] mb-1">
            Preferred Meeting Date (Optional)
          </label>
          <input
            id="inst-date"
            type="date"
            value={form.preferredMeetingDate}
            onChange={(e) => setForm({ ...form, preferredMeetingDate: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6] focus:outline-none focus:ring-1 focus:ring-[#C8A96E]"
          />
        </div>
      </div>

      <div>
        <label htmlFor="inst-package" className="block font-semibold text-[#C4BCB0] mb-1">
          Package / Interest (Optional)
        </label>
        <input
          id="inst-package"
          type="text"
          placeholder="e.g. five-property-pilot / enterprise-api"
          value={form.selectedPackage}
          onChange={(e) => setForm({ ...form, selectedPackage: e.target.value })}
          className="w-full px-3 py-2.5 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6] focus:outline-none focus:ring-1 focus:ring-[#C8A96E]"
        />
      </div>

      <div>
        <label htmlFor="inst-usecase" className="block font-semibold text-[#C4BCB0] mb-1">
          Intended Use Case *
        </label>
        <textarea
          id="inst-usecase"
          required
          rows={3}
          placeholder="e.g. Collateral screening for commercial & industrial loans in Ahmedabad / Sanand / GIFT City..."
          value={form.intendedUseCase}
          onChange={(e) => setForm({ ...form, intendedUseCase: e.target.value })}
          className="w-full p-3 bg-[#0A0E14] border border-[#1E2736] rounded-[3px] text-[#F4EFE6] focus:outline-none focus:ring-1 focus:ring-[#C8A96E]"
        />
      </div>

      <label className="flex items-start gap-2.5 text-[11px] text-[#C4BCB0] cursor-pointer">
        <input
          type="checkbox"
          required
          checked={form.consentToContact}
          onChange={(e) => setForm({ ...form, consentToContact: e.target.checked })}
          className="mt-0.5 accent-[#C8A96E]"
        />
        <span>
          I consent to PROVENTA contacting me regarding this institutional enquiry. I understand submitting this form does not create a subscription, legal opinion, or certified valuation engagement.
        </span>
      </label>

      <button
        type="submit"
        disabled={submitting}
        className="w-full bg-[#C8A96E] hover:bg-[#D9BC84] disabled:opacity-50 text-[#0A0E14] text-xs font-bold uppercase tracking-[0.14em] py-3.5 rounded-[3px] inline-flex items-center justify-center gap-2 transition-colors"
      >
        <span>{submitting ? 'Submitting Enquiry...' : 'Submit Institutional Demo Request'}</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </form>
  );
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { REAL_ESTATE_MEMBERSHIP_PLANS } from '@/lib/real-estate/constants';
import {
  INSTITUTIONAL_LEGAL_DISCLAIMER,
  INSTITUTIONAL_PRICING_PACKAGES,
} from '@/lib/institutional/config';
import { ArrowRight, Building2, Check, Shield, ShieldAlert } from 'lucide-react';

export default function PricingPage() {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');

  const pilotsAndPacks = INSTITUTIONAL_PRICING_PACKAGES.filter(
    (p) => p.category === 'PILOT' || p.category === 'CREDIT_PACK'
  );
  const subscriptionsAndEnterprise = INSTITUTIONAL_PRICING_PACKAGES.filter(
    (p) => p.category === 'SUBSCRIPTION' || p.category === 'ENTERPRISE'
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-16 font-sans">
      {/* Header */}
      <section className="border-b border-[#1E2736] pb-10 max-w-3xl space-y-4">
        <div className="inline-flex items-center gap-2">
          <span className="w-1.5 h-1.5 bg-[#C8A96E]" />
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8A96E] font-bold">
            Proposed Launch Pricing · Excl. Applicable GST
          </span>
        </div>
        <h1 className="font-editorial text-4xl sm:text-5xl font-normal tracking-tight text-[#F4EFE6]">
          Institutional pilots, credit packs &amp; ongoing platform access.
        </h1>
        <p className="text-base text-[#C4BCB0] leading-relaxed">
          All institutional packages are contract-initiated enquiries with transparent usage limits and renewal disclosures. No customer is billed or marked subscribed until an executed agreement or verified payment is recorded.
        </p>
      </section>

      {/* Institutional Pilots & Prepaid Credit Packs */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#1E2736] pb-3">
          <div>
            <h2 className="font-editorial text-3xl text-[#F4EFE6]">Institutional Pilots &amp; Credit Packs</h2>
            <p className="text-xs text-[#C4BCB0] mt-1">One-time / prepaid packages (excl. GST) · Zero auto-renewal</p>
          </div>
          <Link href="/sample-dossier" className="text-xs font-semibold text-[#C8A96E] hover:underline">
            Preview Sample Dossier PDF →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {pilotsAndPacks.map((pkg) => (
            <div
              key={pkg.id}
              className={`bg-[#0D131D] border p-6 flex flex-col justify-between rounded-[3px] ${
                pkg.featured
                  ? 'border-[#C8A96E] ring-1 ring-[#C8A96E]/40'
                  : 'border-[#1E2736] hover:border-[#C8A96E]/45'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#C8A96E]">
                    {pkg.category.replace('_', ' ')}
                  </span>
                  {pkg.featured && (
                    <span className="bg-[#C8A96E] text-[#0A0E14] text-[9px] font-bold uppercase px-2 py-0.5 rounded-[2px]">
                      Recommended
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="font-editorial text-2xl text-[#F4EFE6]">{pkg.name}</h3>
                  <div className="font-mono text-2xl font-bold text-[#F4EFE6] mt-2">{pkg.priceDisplay}</div>
                  <p className="text-[11px] font-mono text-[#8A8374] mt-0.5">{pkg.billingNote}</p>
                </div>
                <p className="text-[11px] font-mono text-[#C8A96E] bg-[#0A0E14] border border-[#1E2736] px-2.5 py-1.5 rounded-[2px]">
                  Allowance: {pkg.propertyAllowance}
                </p>
                <p className="text-xs text-[#C4BCB0] leading-relaxed">{pkg.summary}</p>
                <ul className="space-y-2 text-xs text-[#F4EFE6]">
                  {pkg.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-[#C8A96E] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[10px] text-[#8A8374] border-t border-[#1E2736] pt-3">{pkg.renewalPolicy}</p>
              </div>
              <Link
                href={pkg.ctaHref}
                className={`mt-6 w-full py-2.5 text-center text-xs font-bold uppercase tracking-[0.12em] rounded-[3px] inline-flex items-center justify-center gap-1.5 ${
                  pkg.featured
                    ? 'bg-[#C8A96E] text-[#0A0E14] hover:bg-[#D9BC84]'
                    : 'border border-[#2B3648] text-[#F4EFE6] hover:border-[#C8A96E]'
                }`}
              >
                <span>{pkg.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Institutional Subscriptions & Enterprise / API */}
      <section className="space-y-6">
        <div className="border-b border-[#1E2736] pb-3">
          <h2 className="font-editorial text-3xl text-[#F4EFE6]">Institutional Subscriptions &amp; Enterprise / API</h2>
          <p className="text-xs text-[#C4BCB0] mt-1">Ongoing platform agreements (excl. GST) · Contract-billed</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {subscriptionsAndEnterprise.map((pkg) => (
            <div
              key={pkg.id}
              className={`bg-[#0D131D] border p-6 flex flex-col justify-between rounded-[3px] ${
                pkg.featured ? 'border-[#C8A96E]' : 'border-[#1E2736]'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Building2 className="w-4 h-4 text-[#C8A96E]" />
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8A8374]">
                    {pkg.category}
                  </span>
                </div>
                <div>
                  <h3 className="font-editorial text-2xl text-[#F4EFE6]">{pkg.name}</h3>
                  <div className="font-mono text-2xl font-bold text-[#F4EFE6] mt-2">{pkg.priceDisplay}</div>
                  <p className="text-[11px] font-mono text-[#8A8374] mt-0.5">{pkg.billingNote}</p>
                </div>
                <p className="text-[11px] font-mono text-[#C8A96E] bg-[#0A0E14] border border-[#1E2736] px-2.5 py-1.5 rounded-[2px]">
                  {pkg.propertyAllowance}
                </p>
                <p className="text-xs text-[#C4BCB0] leading-relaxed">{pkg.summary}</p>
                <ul className="space-y-2 text-xs text-[#F4EFE6]">
                  {pkg.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-[#C8A96E] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[10px] text-[#8A8374] border-t border-[#1E2736] pt-3">{pkg.renewalPolicy}</p>
              </div>
              <Link
                href={pkg.ctaHref}
                className={`mt-6 w-full py-2.5 text-center text-xs font-bold uppercase tracking-[0.12em] rounded-[3px] inline-flex items-center justify-center gap-1.5 ${
                  pkg.featured
                    ? 'bg-[#C8A96E] text-[#0A0E14] hover:bg-[#D9BC84]'
                    : 'border border-[#2B3648] text-[#F4EFE6] hover:border-[#C8A96E]'
                }`}
              >
                <span>{pkg.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Existing Individual / Consumer Membership Tiers (Preserved Operational) */}
      <section className="space-y-6 border-t border-[#1E2736] pt-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#8A8374]">
              Individual &amp; Existing Member Tiers (Preserved)
            </span>
            <h2 className="font-editorial text-2xl text-[#F4EFE6] mt-1">
              Personal Research Memberships
            </h2>
          </div>
          <div className="inline-flex items-center p-1 bg-[#111722] border border-[#1E2736] w-fit">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-3 py-1.5 text-[11px] font-semibold ${
                billingCycle === 'monthly' ? 'bg-[#C8A96E] text-[#0A0E14]' : 'text-[#C4BCB0]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`px-3 py-1.5 text-[11px] font-semibold ${
                billingCycle === 'annual' ? 'bg-[#C8A96E] text-[#0A0E14]' : 'text-[#C4BCB0]'
              }`}
            >
              Annual (~17% savings)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {REAL_ESTATE_MEMBERSHIP_PLANS.map((plan) => {
            const isAnnual = billingCycle === 'annual';
            const price = isAnnual ? plan.annualPrice : plan.monthlyPrice;
            return (
              <div key={plan.id} className="bg-[#111722] border border-[#1E2736] p-5 flex flex-col justify-between rounded-[3px]">
                <div className="space-y-2">
                  <h3 className="font-editorial text-xl text-[#F4EFE6]">{plan.name}</h3>
                  <div className="font-mono text-xl font-bold text-[#F4EFE6]">
                    ₹{price.toLocaleString('en-IN')}
                  </div>
                  <p className="text-[10px] font-mono text-[#8A8374]">
                    {plan.monthlyPrice === 0 ? 'Free permanently' : isAnnual ? 'per year (excl. GST)' : 'per month (excl. GST)'}
                  </p>
                  <p className="text-[11px] text-[#C4BCB0]">{plan.tagline}</p>
                </div>
                <Link
                  href={plan.monthlyPrice === 0 ? '/signup' : `/signup?plan=${plan.id}&billing=${billingCycle}`}
                  className="mt-5 w-full py-2 text-center border border-[#2B3648] hover:border-[#C8A96E] text-[#F4EFE6] text-[11px] font-semibold uppercase tracking-wider rounded-[3px]"
                >
                  {plan.monthlyPrice === 0 ? 'Start Free' : `Select ${plan.name}`}
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Independence Pledge + Legal Disclaimer */}
      <section className="space-y-4">
        <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-2 rounded-[3px]">
          <div className="flex items-center gap-2 text-xs font-bold text-[#C8A96E] uppercase tracking-wider">
            <Shield className="h-4 w-4" />
            <span>Commercial Independence &amp; Billing Notice</span>
          </div>
          <p className="text-xs text-[#C4BCB0] leading-relaxed">
            PROVENTA accepts zero brokerage commissions or developer advertising fees. Live payment activation for new institutional packages requires executed contract approval; submitting an enquiry does not charge your account or activate a subscription.
          </p>
        </div>

        <div className="bg-[#0D131D]/80 border border-[#1E2736] p-5 flex items-start gap-3 text-[11px] text-[#8A8374] leading-relaxed rounded-[3px]">
          <ShieldAlert className="w-4 h-4 text-[#C8A96E] shrink-0 mt-0.5" />
          <p>{INSTITUTIONAL_LEGAL_DISCLAIMER}</p>
        </div>
      </section>
    </div>
  );
}

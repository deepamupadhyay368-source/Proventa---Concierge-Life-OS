'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  IndianRupee, 
  ArrowLeft, 
  TrendingUp, 
  ShieldAlert, 
  CheckCircle2, 
  PieChart, 
  BarChart3,
  AlertTriangle
} from 'lucide-react';
import { HomePricingEngine } from '@/lib/home/pricing-engine';

export default function AdminFinancePage() {
  const [scenario, setScenario] = useState<'LOW_UTILISATION' | 'EXPECTED_UTILISATION' | 'HIGH_UTILISATION'>('EXPECTED_UTILISATION');

  const currentResult = HomePricingEngine.runScenario(scenario);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E2736] pb-6">
        <div>
          <Link href="/admin" className="text-xs text-[#C8A96E] font-semibold flex items-center gap-1 mb-2 hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Operations Overview
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold text-[#F4EFE6]">Unit Economics & Margin Simulator</h1>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-[3px] bg-[#0D131D] text-[#C8A96E]">
              Live Model
            </span>
          </div>
          <p className="text-xs text-[#8A8374] mt-1">
            Simulates monthly cohort profitability (1,000 Essential, 1,500 Family, 500 Premium members) under varying visit burnout rates.
          </p>
        </div>

        {/* Scenario Toggle */}
        <div className="flex items-center p-1 rounded-xl bg-[#161E2B] border border-[#1E2736] text-xs font-semibold shrink-0">
          <button
            onClick={() => setScenario('LOW_UTILISATION')}
            className={`px-3 py-1.5 rounded-lg transition ${scenario === 'LOW_UTILISATION' ? 'bg-[#111722] text-[#F4EFE6] shadow-xs' : 'text-[#8A8374]'}`}
          >
            Low
          </button>
          <button
            onClick={() => setScenario('EXPECTED_UTILISATION')}
            className={`px-3 py-1.5 rounded-lg transition ${scenario === 'EXPECTED_UTILISATION' ? 'bg-[#C8A96E] text-[#0A0E14] shadow-xs' : 'text-[#8A8374]'}`}
          >
            Expected (Baseline)
          </button>
          <button
            onClick={() => setScenario('HIGH_UTILISATION')}
            className={`px-3 py-1.5 rounded-lg transition ${scenario === 'HIGH_UTILISATION' ? 'bg-amber-600 text-white shadow-xs' : 'text-[#8A8374]'}`}
          >
            High (Stress Test)
          </button>
        </div>
      </div>

      {/* Summary Highlight Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-[#111722] p-6 rounded-2xl border border-[#1E2736] shadow-xs space-y-2">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Gross Subscription Revenue</span>
          <div className="text-3xl font-bold text-[#F4EFE6]">₹{(currentResult.blendedMonthlyRevenue / 100000).toFixed(2)}L</div>
          <div className="text-xs text-[#8A8374]">3,000 active subscriber cohort</div>
        </div>

        <div className="bg-[#111722] p-6 rounded-2xl border border-[#1E2736] shadow-xs space-y-2">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Total Variable Fulfillment Cost</span>
          <div className="text-3xl font-bold text-[#F4EFE6]">₹{(currentResult.blendedVariableCost / 100000).toFixed(2)}L</div>
          <div className="text-xs text-[#8A8374]">Payouts, GST, PG, support & rework</div>
        </div>

        <div className="bg-[#111722] p-6 rounded-2xl border border-[#1E2736] shadow-xs space-y-2">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Contribution Margin (INR)</span>
          <div className={`text-3xl font-bold ${currentResult.isViableOverall ? 'text-[#C8A96E]' : 'text-rose-600'}`}>
            ₹{(currentResult.blendedContributionMarginAmount / 100000).toFixed(2)}L
          </div>
          <div className="text-xs text-[#8A8374]">Net retained cash before fixed tech overhead</div>
        </div>

        <div className="bg-[#111722] p-6 rounded-2xl border border-[#1E2736] shadow-xs space-y-2">
          <span className="text-xs font-bold text-[#8A8374] uppercase tracking-wider">Contribution Margin %</span>
          <div className={`text-3xl font-bold ${currentResult.blendedContributionMarginPercent > 20 ? 'text-emerald-300' : 'text-amber-300'}`}>
            {currentResult.blendedContributionMarginPercent}%
          </div>
          <div className="text-xs text-[#8A8374]">
            {currentResult.isViableOverall ? '✓ Commercially healthy' : '⚠ Margin deficit'}
          </div>
        </div>
      </div>

      {/* Breakdown by Subscription Tier */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-[#F4EFE6]">Tier Economics ({currentResult.label})</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(['ESSENTIAL', 'FAMILY', 'PREMIUM'] as const).map(tier => {
            const sim = currentResult.simulations[tier];
            return (
              <div key={tier} className="bg-[#111722] rounded-3xl p-6 sm:p-7 border border-[#1E2736] shadow-xs space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[#1E2736]">
                    <h3 className="font-bold text-lg text-[#F4EFE6]">{tier}</h3>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[#161E2B] text-[#C4BCB0]">
                      ₹{sim.monthlySubscriptionPrice}/mo
                    </span>
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-[#C4BCB0]">
                      <span>Simulated Cohort Size:</span>
                      <strong className="text-[#F4EFE6]">{sim.projectedSubscribers} homes</strong>
                    </div>
                    <div className="flex justify-between text-[#C4BCB0]">
                      <span>Avg. Visits Burn / Month:</span>
                      <strong className="text-[#C8A96E]">{sim.averageVisitsUsedPerMonth} visits</strong>
                    </div>
                    <div className="flex justify-between text-[#C4BCB0]">
                      <span>Direct Technician Costs:</span>
                      <span>₹{sim.directTechnicianCost.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-[#C4BCB0]">
                      <span>GST (18%) + Gateway (2%):</span>
                      <span>₹{(sim.gstTaxDeduction + sim.paymentGatewayFee).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-[#C4BCB0]">
                      <span>Support & Warranty Reserve:</span>
                      <span>₹{(sim.customerSupportAndCoordinationCost + sim.disputeAndReworkCostReserve).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#1E2736] space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-[#C4BCB0]">Contribution Margin:</span>
                    <span className={`font-bold text-sm ${sim.isProfitable ? 'text-emerald-300' : 'text-rose-600'}`}>
                      ₹{sim.contributionMarginAmount.toLocaleString()} ({sim.contributionMarginPercent}%)
                    </span>
                  </div>
                  <div className="text-[11px] text-[#8A8374]">
                    Break-even point: <strong>{sim.breakEvenVisitsPerMonth} visits/mo</strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Strategic Observations */}
      <div className="bg-[#0D131D] rounded-3xl p-6 sm:p-8 border border-[#1E2736] space-y-3">
        <h4 className="font-bold text-sm text-[#F4EFE6] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#C8A96E]" />
          <span>Key Commercial Findings for Ahmedabad Launch</span>
        </h4>
        <ul className="text-xs text-[#C4BCB0] space-y-2 leading-relaxed">
          <li>
            • <strong>Family Plan (₹599/mo)</strong> provides the optimal blend of household value and platform profitability, generating ~32% contribution margin under expected 1.3 visits/mo utilization.
          </li>
          <li>
            • <strong>Emergency SLA buffer</strong> is protected because technician payouts are fixed at ₹350 standard, allowing predictable cost modeling without volatile surge fees.
          </li>
          <li>
            • <strong>Annual subscriptions</strong> with 20% discount lock in positive annual cash flow upfront while reducing churn below 3% in Indian residential societies.
          </li>
        </ul>
      </div>

    </div>
  );
}

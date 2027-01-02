'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Building, ShieldCheck, CheckCircle2, ArrowRight, Users, Wrench, PhoneCall } from 'lucide-react';
import { homeDataStore } from '@/lib/home/repository';

export default function SocietiesPage() {
  const societies = homeDataStore.getAllSocieties();
  const [formData, setFormData] = useState({
    societyName: '',
    locality: 'South Bopal',
    totalFlats: '',
    contactPerson: '',
    contactPhone: '',
    contactRole: 'Chairman / Secretary'
  });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-16 space-y-16">
      
      {/* Header */}
      <div className="text-center space-y-4 max-w-2xl mx-auto">
        <span className="text-xs font-bold uppercase tracking-widest text-[#C8A96E] bg-[#C8A96E]/10 px-3 py-1 rounded-[3px] border border-[#C8A96E]/55">
          Apartment & Community Programs
        </span>
        <h1 className="text-4xl font-bold text-[#F4EFE6]">PROVENTA Society Partnerships</h1>
        <p className="text-[#C4BCB0] text-sm leading-relaxed">
          Comprehensive household care and infrastructure maintenance solutions tailored for Resident Welfare Associations (RWAs) and apartment committees across Ahmedabad.
        </p>
      </div>

      {/* Two Partnership Models */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        <div className="bg-[#111722] rounded-3xl p-8 border border-[#1E2736] shadow-xs space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-[#C8A96E]/10 text-[#C8A96E] flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-[#F4EFE6]">Bulk Community Contract</h3>
            <p className="text-xs text-[#8A8374] mt-1">RWA-funded society-wide maintenance package</p>
          </div>
          <p className="text-xs text-[#C4BCB0] leading-relaxed">
            The society committee negotiates a bulk rate for all residential flats. We station a dedicated technician pod on-site during peak hours, handling both internal household issues and common-area electrical/pumping infrastructure.
          </p>
          <ul className="text-xs text-[#C4BCB0] space-y-2 pt-2 border-t border-[#1E2736]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#C8A96E]" />
              <span>Dedicated on-premise technician station</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#C8A96E]" />
              <span>Up to 20% discount on standard membership fees</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#C8A96E]" />
              <span>Monthly audit of overhead pumps and generator panels</span>
            </li>
          </ul>
        </div>

        <div className="bg-[#111722] rounded-3xl p-8 border border-[#1E2736] shadow-xs space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-[#3B82F6]/10 text-[#C8A96E] flex items-center justify-center">
            <Building className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-[#F4EFE6]">Preferential Society Code</h3>
            <p className="text-xs text-[#8A8374] mt-1">Individual resident opt-in program</p>
          </div>
          <p className="text-xs text-[#C4BCB0] leading-relaxed">
            The RWA endorses PROVENTA Home without incurring common society expenses. Residents receive an exclusive society promo code granting 10-15% discount on annual memberships and priority dispatch.
          </p>
          <ul className="text-xs text-[#C4BCB0] space-y-2 pt-2 border-t border-[#1E2736]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#C8A96E]" />
              <span>Zero financial commitment from RWA funds</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#C8A96E]" />
              <span>10–15% exclusive discount for society residents</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#C8A96E]" />
              <span>Free quarterly plumbing health camp for residents</span>
            </li>
          </ul>
        </div>

      </div>

      {/* Active Partner Societies */}
      <div className="bg-[#111722] rounded-3xl p-8 border border-[#1E2736] shadow-xs space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#1E2736]">
          <div>
            <h3 className="font-bold text-xl text-[#F4EFE6]">Enrolled Ahmedabad Societies</h3>
            <p className="text-xs text-[#8A8374]">Communities benefiting from managed household care</p>
          </div>
          <span className="text-xs font-semibold text-[#6EE7B7] bg-[#10B981]/10 px-3 py-1 rounded-[3px]">
            Active Deployments
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {societies.map(soc => (
            <div key={soc.id} className="p-5 rounded-2xl bg-[#0D131D] border border-[#1E2736] space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-base text-[#F4EFE6]">{soc.societyName}</h4>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#111722] text-[#C4BCB0] border border-[#1E2736]">
                  {soc.totalFlatsOrUnits} Units
                </span>
              </div>
              <div className="text-xs text-[#C4BCB0] space-y-1">
                <div>Locality: <strong>{soc.locality}, Ahmedabad ({soc.pincode})</strong></div>
                <div>Enrolled Residents: <strong className="text-[#C8A96E]">{soc.enrolledHouseholdsCount} Flats</strong></div>
                <div>Partnership Model: <strong>{soc.partnershipModel.replace('_', ' ')}</strong></div>
                <div>Negotiated Discount: <strong className="text-[#6EE7B7]">{soc.negotiatedDiscountPercent}% off</strong></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Enquiry Form */}
      <div className="bg-[#0A0E14] rounded-3xl p-8 sm:p-12 border border-[#1E2736]">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="text-center space-y-2">
            <h3 className="text-2xl font-bold text-[#F4EFE6]">Register Your Society for a Pilot Program</h3>
            <p className="text-xs text-[#C4BCB0]">
              Our community partnership manager will visit your society office for a presentation and free infrastructure inspection.
            </p>
          </div>

          {submitted ? (
            <div className="p-6 rounded-2xl bg-[#10B981]/10 border border-[#6EE7B7]/30 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-[#6EE7B7] text-sm">Thank you for your enquiry!</h4>
              <p className="text-xs text-[#6EE7B7]">
                Our Ahmedabad community manager will reach out within 24 hours to schedule a meeting.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="bg-[#111722] p-6 sm:p-8 rounded-2xl border border-[#1E2736] space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#C4BCB0] mb-1">Society Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Goyal Orchid Whitefield"
                  value={formData.societyName}
                  onChange={e => setFormData({ ...formData, societyName: e.target.value })}
                  className="w-full text-sm rounded-xl border border-[#1E2736] px-3.5 py-2.5 bg-[#0D131D] focus:outline-none focus:ring-2 focus:ring-[#C8A96E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#C4BCB0] mb-1">Locality (Ahmedabad) *</label>
                  <input
                    type="text"
                    required
                    value={formData.locality}
                    onChange={e => setFormData({ ...formData, locality: e.target.value })}
                    className="w-full text-sm rounded-xl border border-[#1E2736] px-3.5 py-2.5 bg-[#0D131D] focus:outline-none focus:ring-2 focus:ring-[#C8A96E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#C4BCB0] mb-1">Total Residential Flats *</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 240"
                    value={formData.totalFlats}
                    onChange={e => setFormData({ ...formData, totalFlats: e.target.value })}
                    className="w-full text-sm rounded-xl border border-[#1E2736] px-3.5 py-2.5 bg-[#0D131D] focus:outline-none focus:ring-2 focus:ring-[#C8A96E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#C4BCB0] mb-1">Contact Person Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Patel"
                    value={formData.contactPerson}
                    onChange={e => setFormData({ ...formData, contactPerson: e.target.value })}
                    className="w-full text-sm rounded-xl border border-[#1E2736] px-3.5 py-2.5 bg-[#0D131D] focus:outline-none focus:ring-2 focus:ring-[#C8A96E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#C4BCB0] mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98250 XXXXX"
                    value={formData.contactPhone}
                    onChange={e => setFormData({ ...formData, contactPhone: e.target.value })}
                    className="w-full text-sm rounded-xl border border-[#1E2736] px-3.5 py-2.5 bg-[#0D131D] focus:outline-none focus:ring-2 focus:ring-[#C8A96E]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold py-3.5 rounded-xl shadow-md transition flex items-center justify-center gap-2 mt-4"
              >
                <span>Request Society Partnership Proposal</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>

    </div>
  );
}

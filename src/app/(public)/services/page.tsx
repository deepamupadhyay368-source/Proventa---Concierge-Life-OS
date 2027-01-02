'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Zap, 
  Droplet, 
  Hammer, 
  Wind, 
  Sparkles, 
  ShieldAlert, 
  CheckCircle2, 
  Clock, 
  CalendarCheck,
  ChevronDown,
  Info
} from 'lucide-react';
import { HOME_SERVICE_CATEGORIES } from '@/lib/home/constants';

export default function ServicesPage() {
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<string>('ALL');

  const filteredCategories = selectedCategoryKey === 'ALL'
    ? HOME_SERVICE_CATEGORIES
    : HOME_SERVICE_CATEGORIES.filter(c => c.key === selectedCategoryKey);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16 space-y-12">
      
      {/* Header */}
      <div className="text-center space-y-4 max-w-2xl mx-auto">
        <span className="text-xs font-bold uppercase tracking-widest text-[#C8A96E] bg-[#C8A96E]/10 px-3 py-1 rounded-[3px] border border-[#C8A96E]/55">
          Standardized Catalogue
        </span>
        <h1 className="text-4xl font-bold text-[#F4EFE6]">Our Service Catalogue</h1>
        <p className="text-[#C4BCB0] text-sm leading-relaxed">
          Clear inclusions, transparent durations, safety protocols, and upfront material pricing across 7 core domestic trades in Ahmedabad.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-center gap-2 border-b border-[#1E2736] pb-4">
        <button
          onClick={() => setSelectedCategoryKey('ALL')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
            selectedCategoryKey === 'ALL'
              ? 'bg-[#C8A96E] text-[#0A0E14]'
              : 'bg-[#111722] text-[#C4BCB0] hover:bg-[#161E2B] border border-[#1E2736]'
          }`}
        >
          All Categories
        </button>
        {HOME_SERVICE_CATEGORIES.map(cat => (
          <button
            key={cat.key}
            onClick={() => setSelectedCategoryKey(cat.key)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
              selectedCategoryKey === cat.key
                ? 'bg-[#C8A96E] text-[#0A0E14]'
                : 'bg-[#111722] text-[#C4BCB0] hover:bg-[#161E2B] border border-[#1E2736]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Categories & Service Items */}
      <div className="space-y-14">
        {filteredCategories.map(cat => (
          <div key={cat.key} className="space-y-6">
            <div className="border-b border-[#1E2736] pb-3 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-[#F4EFE6]">{cat.name}</h2>
                <p className="text-xs text-[#8A8374]">{cat.description}</p>
              </div>
              <span className="text-xs font-mono text-[#8A8374] font-medium">
                {cat.services.length} services
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {cat.services.map(srv => (
                <div key={srv.id} className="bg-[#111722] rounded-2xl p-6 border border-[#1E2736] shadow-xs flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono font-bold text-[#8A8374]">{srv.code}</span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C4BCB0] bg-[#161E2B] px-2 py-0.5 rounded">
                        <Clock className="w-3 h-3 text-[#8A8374]" />
                        <span>~{srv.estimatedDurationMin} mins</span>
                      </span>
                    </div>

                    <h3 className="font-bold text-base text-[#F4EFE6] leading-snug">{srv.name}</h3>
                    <p className="text-xs text-[#C4BCB0] leading-relaxed">{srv.description}</p>

                    {/* Inclusions */}
                    <div className="pt-2 border-t border-[#1E2736] space-y-1.5">
                      <span className="text-[11px] font-bold text-[#8A8374] uppercase tracking-wider block">Scope of Work</span>
                      <ul className="text-xs text-[#C4BCB0] space-y-1">
                        {srv.inclusions.map((inc, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#6EE7B7] shrink-0 mt-0.5" />
                            <span>{inc}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Exclusions */}
                    {srv.exclusions.length > 0 && (
                      <div className="pt-1 text-[11px] text-[#8A8374]">
                        <span className="font-semibold text-[#C4BCB0]">Exclusions: </span>
                        <span>{srv.exclusions.join(', ')}</span>
                      </div>
                    )}
                  </div>

                  {/* Pricing & Booking Action */}
                  <div className="pt-4 border-t border-[#1E2736] flex items-center justify-between">
                    <div>
                      <div className="text-[11px] text-[#8A8374]">Non-member price</div>
                      <div className="font-bold text-[#F4EFE6] text-sm">₹{srv.standardPrice}</div>
                    </div>
                    <Link
                      href={`/customer/book?service=${srv.code}`}
                      className="inline-flex items-center gap-1.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-3.5 py-2 rounded-lg transition"
                    >
                      <CalendarCheck className="w-3.5 h-3.5" />
                      <span>Book Service</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

    </div>
  );
}

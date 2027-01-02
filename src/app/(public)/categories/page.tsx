'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { CONSTRUCTION_CATEGORIES } from '@/lib/procurement/categories';

export default function CategoriesCataloguePage() {
  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] font-sans">
      {/* Header Banner */}
      <section className="border-b border-[#1E2736] bg-[#111722] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#161E2B] border border-[#1E2736] text-xs font-mono text-[#C8A96E] uppercase tracking-wider font-semibold rounded-[3px]">
            <span>CONSTRUCTION & INFRASTRUCTURE TAXONOMY</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#F4EFE6] max-w-4xl leading-tight">
            Commercial Material Catalogue
          </h1>
          <p className="text-sm sm:text-base text-[#C4BCB0] max-w-3xl leading-relaxed">
            10 core & extended construction and infrastructure categories available for wholesale procurement, competitive quotation bidding, and coordinated site delivery across Gujarat and India.
          </p>
        </div>
      </section>

      {/* Catalogue Sections */}
      <section className="py-16 bg-[#0A0E14]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-12">
          {CONSTRUCTION_CATEGORIES.map((cat, idx) => (
            <div
              key={cat.slug}
              id={cat.slug}
              className="bg-[#111722] border border-[#1E2736] shadow-subtle scroll-mt-24 overflow-hidden rounded-[4px]"
            >
              {/* Category Top Banner */}
              <div className="p-6 lg:p-8 space-y-3 border-b border-[#1E2736] bg-[#0A0E14]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="font-mono text-xs uppercase tracking-widest text-[#C8A96E] font-semibold">
                    DIVISION {String(idx + 1).padStart(2, '0')} · {cat.division} CATEGORY
                  </div>
                  <span className="font-mono text-xs px-2.5 py-0.5 bg-[#111722] border border-[#1E2736] text-[#C8A96E] rounded-[3px] font-semibold">
                    {cat.standards}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F4EFE6]">
                  {cat.name}
                </h2>
                <p className="text-xs sm:text-sm text-[#C4BCB0] leading-relaxed max-w-3xl">
                  {cat.description}
                </p>
              </div>

              {/* Items Table */}
              <div className="p-6 lg:p-8">
                <div className="font-mono text-xs uppercase tracking-wider text-[#F4EFE6] font-semibold pb-3 mb-4 border-b border-[#1E2736] flex justify-between items-center">
                  <span>Standard Specifications &amp; Procurement Units</span>
                  <span className="text-[#C4BCB0] text-[11px] font-normal">Default: {cat.defaultUnit}</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-sans">
                    <thead>
                      <tr className="border-b border-[#1E2736] font-mono uppercase text-[#C4BCB0] bg-[#161E2B]">
                        <th className="py-2.5 px-3">Subcategory Classification</th>
                        <th className="py-2.5 px-4">Standard Procurement Units</th>
                        <th className="py-2.5 pl-4">Engineering Specs &amp; Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DDE2DB]">
                      {cat.subcategories.map((sub, sIdx) => (
                        <tr key={sIdx} className="hover:bg-[#0A0E14] transition-colors">
                          <td className="py-3 px-3 font-semibold text-[#F4EFE6]">{sub.name}</td>
                          <td className="py-3 px-4 font-mono text-[#C8A96E] font-semibold">
                            {sub.standardUnits.join(', ')}
                          </td>
                          <td className="py-3 pl-4 text-[#C4BCB0] font-mono text-[11px]">
                            {sub.commonSpecs?.join(' · ') || sub.description}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pt-6 mt-6 border-t border-[#1E2736] flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-xs text-[#C4BCB0]">
                    Supported Order Units: {cat.supportedUnits.join(', ')}
                  </div>
                  <Link
                    href={`/rfq/new?category=${cat.slug}`}
                    className="px-6 py-2.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] font-semibold text-xs uppercase tracking-wider transition-colors inline-flex items-center gap-2 rounded-[3px]"
                  >
                    <span>Request Quotation for {cat.name}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#C8A96E]" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

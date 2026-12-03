'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { CONSTRUCTION_CATEGORIES } from '@/lib/procurement/categories';

export default function CategoriesCataloguePage() {
  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] font-sans">
      {/* Header Banner */}
      <section className="border-b border-[#DDE2DB] bg-[#FFFFFF] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#EEF0EA] border border-[#DDE2DB] text-xs font-mono text-[#173C32] uppercase tracking-wider font-semibold rounded-[3px]">
            <span>CONSTRUCTION & INFRASTRUCTURE TAXONOMY</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#263238] max-w-4xl leading-tight">
            Commercial Material Catalogue
          </h1>
          <p className="text-sm sm:text-base text-[#68736D] max-w-3xl leading-relaxed">
            10 core & extended construction and infrastructure categories available for wholesale procurement, competitive quotation bidding, and coordinated site delivery across Gujarat and India.
          </p>
        </div>
      </section>

      {/* Catalogue Sections */}
      <section className="py-16 bg-[#F7F7F2]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-12">
          {CONSTRUCTION_CATEGORIES.map((cat, idx) => (
            <div
              key={cat.slug}
              id={cat.slug}
              className="bg-[#FFFFFF] border border-[#DDE2DB] shadow-[0_1px_2px_rgba(38,50,56,0.04)] scroll-mt-24 overflow-hidden rounded-[4px]"
            >
              {/* Category Top Banner */}
              <div className="p-6 lg:p-8 space-y-3 border-b border-[#DDE2DB] bg-[#F7F7F2]/60">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="font-mono text-xs uppercase tracking-widest text-[#173C32] font-semibold">
                    DIVISION {String(idx + 1).padStart(2, '0')} · {cat.division} CATEGORY
                  </div>
                  <span className="font-mono text-xs px-2.5 py-0.5 bg-[#FFFFFF] border border-[#DDE2DB] text-[#B59A70] rounded-[3px] font-semibold">
                    {cat.standards}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#263238]">
                  {cat.name}
                </h2>
                <p className="text-xs sm:text-sm text-[#68736D] leading-relaxed max-w-3xl">
                  {cat.description}
                </p>
              </div>

              {/* Items Table */}
              <div className="p-6 lg:p-8">
                <div className="font-mono text-xs uppercase tracking-wider text-[#263238] font-semibold pb-3 mb-4 border-b border-[#DDE2DB] flex justify-between items-center">
                  <span>Standard Specifications &amp; Procurement Units</span>
                  <span className="text-[#68736D] text-[11px] font-normal">Default: {cat.defaultUnit}</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-sans">
                    <thead>
                      <tr className="border-b border-[#DDE2DB] font-mono uppercase text-[#68736D] bg-[#EEF0EA]/50">
                        <th className="py-2.5 px-3">Subcategory Classification</th>
                        <th className="py-2.5 px-4">Standard Procurement Units</th>
                        <th className="py-2.5 pl-4">Engineering Specs &amp; Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DDE2DB]">
                      {cat.subcategories.map((sub, sIdx) => (
                        <tr key={sIdx} className="hover:bg-[#F7F7F2] transition-colors">
                          <td className="py-3 px-3 font-semibold text-[#263238]">{sub.name}</td>
                          <td className="py-3 px-4 font-mono text-[#173C32] font-semibold">
                            {sub.standardUnits.join(', ')}
                          </td>
                          <td className="py-3 pl-4 text-[#68736D] font-mono text-[11px]">
                            {sub.commonSpecs?.join(' · ') || sub.description}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pt-6 mt-6 border-t border-[#DDE2DB] flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-xs text-[#68736D]">
                    Supported Order Units: {cat.supportedUnits.join(', ')}
                  </div>
                  <Link
                    href={`/rfq/new?category=${cat.slug}`}
                    className="px-6 py-2.5 bg-[#173C32] hover:bg-[#102B24] text-[#FFFFFF] font-semibold text-xs uppercase tracking-wider transition-colors inline-flex items-center gap-2 rounded-[3px]"
                  >
                    <span>Request Quotation for {cat.name}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#B59A70]" />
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

'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { BuyerWorkspaceShell } from '@/components/procurement/BuyerWorkspaceShell';
import { Search, ShieldCheck, ArrowRight } from 'lucide-react';
import type { MaterialCategoryDefinition } from '@/lib/construction-procurement/taxonomy';

const DIVISIONS = [
  { key: 'ALL', label: 'All Divisions' },
  { key: 'CIVIL_STRUCTURAL', label: 'Civil & Structural' },
  { key: 'ELECTRICAL', label: 'Electrical' },
  { key: 'PLUMBING', label: 'Plumbing & MEP' },
  { key: 'FINISHING', label: 'Finishing' },
  { key: 'SITE_EQUIPMENT', label: 'Safety & Site Equipment' },
];

export default function MaterialCataloguePage() {
  const [categories, setCategories] = useState<MaterialCategoryDefinition[]>([]);
  const [division, setDivision] = useState('ALL');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (division !== 'ALL') params.set('division', division);
        if (query.trim()) params.set('q', query.trim());
        const res = await fetch(`/api/procurement/catalogue?${params.toString()}`);
        const json = await res.json();
        if (json.success) setCategories(json.data || []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [division, query]);

  return (
    <BuyerWorkspaceShell
      title="Construction Material Catalogue"
      subtitle="Structured technical specification schemas enforcing like-for-like supplier quotation comparisons across Indian BIS standards."
      actions={
        <Link
          href="/rfq/new"
          className="px-4 py-2 bg-[#C8A96E] hover:bg-[#0A0E14] text-[#0A0E14] text-xs font-semibold rounded-xs inline-flex items-center gap-1.5"
        >
          <span>Create Specification-Locked RFQ</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#C8A96E]" />
        </Link>
      }
    >
      <div className="bg-[#111722] border border-[#1E2736] p-4 rounded-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {DIVISIONS.map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => setDivision(d.key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xs transition-colors ${
                division === d.key
                  ? 'bg-[#C8A96E] text-[#0A0E14]'
                  : 'bg-[#161E2B] text-[#292F3D] hover:bg-[#DCE2E8]'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#C4BCB0] absolute left-3 top-2.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search material or IS standard..."
            className="w-full h-9 pl-9 pr-3 border border-[#1E2736] text-xs rounded-xs"
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-[#111722] border border-[#1E2736] p-10 text-center text-xs text-[#C4BCB0]">
          Loading structured material taxonomy...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {categories.map((cat) => (
            <div key={cat.slug} className="bg-[#111722] border border-[#1E2736] p-5 rounded-xs space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[#EEF0EA] pb-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#C8A96E] font-bold">
                    {cat.division.replace(/_/g, ' ')} &bull; {cat.standardReference}
                  </span>
                  <h2 className="text-base font-bold text-[#C8A96E] mt-0.5">{cat.name}</h2>
                </div>
                <div className="text-right font-mono text-[10px] text-[#C4BCB0]">
                  <div>UNIT: <strong className="text-[#C8A96E]">{cat.defaultUnit}</strong></div>
                  <div>GST: <strong className="text-[#C8A96E]">{cat.gstRatePercent}%</strong></div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-[#292F3D] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C8A96E]" />
                  <span>Required Technical Specification Attributes</span>
                </div>
                <div className="divide-y divide-[#EEF0EA] border border-[#EEF0EA] text-xs">
                  {cat.specAttributes.map((attr) => (
                    <div key={attr.key} className="p-2.5 flex items-center justify-between gap-2 bg-[#0A0E14]">
                      <div>
                        <span className="font-semibold text-[#C8A96E]">{attr.label}</span>
                        {attr.materiallyCritical && (
                          <span className="ml-2 text-[9px] font-mono uppercase px-1.5 py-0.5 bg-[#C8A96E] text-[#C8A96E] rounded-xs">
                            Equivalence Lock
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#C4BCB0] truncate max-w-[180px]">
                        {attr.exampleValues.slice(0, 3).join(', ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </BuyerWorkspaceShell>
  );
}

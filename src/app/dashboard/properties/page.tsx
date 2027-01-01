'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building, ArrowUpRight, Plus } from 'lucide-react';

interface PropertyOsRecord {
  id: string;
  title: string;
  locality: string;
  city: string;
  propertyType: string;
  carpetAreaSqFt?: number | null;
  status?: string | null;
}

export default function MyPropertiesPage() {
  const [properties, setProperties] = useState<PropertyOsRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/real-estate/property-os')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Unable to load your Property OS records.');
        }
        return res.json();
      })
      .then((json) => {
        if (!active) return;
        setProperties(Array.isArray(json?.properties) ? json.properties : []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load properties.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E2736] pb-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#C8A96E] font-bold">
            Asset Registry
          </span>
          <h1 className="text-2xl font-semibold text-[#F4EFE6]">
            My Tracked Real Estate Portfolio
          </h1>
        </div>

        <Link
          href="/dashboard/property-vault?action=new"
          className="h-10 px-4 bg-[#C8A96E] text-[#0A0E14] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 hover:bg-[#C8A96E]/90 self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Property</span>
        </Link>
      </div>

      {loading ? (
        <div className="bg-[#111722] border border-[#1E2736] p-8 text-center text-xs text-[#C4BCB0]">
          Loading your Property OS Vault…
        </div>
      ) : error ? (
        <div role="alert" className="bg-rose-950/40 border border-rose-700/50 p-4 text-xs text-rose-300">
          {error}
        </div>
      ) : properties.length === 0 ? (
        <div className="bg-[#111722] border border-[#1E2736] p-8 sm:p-10 text-center space-y-3">
          <div className="h-10 w-10 mx-auto rounded-[var(--radius)] bg-[var(--bg-surface)] border border-[#1E2736] flex items-center justify-center text-[#C8A96E]">
            <Building className="h-5 w-5" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-sm font-semibold text-[#F4EFE6]">
              No properties registered yet
            </h2>
            <p className="text-xs text-[#C4BCB0] leading-relaxed">
              Your private Property OS Vault currently holds 0 properties. Add a property to monitor documents, valuations, and risk intelligence.
            </p>
          </div>
          <div className="pt-1">
            <Link
              href="/dashboard/property-vault?action=new"
              className="inline-flex items-center gap-1.5 h-9 px-4 bg-[#C8A96E] text-[#0A0E14] text-xs font-semibold uppercase tracking-wider hover:bg-[#C8A96E]/90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Register First Property</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="bg-[#111722] border border-[#1E2736]">
          <div
            className="lg:hidden px-3.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] border-b border-[#1E2736] text-right"
            aria-hidden="true"
          >
            Swipe table &rarr;
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#0A0E14] border-b border-[#1E2736] text-[#F4EFE6]">
                  <th className="p-3.5 font-bold uppercase tracking-wider">Property</th>
                  <th className="p-3.5 font-bold uppercase tracking-wider">Locality</th>
                  <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Type</th>
                  <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Carpet Area</th>
                  <th className="p-3.5 font-bold uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2736]/50">
                {properties.map((p) => (
                  <tr key={p.id} className="hover:bg-[#161E2B]/40 transition-colors">
                    <td className="p-3.5">
                      <div className="font-bold text-[#F4EFE6]">{p.title}</div>
                    </td>
                    <td className="p-3.5 text-[#C4BCB0]">
                      {p.locality}{p.city ? `, ${p.city}` : ''}
                    </td>
                    <td className="p-3.5 font-mono text-[#F4EFE6]">{p.propertyType}</td>
                    <td className="p-3.5 font-mono text-[#F4EFE6] tabular-nums">
                      {p.carpetAreaSqFt ? `${p.carpetAreaSqFt} sq ft` : '—'}
                    </td>
                    <td className="p-3.5 text-right whitespace-nowrap">
                      <Link
                        href={`/dashboard/property-vault?id=${encodeURIComponent(p.id)}`}
                        className="inline-flex items-center gap-1 h-8 px-3 bg-[#C8A96E] text-[#0A0E14] text-[11px] font-bold uppercase tracking-wider hover:bg-[#C8A96E]/90"
                      >
                        <span>Vault</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

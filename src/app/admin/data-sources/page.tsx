'use client';

import { useState, useEffect } from 'react';
import { Database, Plus, CheckCircle2, ShieldCheck, RefreshCw, AlertTriangle, ExternalLink } from 'lucide-react';

export default function AdminDataSourcesPage() {
  const [sources, setSources] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    officialDomain: '',
    sourceCategory: 'REGULATORY_AUTHORITY',
    accessMethod: 'STATUTORY_PUBLIC_INSPECTION',
    permissionStatus: 'PUBLIC_STATUTORY_DISCLOSURE',
    provenanceUrl: '',
    reliabilityScore: '0.95',
  });

  useEffect(() => {
    fetchSources();
  }, []);

  async function fetchSources() {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/research/sources');
      const json = await res.json();
      if (json.success) {
        setSources(json.sources || []);
      } else {
        setError(json.error || 'Failed to fetch sources');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSource(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/research/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const json = await res.json();
      if (json.success) {
        setShowAddModal(false);
        setFormData({
          code: '',
          name: '',
          officialDomain: '',
          sourceCategory: 'REGULATORY_AUTHORITY',
          accessMethod: 'STATUTORY_PUBLIC_INSPECTION',
          permissionStatus: 'PUBLIC_STATUTORY_DISCLOSURE',
          provenanceUrl: '',
          reliabilityScore: '0.95',
        });
        fetchSources();
      } else {
        alert(json.error || 'Failed to register source');
      }
    } catch (err: any) {
      alert(err.message);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DDE2DB] pb-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#173C32] font-bold">
            Official Source Registry & Discovery
          </span>
          <h1 className="font-editorial text-2xl font-bold text-[#263238]">
            Statutory Data Sources & Feeds
          </h1>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="px-3.5 py-2 bg-[#173C32] text-white hover:bg-[#173C32] text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Register Official Source</span>
        </button>
      </div>

      {/* Source Health Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono text-xs">
        <div className="p-3 bg-white border border-[#DDE2DB]">
          <span className="text-[10px] text-[#68736D] uppercase block">Total Registered Sources</span>
          <span className="text-xl font-bold text-[#263238]">{sources.length}</span>
        </div>
        <div className="p-3 bg-white border border-[#DDE2DB]">
          <span className="text-[10px] text-[#68736D] uppercase block">Health Status</span>
          <span className="text-base font-bold text-emerald-800 flex items-center gap-1 mt-0.5">
            <CheckCircle2 className="w-4 h-4" /> 100% Operational
          </span>
        </div>
        <div className="p-3 bg-white border border-[#DDE2DB]">
          <span className="text-[10px] text-[#68736D] uppercase block">Primary Regulatory Feed</span>
          <span className="text-xs font-bold text-[#263238] mt-1 block">Gujarat RERA (GujRERA)</span>
        </div>
        <div className="p-3 bg-white border border-[#DDE2DB]">
          <span className="text-[10px] text-[#68736D] uppercase block">Planning Jurisdictions</span>
          <span className="text-xs font-bold text-[#263238] mt-1 block">AUDA (Ahd) & GUDA (Gnr)</span>
        </div>
      </div>

      {/* Sources Table */}
      <div className="bg-white border border-[#DDE2DB] overflow-x-auto shadow-xs">
        {loading ? (
          <div className="py-12 text-center text-xs font-mono text-[#68736D]">
            Inspecting statutory source health...
          </div>
        ) : error ? (
          <div className="p-4 bg-rose-50 text-rose-800 text-xs font-mono">
            {error}
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#EEF0EA] border-b border-[#DDE2DB] text-[#263238] font-mono">
                <th className="p-3.5 font-bold uppercase tracking-wider">Source Entity</th>
                <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Code</th>
                <th className="p-3.5 font-bold uppercase tracking-wider">Category</th>
                <th className="p-3.5 font-bold uppercase tracking-wider">Access Method</th>
                <th className="p-3.5 font-bold uppercase tracking-wider">Statutory Permission</th>
                <th className="p-3.5 font-bold uppercase tracking-wider font-mono">Reliability</th>
                <th className="p-3.5 font-bold uppercase tracking-wider">Health</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE2DB]/50 text-[11px] font-mono">
              {sources.map((s, idx) => (
                <tr key={idx} className="hover:bg-[#EEF0EA]/40 transition-colors">
                  <td className="p-3.5 font-sans font-bold text-[#263238]">
                    <div className="flex flex-col">
                      <span>{s.name}</span>
                      <a
                        href={s.domain.startsWith('http') ? s.domain : `https://${s.domain}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-[#173C32] hover:underline flex items-center gap-1 mt-0.5"
                      >
                        <span>{s.domain}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  </td>
                  <td className="p-3.5 font-bold text-[#263238]">{s.code}</td>
                  <td className="p-3.5 font-sans text-[#68736D]">{s.category}</td>
                  <td className="p-3.5 font-sans text-[#263238]">{s.accessMethod}</td>
                  <td className="p-3.5 font-sans text-[#173C32] font-semibold">{s.permissionStatus}</td>
                  <td className="p-3.5 font-bold text-[#263238] tabular-nums">
                    {(s.reliabilityScore * 100).toFixed(0)}%
                  </td>
                  <td className="p-3.5">
                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-[10px]">
                      {s.healthStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Source Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DDE2DB] max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="border-b border-[#DDE2DB] pb-3 flex justify-between items-center">
              <h3 className="font-editorial text-lg font-bold text-[#263238]">
                Register Discovered Official Source
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-xs font-mono text-[#68736D] hover:text-[#263238]"
              >
                ✕ Close
              </button>
            </div>

            <form onSubmit={handleRegisterSource} className="space-y-3 text-xs font-mono">
              <div>
                <label className="block text-[#68736D] text-[10px] uppercase font-bold mb-1">Source Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. GUJRERA_OFFICIAL_API"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  className="w-full p-2 border border-[#DDE2DB] bg-[#EEF0EA]/50"
                />
              </div>

              <div>
                <label className="block text-[#68736D] text-[10px] uppercase font-bold mb-1">Source Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Gujarat RERA Portal"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full p-2 border border-[#DDE2DB] bg-[#EEF0EA]/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#68736D] text-[10px] uppercase font-bold mb-1">Official Domain</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. gujrera.gujarat.gov.in"
                    value={formData.officialDomain}
                    onChange={(e) => setFormData({ ...formData, officialDomain: e.target.value })}
                    className="w-full p-2 border border-[#DDE2DB] bg-[#EEF0EA]/50"
                  />
                </div>
                <div>
                  <label className="block text-[#68736D] text-[10px] uppercase font-bold mb-1">Category</label>
                  <input
                    type="text"
                    placeholder="e.g. RERA_REGULATORY"
                    value={formData.sourceCategory}
                    onChange={(e) => setFormData({ ...formData, sourceCategory: e.target.value })}
                    className="w-full p-2 border border-[#DDE2DB] bg-[#EEF0EA]/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#68736D] text-[10px] uppercase font-bold mb-1">Access Method</label>
                <input
                  type="text"
                  placeholder="e.g. STATUTORY_PUBLIC_PORTAL_EXTRACTION"
                  value={formData.accessMethod}
                  onChange={(e) => setFormData({ ...formData, accessMethod: e.target.value })}
                  className="w-full p-2 border border-[#DDE2DB] bg-[#EEF0EA]/50"
                />
              </div>

              <div>
                <label className="block text-[#68736D] text-[10px] uppercase font-bold mb-1">Permission Status</label>
                <input
                  type="text"
                  placeholder="e.g. PUBLIC_STATUTORY_DISCLOSURE_RERA_ACT"
                  value={formData.permissionStatus}
                  onChange={(e) => setFormData({ ...formData, permissionStatus: e.target.value })}
                  className="w-full p-2 border border-[#DDE2DB] bg-[#EEF0EA]/50"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-[#DDE2DB]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 border border-[#DDE2DB] text-[#68736D]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#173C32] text-white font-bold hover:bg-[#173C32]"
                >
                  Register Source
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

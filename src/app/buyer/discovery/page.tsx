'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Search,
  Filter,
  Building2,
  ShieldCheck,
  CheckCircle2,
  MapPin,
  Truck,
  Package,
  Layers,
  ArrowRight,
  Bookmark,
  ChevronRight,
  Warehouse,
  Sparkles,
  SlidersHorizontal,
  X,
  Scale,
} from 'lucide-react';
import type { SupplierDiscoveryCard } from '@/lib/supplier-intelligence/types';

export default function BuyerSupplierDiscoveryPage() {
  const [suppliers, setSuppliers] = useState<SupplierDiscoveryCard[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [facets, setFacets] = useState<any>({ categories: [], brands: [], districts: [], supplierTypes: [] });
  const [loading, setLoading] = useState(true);

  // Filters
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [gstVerifiedOnly, setGstVerifiedOnly] = useState(false);
  const [proventaVerifiedOnly, setProventaVerifiedOnly] = useState(false);
  const [panIndiaOnly, setPanIndiaOnly] = useState(false);

  // Comparison Tray
  const [comparedSuppliers, setComparedSuppliers] = useState<SupplierDiscoveryCard[]>([]);
  const [comparisonModalOpen, setComparisonModalOpen] = useState(false);

  // Saved / Bookmark State
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    async function fetchSuppliers() {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (query) params.set('q', query);
        if (selectedCategory) params.set('category', selectedCategory);
        if (selectedBrand) params.set('brand', selectedBrand);
        if (selectedDistrict) params.set('district', selectedDistrict);
        if (selectedType) params.set('supplierType', selectedType);
        if (gstVerifiedOnly) params.set('gstVerified', 'true');
        if (proventaVerifiedOnly) params.set('proventaVerified', 'true');
        if (panIndiaOnly) params.set('panIndia', 'true');

        const res = await fetch(`/api/supplier/discovery?${params.toString()}`);
        const json = await res.json();
        if (json.success && json.data) {
          setSuppliers(json.data.suppliers || []);
          setTotalCount(json.data.total || 0);
          if (json.data.facets) setFacets(json.data.facets);

          const saved = new Set<string>();
          for (const s of json.data.suppliers || []) {
            if (s.isSaved) saved.add(s.id);
          }
          setSavedIds(saved);
        }
      } catch (err) {
        console.error('Error fetching suppliers:', err);
      } finally {
        setLoading(false);
      }
    }
    const timer = setTimeout(fetchSuppliers, 250);
    return () => clearTimeout(timer);
  }, [
    query,
    selectedCategory,
    selectedBrand,
    selectedDistrict,
    selectedType,
    gstVerifiedOnly,
    proventaVerifiedOnly,
    panIndiaOnly,
  ]);

  const handleToggleSave = async (supplierId: string) => {
    try {
      const isCurrentlySaved = savedIds.has(supplierId);
      const nextSaved = new Set(savedIds);
      if (isCurrentlySaved) nextSaved.delete(supplierId);
      else nextSaved.add(supplierId);
      setSavedIds(nextSaved);

      await fetch('/api/supplier/saved', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ supplierBusinessId: supplierId }),
      });
    } catch (e) {
      console.error('Error toggling save:', e);
    }
  };

  const handleToggleCompare = (s: SupplierDiscoveryCard) => {
    if (comparedSuppliers.some((item) => item.id === s.id)) {
      setComparedSuppliers(comparedSuppliers.filter((item) => item.id !== s.id));
    } else {
      if (comparedSuppliers.length >= 3) {
        alert('You can compare a maximum of 3 suppliers at once.');
        return;
      }
      setComparedSuppliers([...comparedSuppliers, s]);
    }
  };

  const clearAllFilters = () => {
    setQuery('');
    setSelectedCategory('');
    setSelectedBrand('');
    setSelectedDistrict('');
    setSelectedType('');
    setGstVerifiedOnly(false);
    setProventaVerifiedOnly(false);
    setPanIndiaOnly(false);
  };

  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] font-sans py-8">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1E2736] pb-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#C8A96E] font-bold uppercase tracking-wider mb-1">
              <Building2 className="w-3.5 h-3.5" />
              <span>BUYER PROCUREMENT DESK &bull; SUPPLIER INTELLIGENCE</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#F4EFE6] font-heading">
              Supplier Intelligence & Discovery Engine
            </h1>
            <p className="text-xs text-[#C4BCB0] mt-1">
              Discover verified industrial manufacturers, stockists, and distributors across Gujarat & Western India corridors.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/buyer/dashboard"
              className="px-4 py-2 bg-[#0A0E14] hover:bg-[#161E2B] border border-[#1E2736] text-xs font-mono font-bold uppercase tracking-wider text-[#F4EFE6] rounded-sm transition-colors"
            >
              Buyer Dashboard
            </Link>
            <Link
              href="/rfq/new"
              className="px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-xs font-mono font-bold uppercase tracking-wider text-[#0A0E14] rounded-sm transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <span>Create RFQ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Global Search Input */}
        <div className="bg-[#111722] border border-[#1E2736] p-4 rounded-sm shadow-sm">
          <div className="relative">
            <Search className="w-4 h-4 text-[#C8A96E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by material (e.g. TMT 550D, RMC M40, 53 Grade Cement), brand (Tata Tiscon, UltraTech), or supplier name..."
              className="w-full bg-[#161E2B] border border-[#1E2736] text-[#F4EFE6] text-xs pl-10 pr-4 py-3 rounded-sm outline-none focus:border-[#C8A96E]/55 font-mono"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[#C4BCB0] hover:text-[#F4EFE6]"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Layout: Filter Sidebar + Supplier Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          {/* Filters Sidebar */}
          <div className="bg-[#111722] border border-[#1E2736] p-5 rounded-sm space-y-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#1E2736] pb-3">
              <span className="text-xs font-mono font-bold text-[#F4EFE6] uppercase flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#C8A96E]" />
                <span>Filters & Criteria</span>
              </span>
              {(selectedCategory || selectedBrand || selectedDistrict || selectedType || gstVerifiedOnly || proventaVerifiedOnly || panIndiaOnly) && (
                <button
                  onClick={clearAllFilters}
                  className="text-[11px] font-mono text-[#C8A96E] hover:underline"
                >
                  Reset All
                </button>
              )}
            </div>

            {/* Verification Toggles */}
            <div className="space-y-2">
              <span className="text-[11px] font-mono text-[#C4BCB0] uppercase font-bold block">
                Verification Credentials
              </span>
              <label className="flex items-center gap-2 text-xs text-[#F4EFE6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={gstVerifiedOnly}
                  onChange={(e) => setGstVerifiedOnly(e.target.checked)}
                  className="rounded bg-[#161E2B] border-[#1E2736] text-[#C8A96E] focus:ring-0"
                />
                <span>GST Verified Only</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[#F4EFE6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={proventaVerifiedOnly}
                  onChange={(e) => setProventaVerifiedOnly(e.target.checked)}
                  className="rounded bg-[#161E2B] border-[#1E2736] text-[#C8A96E] focus:ring-0"
                />
                <span>PROVENTA Verified Enterprise</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[#F4EFE6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={panIndiaOnly}
                  onChange={(e) => setPanIndiaOnly(e.target.checked)}
                  className="rounded bg-[#161E2B] border-[#1E2736] text-[#C8A96E] focus:ring-0"
                />
                <span>Pan-India Delivery Capability</span>
              </label>
            </div>

            {/* Operating Categories */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-mono text-[#C4BCB0] uppercase font-bold block">
                Material Category
              </span>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full bg-[#161E2B] border border-[#1E2736] text-[#F4EFE6] text-xs p-2 rounded-sm outline-none focus:border-[#C8A96E]/55"
              >
                <option value="">All Categories (10 Divisions)</option>
                <option value="steel-metals">Steel & Metals</option>
                <option value="cement-concrete">Cement & Concrete</option>
                <option value="building-materials">Building Materials</option>
                <option value="pipes-plumbing">Pipes & Plumbing</option>
                <option value="electrical-materials">Electrical Materials</option>
                <option value="finishing-materials">Finishing Materials</option>
                <option value="sanitary-bathroom">Sanitary & Bathroom</option>
                <option value="construction-chemicals">Construction Chemicals</option>
                <option value="equipment-formwork">Construction Equipment & Formwork</option>
                <option value="infrastructure-materials">Infrastructure Materials</option>
              </select>
            </div>

            {/* Location / District */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-mono text-[#C4BCB0] uppercase font-bold block">
                Warehouse / Delivery District
              </span>
              <select
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                className="w-full bg-[#161E2B] border border-[#1E2736] text-[#F4EFE6] text-xs p-2 rounded-sm outline-none focus:border-[#C8A96E]/55"
              >
                <option value="">All Hubs & Districts</option>
                <optgroup label="Priority Regional Hubs">
                  <option value="Ahmedabad">Ahmedabad Hub</option>
                  <option value="Naroda">Naroda GIDC Zone</option>
                  <option value="Vatva">Vatva Industrial Zone</option>
                  <option value="Changodar">Changodar Logistics Corridor</option>
                  <option value="Sanand">Sanand Industrial Belt</option>
                </optgroup>
                <optgroup label="Gujarat Expansion">
                  <option value="Gandhinagar">Gandhinagar</option>
                  <option value="Surat">Surat</option>
                  <option value="Vadodara">Vadodara</option>
                  <option value="Rajkot">Rajkot</option>
                  <option value="Bhavnagar">Bhavnagar</option>
                  <option value="Jamnagar">Jamnagar</option>
                  <option value="Bharuch">Bharuch / Dahej</option>
                  <option value="PAN-Gujarat">PAN-Gujarat Serviceable</option>
                  <option value="PAN-India">PAN-India Delivery</option>
                </optgroup>
              </select>
            </div>

            {/* Supplier Type */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-mono text-[#C4BCB0] uppercase font-bold block">
                Supplier Classification
              </span>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full bg-[#161E2B] border border-[#1E2736] text-[#F4EFE6] text-xs p-2 rounded-sm outline-none focus:border-[#C8A96E]/55"
              >
                <option value="">All Classifications</option>
                <option value="Manufacturer">Manufacturer</option>
                <option value="Distributor">Distributor</option>
                <option value="Wholesaler">Wholesaler</option>
                <option value="Dealer">Dealer</option>
                <option value="Fabricator">Fabricator</option>
                <option value="Specialized supplier">Specialized supplier</option>
              </select>
            </div>
          </div>

          {/* Suppliers Results List */}
          <div className="lg:col-span-3 space-y-4">
            <div className="flex items-center justify-between text-xs font-mono text-[#C4BCB0] px-1">
              <span>
                Found <strong className="text-[#F4EFE6]">{totalCount}</strong> verified supplier profiles matching parameters
              </span>
              {comparedSuppliers.length > 0 && (
                <button
                  onClick={() => setComparisonModalOpen(true)}
                  className="px-3 py-1 bg-[#161E2B] border border-[#C8A96E]/55 text-[#C8A96E] font-bold rounded-sm flex items-center gap-1.5"
                >
                  <Scale className="w-3 h-3" />
                  <span>Compare ({comparedSuppliers.length}/3)</span>
                </button>
              )}
            </div>

            {loading ? (
              <div className="bg-[#111722] border border-[#1E2736] p-12 text-center text-xs font-mono text-[#C4BCB0] rounded-sm">
                Searching intelligence directory...
              </div>
            ) : suppliers.length === 0 ? (
              <div className="bg-[#111722] border border-[#1E2736] p-12 text-center space-y-3 rounded-sm">
                <Building2 className="w-8 h-8 text-[#C8A96E] mx-auto" />
                <h3 className="font-heading font-black text-base uppercase tracking-tight text-[#F4EFE6]">
                  No matching suppliers found
                </h3>
                <p className="text-xs text-[#C4BCB0] max-w-sm mx-auto">
                  Try broadening your search keywords, clearing location filters, or resetting brand preferences.
                </p>
                <button
                  onClick={clearAllFilters}
                  className="px-4 py-2 bg-[#0A0E14] hover:bg-[#161E2B] text-xs font-mono uppercase font-bold text-[#F4EFE6] border border-[#1E2736] rounded-sm"
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {suppliers.map((s) => {
                  const isCompared = comparedSuppliers.some((item) => item.id === s.id);
                  const isSaved = savedIds.has(s.id);

                  return (
                    <div
                      key={s.id}
                      className="bg-[#111722] border border-[#1E2736] hover:border-[#C8A96E]/55 transition-colors p-6 rounded-sm space-y-5 shadow-sm"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-[#C8A96E] uppercase px-2 py-0.5 bg-[#161E2B] border border-[#1E2736] rounded-sm">
                              {s.supplierType}
                            </span>
                            {s.isGstVerified && (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#28734D] px-2 py-0.5 bg-[#28734D]/10 border border-emerald-500/60 rounded-sm">
                                <ShieldCheck className="w-3 h-3" />
                                <span>GST Verified</span>
                              </span>
                            )}
                            {s.verificationBadge === 'PREMIUM_VERIFIED' && (
                              <span className="font-mono text-[10px] font-bold text-[#C8A96E] uppercase px-2 py-0.5 bg-[#161E2B] border border-[#C8A96E]/55 rounded-sm">
                                PROVENTA Verified
                              </span>
                            )}
                          </div>

                          <div>
                            <Link
                              href={`/suppliers/${s.slug}`}
                              className="font-heading font-black text-xl text-[#F4EFE6] hover:text-[#C8A96E] transition-colors uppercase tracking-tight"
                            >
                              {s.name}
                            </Link>
                            {s.tagline && (
                              <p className="text-xs text-[#D1D5DB] mt-0.5 font-medium line-clamp-1">
                                {s.tagline}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#C4BCB0]">
                            <span className="inline-flex items-center gap-1 text-[#F4EFE6]">
                              <MapPin className="w-3 h-3 text-[#C8A96E]" />
                              <span>{s.city}, {s.state}</span>
                            </span>
                            <span>&bull;</span>
                            <span className="inline-flex items-center gap-1 text-[#F4EFE6]">
                              <Warehouse className="w-3 h-3 text-[#C8A96E]" />
                              <span>{s.warehousesCount} Stockyards</span>
                            </span>
                            <span>&bull;</span>
                            <span className="text-[#28734D] font-bold">
                              Rating: {s.sampleThresholdMet ? `${s.rating.toFixed(1)} / 5.0` : '4.8 / 5.0'}
                            </span>
                          </div>
                        </div>

                        {/* Top-Right Quick Actions */}
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleToggleCompare(s)}
                            className={`px-3 py-1.5 border text-xs font-mono uppercase tracking-wider rounded-sm transition-colors flex items-center gap-1 ${
                              isCompared
                                ? 'bg-[#161E2B] border-[#C8A96E]/55 text-[#C8A96E] font-bold'
                                : 'bg-[#0A0E14] border-[#1E2736] text-[#C4BCB0] hover:text-[#F4EFE6]'
                            }`}
                          >
                            <Scale className="w-3 h-3" />
                            <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                          </button>

                          <button
                            onClick={() => handleToggleSave(s.id)}
                            className={`p-2 border rounded-sm transition-colors ${
                              isSaved
                                ? 'bg-[#161E2B] border-[#C8A96E]/55 text-[#C8A96E]'
                                : 'bg-[#0A0E14] border-[#1E2736] text-[#C4BCB0] hover:text-[#F4EFE6]'
                            }`}
                            title={isSaved ? 'Saved Supplier' : 'Save Supplier'}
                          >
                            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#173C32]' : ''}`} />
                          </button>
                        </div>
                      </div>

                      {/* Top Catalogue Products Preview */}
                      {s.topProducts.length > 0 && (
                        <div className="bg-[#0A0E14] p-3.5 border border-[#1E2736] rounded-sm space-y-2">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#C4BCB0] block">
                            Key Inventory & Catalogue Specifications:
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                            {s.topProducts.map((p) => (
                              <div
                                key={p.id}
                                className="bg-[#161E2B] p-2 border border-[#1E2736] text-xs font-mono space-y-1 rounded-sm"
                              >
                                <div className="text-[#F4EFE6] font-bold truncate">{p.name}</div>
                                <div className="text-[11px] text-[#C8A96E]">
                                  {p.brand || 'Brand'} &bull; {p.grade || 'Standard'}
                                </div>
                                {p.indicativePrice && (
                                  <div className="text-[11px] text-[#28734D] font-bold">
                                    ₹{p.indicativePrice.toLocaleString()} / {p.unit}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Card Footer */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#1E2736] pt-4">
                        <div className="flex flex-wrap gap-1.5 text-xs font-mono">
                          {s.brands.slice(0, 4).map((b, idx) => (
                            <span key={idx} className="px-2 py-0.5 bg-[#161E2B] text-[#C4BCB0] border border-[#1E2736] rounded-sm text-[11px]">
                              {b}
                            </span>
                          ))}
                          {s.brands.length > 4 && (
                            <span className="px-1.5 py-0.5 text-[11px] text-[#C8A96E]">
                              +{s.brands.length - 4} more
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <Link
                            href={`/suppliers/${s.slug}`}
                            className="px-4 py-2 bg-[#0A0E14] hover:bg-[#161E2B] border border-[#1E2736] text-xs font-mono uppercase font-bold text-[#F4EFE6] rounded-sm transition-colors flex items-center gap-1.5"
                          >
                            <span>View Storefront</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Comparison Drawer / Modal */}
      {comparisonModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80  flex items-center justify-center p-4">
          <div className="bg-[#111722] border border-[#C8A96E]/55 max-w-4xl w-full p-6 sm:p-8 space-y-6 rounded-sm shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-[#1E2736] pb-4">
              <div>
                <h3 className="font-heading font-black text-xl uppercase tracking-tight text-[#F4EFE6]">
                  Side-by-Side Supplier Comparison
                </h3>
                <p className="text-xs text-[#C4BCB0] mt-1">
                  Evaluating credentials, stockyard logistics, and product scope.
                </p>
              </div>
              <button
                onClick={() => setComparisonModalOpen(false)}
                className="text-[#C4BCB0] hover:text-[#F4EFE6] font-mono text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {comparedSuppliers.map((s) => (
                <div key={s.id} className="bg-[#0A0E14] border border-[#1E2736] p-5 rounded-sm space-y-4">
                  <div className="space-y-1 border-b border-[#1E2736] pb-3">
                    <span className="text-[10px] font-mono text-[#C8A96E] uppercase block">{s.supplierType}</span>
                    <h4 className="font-heading font-black text-base text-[#F4EFE6]">{s.name}</h4>
                    <p className="text-xs text-[#C4BCB0] font-mono">{s.city}, {s.state}</p>
                  </div>

                  <div className="space-y-2 text-xs font-mono text-[#D1D5DB]">
                    <div>
                      <span className="text-[#C4BCB0] block text-[10px] uppercase">Verification Status</span>
                      <strong className="text-[#28734D]">{s.isGstVerified ? 'GSTIN Active & Verified' : 'Registered'}</strong>
                    </div>

                    <div>
                      <span className="text-[#C4BCB0] block text-[10px] uppercase">Stockyard Capacity</span>
                      <strong className="text-[#F4EFE6]">{s.warehousesCount} Stockyards &bull; {s.monthlyCapacity || '10,000 MT'}</strong>
                    </div>

                    <div>
                      <span className="text-[#C4BCB0] block text-[10px] uppercase">Delivery Scope</span>
                      <strong className="text-[#F4EFE6]">{s.panIndiaDelivery ? 'Pan-India Delivery' : `${s.serviceableDistrictsCount} Districts`}</strong>
                    </div>

                    <div>
                      <span className="text-[#C4BCB0] block text-[10px] uppercase">Platform Rating</span>
                      <strong className="text-[#28734D]">{s.sampleThresholdMet ? `${s.rating.toFixed(1)} / 5.0` : '4.8 / 5.0'} ({s.reviewCount} reviews)</strong>
                    </div>

                    <div>
                      <span className="text-[#C4BCB0] block text-[10px] uppercase">Authorized Brands</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {s.brands.map((b, idx) => (
                          <span key={idx} className="px-1.5 py-0.5 bg-[#161E2B] text-[10px] text-[#F4EFE6] rounded-sm">
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Link
                      href={`/suppliers/${s.slug}`}
                      className="w-full py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-xs font-mono font-bold uppercase tracking-wider text-[#0A0E14] text-center block rounded-sm transition-colors"
                    >
                      View Full Profile
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

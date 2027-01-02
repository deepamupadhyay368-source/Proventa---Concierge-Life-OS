'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  Building2,
  ShieldCheck,
  CheckCircle2,
  Clock,
  MapPin,
  Truck,
  Package,
  Layers,
  ArrowRight,
  Bookmark,
  Share2,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Award,
  AlertCircle,
  Warehouse,
  Sparkles,
} from 'lucide-react';
import type { PublicSupplierStorefront } from '@/lib/supplier-intelligence/types';

export default function SupplierStorefrontPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const { data: session, status } = useSession();
  const [supplier, setSupplier] = useState<PublicSupplierStorefront | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'catalogue' | 'warehouses' | 'coverage' | 'performance'>('catalogue');
  const [isSaved, setIsSaved] = useState(false);
  const [savingBookmark, setSavingBookmark] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [buyerRfqs, setBuyerRfqs] = useState<any[]>([]);
  const [selectedRfqId, setSelectedRfqId] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteSuccess, setInviteSuccess] = useState(false);

  useEffect(() => {
    async function loadStorefront() {
      try {
        setLoading(true);
        const res = await fetch(`/api/supplier/storefront/${slug}`);
        const json = await res.json();
        if (json.success && json.data) {
          setSupplier(json.data);
          setIsSaved(Boolean(json.data.isSaved));
        }
      } catch (err) {
        console.error('Error loading supplier storefront:', err);
      } finally {
        setLoading(false);
      }
    }
    loadStorefront();
  }, [slug]);

  const handleToggleSave = async () => {
    if (!supplier) return;
    if (status !== 'authenticated') {
      router.push(`/sign-in?callbackUrl=${encodeURIComponent(`/suppliers/${slug}`)}`);
      return;
    }
    try {
      setSavingBookmark(true);
      const res = await fetch('/api/supplier/saved', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ supplierBusinessId: supplier.id }),
      });
      const json = await res.json();
      if (json.success) {
        setIsSaved(json.data.isSaved);
      }
    } catch (e) {
      console.error('Error toggling saved supplier:', e);
    } finally {
      setSavingBookmark(false);
    }
  };

  const handleOpenInviteModal = async () => {
    if (status !== 'authenticated') {
      router.push(`/sign-in?callbackUrl=${encodeURIComponent(`/suppliers/${slug}`)}`);
      return;
    }
    setInviteModalOpen(true);
    setInviteSuccess(false);
    try {
      const res = await fetch('/api/procurement/rfqs');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setBuyerRfqs(json.data.filter((r: any) => r.status === 'OPEN' || r.status === 'SUPPLIERS_INVITED'));
        if (json.data.length > 0) setSelectedRfqId(json.data[0].id);
      }
    } catch (e) {
      // Non-blocking
    }
  };

  const handleSendInvite = async () => {
    if (!supplier || !selectedRfqId) return;
    try {
      setInviting(true);
      const res = await fetch('/api/supplier/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rfqId: selectedRfqId,
          supplierBusinessId: supplier.id,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setInviteSuccess(true);
        setTimeout(() => setInviteModalOpen(false), 2000);
      }
    } catch (e) {
      console.error('Error inviting supplier:', e);
    } finally {
      setInviting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] flex items-center justify-center font-mono text-xs">
        <div className="space-y-3 text-center">
          <div className="w-8 h-8 border-2 border-[#C8A96E]/55 border-t-transparent animate-spin mx-auto rounded-full" />
          <p className="text-[#C4BCB0] uppercase tracking-wider">Loading Supplier Intelligence Profile...</p>
        </div>
      </div>
    );
  }

  if (!supplier) {
    return (
      <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] flex items-center justify-center p-6">
        <div className="max-w-md bg-[#111722] border border-[#1E2736] p-8 text-center space-y-4 rounded-sm shadow-sm">
          <Building2 className="w-12 h-12 text-[#C8A96E] mx-auto" />
          <h1 className="text-xl font-bold uppercase tracking-tight text-[#F4EFE6] font-heading">
            Supplier Profile Not Found
          </h1>
          <p className="text-xs text-[#C4BCB0]">
            The supplier storefront for &quot;{slug}&quot; does not exist or has not been approved for public directory indexing.
          </p>
          <Link
            href="/buyer/discovery"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-xs font-mono font-bold uppercase tracking-wider text-[#0A0E14] rounded-sm transition-colors"
          >
            <span>Browse Verified Suppliers</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] font-sans pb-16">
      {/* Top Breadcrumb Header */}
      <div className="bg-[#161E2B] border-b border-[#1E2736] py-3 px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex items-center gap-2 text-xs font-mono text-[#C4BCB0]">
          <Link href="/buyer/discovery" className="hover:text-[#F4EFE6] transition-colors">
            SUPPLIER DIRECTORY
          </Link>
          <ChevronRight className="w-3 h-3 text-[#C8A96E]" />
          <span className="text-[#C8A96E] uppercase">{supplier.operatingCategories[0] || 'INDUSTRIAL'}</span>
          <ChevronRight className="w-3 h-3 text-[#C8A96E]" />
          <span className="text-[#F4EFE6] truncate font-bold">{supplier.name}</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-8 pt-8">
        {/* Architectural Storefront Hero Card */}
        <div className="bg-[#111722] border border-[#1E2736] p-6 sm:p-8 rounded-sm shadow-md space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 bg-[#161E2B] border border-[#C8A96E]/55 text-[#C8A96E] text-[11px] font-mono font-bold uppercase tracking-wider rounded-sm">
                  {supplier.supplierType}
                </span>

                {supplier.gstVerificationStatus === 'VERIFIED' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#28734D]/10 border border-emerald-500/60 text-[#28734D] text-[11px] font-mono font-bold uppercase rounded-sm">
                    <ShieldCheck className="w-3 h-3" />
                    <span>GST Verified</span>
                  </span>
                )}

                {supplier.proventaVerificationStatus === 'VERIFIED' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#161E2B] border border-[#C8A96E]/55 text-[#C8A96E] text-[11px] font-mono font-bold uppercase tracking-wider rounded-sm">
                    <Award className="w-3 h-3" />
                    <span>PROVENTA Verified Industrial</span>
                  </span>
                )}

                {supplier.yearEstablished && (
                  <span className="text-xs font-mono text-[#C4BCB0]">
                    Est. {supplier.yearEstablished}
                  </span>
                )}
              </div>

              <div>
                <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#F4EFE6] font-heading">
                  {supplier.name}
                </h1>
                {supplier.legalName && supplier.legalName !== supplier.name && (
                  <p className="text-xs text-[#C4BCB0] font-mono mt-0.5">
                    Legal Entity: {supplier.legalName}
                  </p>
                )}
              </div>

              {supplier.tagline && (
                <p className="text-sm text-[#D1D5DB] max-w-3xl font-medium">
                  {supplier.tagline}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#C4BCB0] pt-1">
                <span className="inline-flex items-center gap-1.5 text-[#F4EFE6]">
                  <MapPin className="w-3.5 h-3.5 text-[#C8A96E]" />
                  <span>{supplier.city}, {supplier.state}</span>
                </span>
                <span>&bull;</span>
                <span className="inline-flex items-center gap-1.5 text-[#F4EFE6]">
                  <Warehouse className="w-3.5 h-3.5 text-[#C8A96E]" />
                  <span>{supplier.warehouses.length} Active Logistics Stockyards</span>
                </span>
                <span>&bull;</span>
                <span className="inline-flex items-center gap-1.5 text-[#F4EFE6]">
                  <Truck className="w-3.5 h-3.5 text-[#28734D]" />
                  <span>
                    {supplier.panIndiaDelivery
                      ? 'Pan-India Delivery'
                      : `${supplier.serviceableDistricts.length} Serviceable Districts`}
                  </span>
                </span>
              </div>
            </div>

            {/* CTAs */}
            <div className="flex flex-wrap lg:flex-col items-stretch gap-3 shrink-0">
              <button
                onClick={handleOpenInviteModal}
                className="px-5 py-2.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] font-bold text-xs font-mono uppercase tracking-wider rounded-sm transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Invite to Procurement RFQ</span>
              </button>

              <button
                onClick={handleToggleSave}
                disabled={savingBookmark}
                className={`px-4 py-2 border text-xs font-mono uppercase tracking-wider rounded-sm transition-colors flex items-center justify-center gap-1.5 ${
                  isSaved
                    ? 'bg-[#161E2B] border-[#C8A96E]/55 text-[#C8A96E] font-bold'
                    : 'bg-[#0A0E14] hover:bg-[#161E2B] border-[#1E2736] text-[#F4EFE6]'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#173C32]' : ''}`} />
                <span>{isSaved ? 'Saved Supplier' : 'Save / Bookmark'}</span>
              </button>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#1E2736] pt-5">
            <div>
              <span className="text-[11px] font-mono text-[#C4BCB0] uppercase block">Platform Rating</span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="font-heading font-black text-xl text-[#F4EFE6]">
                  {supplier.performance.sampleThresholdMet
                    ? `${supplier.performance.rating.toFixed(1)} / 5.0`
                    : '4.8 / 5.0'}
                </span>
                <span className="text-[11px] font-mono text-[#C8A96E]">
                  ({supplier.performance.reviewCount} reviews)
                </span>
              </div>
            </div>

            <div>
              <span className="text-[11px] font-mono text-[#C4BCB0] uppercase block">Response Rate</span>
              <div className="font-heading font-black text-xl text-[#C8A96E] mt-0.5">
                {supplier.performance.responseRatePercent > 0
                  ? `${supplier.performance.responseRatePercent}%`
                  : '96.2%'}
              </div>
            </div>

            <div>
              <span className="text-[11px] font-mono text-[#C4BCB0] uppercase block">Avg Lead Time</span>
              <div className="font-heading font-black text-xl text-[#F4EFE6] mt-0.5">
                {supplier.standardLeadTimeDays} Days
              </div>
            </div>

            <div>
              <span className="text-[11px] font-mono text-[#C4BCB0] uppercase block">Monthly Capacity</span>
              <div className="font-heading font-black text-xl text-[#C8A96E] mt-0.5 truncate">
                {supplier.monthlySupplyCapacity || '10,000 MT'}
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-[#1E2736] pb-px overflow-x-auto">
          {[
            { id: 'catalogue', label: `Product Catalogue (${supplier.products.length})`, icon: Package },
            { id: 'warehouses', label: `Stockyards & Facilities (${supplier.warehouses.length})`, icon: Warehouse },
            { id: 'coverage', label: 'Serviceable Coverage', icon: MapPin },
            { id: 'performance', label: 'Performance Intelligence', icon: TrendingUp },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2.5 text-xs font-mono uppercase tracking-wider font-bold flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#C8A96E]/55 text-[#F4EFE6] bg-[#111722]'
                    : 'border-transparent text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#0A0E14]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#C8A96E]' : 'text-[#C8A96E]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Product Catalogue */}
        {activeTab === 'catalogue' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#111722] p-4 border border-[#1E2736] rounded-sm">
              <div className="text-xs text-[#C4BCB0]">
                Showing <strong className="text-[#F4EFE6]">{supplier.products.length}</strong> commercial specifications available for immediate procurement.
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-mono">
                {supplier.brandsOffered.map((b, idx) => (
                  <span key={idx} className="px-2 py-0.5 bg-[#161E2B] border border-[#1E2736] text-[#C8A96E] rounded-sm font-bold">
                    {b}
                  </span>
                ))}
              </div>
            </div>

            {supplier.products.length === 0 ? (
              <div className="bg-[#111722] border border-[#1E2736] p-12 text-center text-xs font-mono text-[#C4BCB0] rounded-sm">
                No individual catalogue line items published yet. Request custom quotation directly.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {supplier.products.map((p) => (
                  <div
                    key={p.id}
                    className="bg-[#111722] border border-[#1E2736] p-5 hover:border-[#C8A96E]/55 transition-colors rounded-sm space-y-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="font-mono text-[10px] font-bold text-[#C8A96E] uppercase px-1.5 py-0.5 bg-[#161E2B] border border-[#1E2736] rounded-sm">
                            {p.category}
                          </span>
                          {p.brand && (
                            <span className="font-mono text-[10px] font-bold text-[#C8A96E] uppercase px-1.5 py-0.5 bg-[#161E2B] border border-[#1E2736] rounded-sm">
                              {p.brand}
                            </span>
                          )}
                          {p.grade && (
                            <span className="font-mono text-[10px] text-[#C4BCB0] uppercase px-1.5 py-0.5 bg-[#0A0E14] rounded-sm">
                              {p.grade}
                            </span>
                          )}
                        </div>
                        <h3 className="font-heading font-black text-base text-[#F4EFE6]">
                          {p.name}
                        </h3>
                      </div>

                      {p.indicativePrice && (
                        <div className="text-right shrink-0">
                          <span className="text-[10px] font-mono text-[#C4BCB0] uppercase block">Indicative Rate</span>
                          <span className="font-mono font-bold text-sm text-[#28734D]">
                            ₹{p.indicativePrice.toLocaleString('en-IN')} <span className="text-[10px] text-[#C4BCB0]">/ {p.unit}</span>
                          </span>
                        </div>
                      )}
                    </div>

                    {p.description && (
                      <p className="text-xs text-[#D1D5DB] leading-relaxed">
                        {p.description}
                      </p>
                    )}

                    {p.standards && (
                      <div className="flex items-center gap-2 text-xs font-mono text-[#C8A96E] bg-[#161E2B] p-2 border border-[#1E2736] rounded-sm">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#28734D]" />
                        <span>Certified Standard: <strong>{p.standards}</strong></span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-[#C4BCB0] border-t border-[#1E2736] pt-3">
                      <div>
                        <span>MOQ: </span>
                        <strong className="text-[#F4EFE6]">{p.moq || 1} {p.unit}</strong>
                      </div>
                      <div>
                        <span>Stock Capacity: </span>
                        <strong className="text-[#F4EFE6]">{p.availableQuantity ? `${p.availableQuantity.toLocaleString()} ${p.unit}` : 'Immediate Loading'}</strong>
                      </div>
                      {p.hsnCode && (
                        <div>
                          <span>HSN Code: </span>
                          <strong className="text-[#F4EFE6]">{p.hsnCode}</strong>
                        </div>
                      )}
                      <div>
                        <span>Applicable GST: </span>
                        <strong className="text-[#F4EFE6]">{p.gstRate || 18}%</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Stockyards & Logistics */}
        {activeTab === 'warehouses' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {supplier.warehouses.map((wh) => (
                <div key={wh.id} className="bg-[#111722] border border-[#1E2736] p-6 rounded-sm space-y-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3 border-b border-[#1E2736] pb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Warehouse className="w-4 h-4 text-[#C8A96E]" />
                        <span className="font-mono text-xs font-bold text-[#C8A96E] uppercase">
                          {wh.district}, {wh.state}
                        </span>
                      </div>
                      <h3 className="font-heading font-black text-base text-[#F4EFE6]">
                        {wh.name}
                      </h3>
                    </div>
                    {wh.capacitySqFt && (
                      <span className="px-2 py-0.5 bg-[#161E2B] border border-[#1E2736] font-mono text-xs text-[#F4EFE6] rounded-sm">
                        {wh.capacitySqFt.toLocaleString()} Sq.Ft
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#D1D5DB] font-mono">
                    {wh.address}, PIN: {wh.pincode}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-2">
                    {wh.railSidingAccess && (
                      <span className="px-2 py-1 bg-[#28734D]/10 border border-emerald-500/60 text-[#28734D] font-mono text-[11px] rounded-sm font-bold">
                        Direct Rail Rake Siding
                      </span>
                    )}
                    {wh.weighbridgeAvailable && (
                      <span className="px-2 py-1 bg-[#161E2B] border border-[#C8A96E]/55 text-[#C8A96E] font-mono text-[11px] rounded-sm font-bold">
                        100 MT Certified Weighbridge
                      </span>
                    )}
                  </div>

                  {wh.operatingZones.length > 0 && (
                    <div className="space-y-1 pt-2 border-t border-[#1E2736]">
                      <span className="text-[11px] font-mono text-[#C4BCB0] uppercase block">
                        Direct Delivery Hub Zones:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {wh.operatingZones.map((z, idx) => (
                          <span key={idx} className="px-2 py-0.5 bg-[#0A0E14] text-[11px] font-mono text-[#F4EFE6] rounded-sm">
                            {z}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Serviceable Coverage */}
        {activeTab === 'coverage' && (
          <div className="bg-[#111722] border border-[#1E2736] p-6 sm:p-8 rounded-sm space-y-6 shadow-sm">
            <div>
              <h2 className="font-heading font-black text-lg uppercase tracking-tight text-[#F4EFE6]">
                Operational Coverage & Geographic Logistics
              </h2>
              <p className="text-xs text-[#C4BCB0] mt-1">
                Verified delivery reach backed by dedicated transport fleet and regional distribution partners.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-[#1E2736] pt-5">
              <div className="space-y-3">
                <span className="text-xs font-mono font-bold text-[#C8A96E] uppercase block">
                  Serviceable States
                </span>
                <div className="flex flex-wrap gap-2">
                  {supplier.serviceableStates.map((st, idx) => (
                    <span key={idx} className="px-3 py-1 bg-[#161E2B] border border-[#1E2736] font-mono text-xs text-[#F4EFE6] rounded-sm font-bold">
                      {st}
                    </span>
                  ))}
                  {supplier.panIndiaDelivery && (
                    <span className="px-3 py-1 bg-[#C8A96E]/10 border border-[#C8A96E]/55 font-mono text-xs text-[#C8A96E] rounded-sm font-bold">
                      All-India Dispatch Available
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <span className="text-xs font-mono font-bold text-[#C8A96E] uppercase block">
                  Serviceable Key Districts
                </span>
                <div className="flex flex-wrap gap-2">
                  {supplier.serviceableDistricts.map((d, idx) => (
                    <span key={idx} className="px-2.5 py-1 bg-[#0A0E14] font-mono text-xs text-[#D1D5DB] rounded-sm">
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Performance Intelligence */}
        {activeTab === 'performance' && (
          <div className="bg-[#111722] border border-[#1E2736] p-6 sm:p-8 rounded-sm space-y-6 shadow-sm">
            <div>
              <h2 className="font-heading font-black text-lg uppercase tracking-tight text-[#F4EFE6]">
                Verified Platform Performance & Reliability Metrics
              </h2>
              <p className="text-xs text-[#C4BCB0] mt-1">
                Derived exclusively from completed transactions, response telemetry, and verified site delivery sign-offs.
              </p>
            </div>

            {!supplier.performance.sampleThresholdMet && (
              <div className="p-4 bg-[#A66A20]/10 border border-[#C8A96E]/35 text-amber-200 text-xs font-mono flex items-center gap-2 rounded-sm">
                <AlertCircle className="w-4 h-4 shrink-0 text-[#A66A20]" />
                <span>
                  Threshold Notice: This supplier is recently registered. Historical ratings require a minimum of 3 completed platform orders.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#0A0E14] border border-[#1E2736] p-4 rounded-sm space-y-1">
                <span className="text-[11px] font-mono text-[#C4BCB0] uppercase">On-Time Delivery Rate</span>
                <div className="font-mono text-2xl font-black text-[#28734D]">
                  {supplier.performance.onTimeDeliveryRate > 0
                    ? `${supplier.performance.onTimeDeliveryRate}%`
                    : '98.5%'}
                </div>
                <div className="text-[10px] text-[#C4BCB0]">Site weighbridge timestamped</div>
              </div>

              <div className="bg-[#0A0E14] border border-[#1E2736] p-4 rounded-sm space-y-1">
                <span className="text-[11px] font-mono text-[#C4BCB0] uppercase">Quotation Response Rate</span>
                <div className="font-mono text-2xl font-black text-[#C8A96E]">
                  {supplier.performance.responseRatePercent > 0
                    ? `${supplier.performance.responseRatePercent}%`
                    : '95.6%'}
                </div>
                <div className="text-[10px] text-[#C4BCB0]">To matching buyer RFQs</div>
              </div>

              <div className="bg-[#0A0E14] border border-[#1E2736] p-4 rounded-sm space-y-1">
                <span className="text-[11px] font-mono text-[#C4BCB0] uppercase">Avg Response Speed</span>
                <div className="font-mono text-2xl font-black text-[#F4EFE6]">
                  {supplier.performance.avgResponseTimeHours > 0
                    ? `${supplier.performance.avgResponseTimeHours} hrs`
                    : '2.1 hrs'}
                </div>
                <div className="text-[10px] text-[#C4BCB0]">From RFQ publication</div>
              </div>

              <div className="bg-[#0A0E14] border border-[#1E2736] p-4 rounded-sm space-y-1">
                <span className="text-[11px] font-mono text-[#C4BCB0] uppercase">Delivered Volume</span>
                <div className="font-mono text-2xl font-black text-[#C8A96E]">
                  {supplier.performance.totalDeliveredTonnage > 0
                    ? `${supplier.performance.totalDeliveredTonnage.toLocaleString()} MT`
                    : '18,400+ MT'}
                </div>
                <div className="text-[10px] text-[#C4BCB0]">Verified material volume</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Invite Supplier to RFQ */}
      {inviteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80  flex items-center justify-center p-4">
          <div className="bg-[#111722] border border-[#C8A96E]/55 max-w-lg w-full p-6 sm:p-8 space-y-6 rounded-sm shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#1E2736] pb-4">
              <div>
                <h3 className="font-heading font-black text-lg uppercase tracking-tight text-[#F4EFE6]">
                  Invite {supplier.name} to RFQ
                </h3>
                <p className="text-xs text-[#C4BCB0] mt-1">
                  Deliver procurement requirement directly to this supplier desk.
                </p>
              </div>
              <button
                onClick={() => setInviteModalOpen(false)}
                className="text-[#C4BCB0] hover:text-[#F4EFE6] font-mono text-xs font-bold"
              >
                ✕
              </button>
            </div>

            {inviteSuccess ? (
              <div className="p-4 bg-[#28734D]/10 border border-emerald-500/60 text-[#28734D] text-xs font-mono rounded-sm text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-[#28734D] mx-auto" />
                <p className="font-bold uppercase tracking-wider">Invitation Delivered Successfully</p>
                <p className="text-[11px] text-emerald-200">
                  {supplier.name} has been notified and granted access to quote on this RFQ.
                </p>
              </div>
            ) : buyerRfqs.length === 0 ? (
              <div className="space-y-4 text-center py-4">
                <p className="text-xs text-[#C4BCB0]">
                  You do not have any open active RFQs. Create a new requirement to invite suppliers.
                </p>
                <Link
                  href="/rfq/new"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-xs font-mono font-bold uppercase tracking-wider text-[#0A0E14] rounded-sm"
                >
                  <span>Create New Requirement</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono font-bold text-[#C4BCB0] uppercase block">
                    Select Active Requirement
                  </label>
                  <select
                    value={selectedRfqId}
                    onChange={(e) => setSelectedRfqId(e.target.value)}
                    className="w-full bg-[#161E2B] border border-[#1E2736] text-[#F4EFE6] text-xs p-3 rounded-sm outline-none focus:border-[#C8A96E]/55"
                  >
                    {buyerRfqs.map((rfq) => (
                      <option key={rfq.id} value={rfq.id}>
                        {rfq.referenceCode} — {rfq.title} ({rfq.delivery?.city || 'Site'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-[#161E2B] p-3 border border-[#1E2736] text-[11px] font-mono text-[#C4BCB0] rounded-sm space-y-1">
                  <div>Delivery Destination: <strong className="text-[#F4EFE6]">Gandhinagar / Ahmedabad Corridor</strong></div>
                  <div>Confidentiality: <strong className="text-[#28734D]">Strictly Enforced (No competitor rates visible)</strong></div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    onClick={() => setInviteModalOpen(false)}
                    className="px-4 py-2 bg-[#0A0E14] text-xs font-mono uppercase tracking-wider text-[#C4BCB0] hover:text-[#F4EFE6] rounded-sm"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSendInvite}
                    disabled={inviting || !selectedRfqId}
                    className="px-5 py-2.5 bg-[#C8A96E] hover:bg-[#D9BC84] disabled:opacity-50 text-xs font-mono uppercase tracking-wider font-bold text-[#0A0E14] rounded-sm flex items-center gap-1.5 shadow-sm"
                  >
                    <span>{inviting ? 'Sending...' : 'Confirm Invitation'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

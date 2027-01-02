'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Scale,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowRight,
  AlertTriangle,
  Building2,
  Star,
  ChevronLeft,
  MapPin,
  Sparkles,
  Package,
  ExternalLink,
  Send,
  Ban,
} from 'lucide-react';
import type { ConstructionRfq, ConstructionQuotation, QuotationComparisonMatrix, ItemizedQuotationBreakdown } from '@/lib/procurement/types';

export default function QuotationComparisonPage() {
  const params = useParams();
  const router = useRouter();
  const rfqId = params.id as string;

  const [rfq, setRfq] = useState<ConstructionRfq | null>(null);
  const [comparison, setComparison] = useState<QuotationComparisonMatrix | null>(null);
  const [matchedSuppliers, setMatchedSuppliers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invitingSupplierId, setInvitingSupplierId] = useState<string | null>(null);
  const [invitedSuccess, setInvitedSuccess] = useState<string | null>(null);

  // Selection Modal State
  const [selectedQuote, setSelectedQuote] = useState<ConstructionQuotation | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [awarding, setAwarding] = useState(false);

  // Cancellation State
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('Project specifications revised');
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    async function fetchRfqDetails() {
      try {
        const [resRfq, resMatches] = await Promise.all([
          fetch(`/api/procurement/rfqs/${rfqId}`),
          fetch(`/api/supplier/matching?rfqId=${rfqId}`),
        ]);

        const json = await resRfq.json();
        if (json.success && json.data) {
          setRfq(json.data.rfq);
          setComparison(json.data.comparison);
        } else {
          setError(json.error || 'Failed to load requirement details');
        }

        const jsonMatches = await resMatches.json();
        if (jsonMatches.success && jsonMatches.data?.matches) {
          setMatchedSuppliers(jsonMatches.data.matches);
        }
      } catch (err: any) {
        setError(err.message || 'Error loading comparison matrix');
      } finally {
        setLoading(false);
      }
    }
    if (rfqId) fetchRfqDetails();
  }, [rfqId]);

  const handleInviteSupplier = async (supplierId: string) => {
    if (!rfq) return;
    setInvitingSupplierId(supplierId);
    try {
      const res = await fetch('/api/supplier/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rfqId: rfq.id, supplierId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to send invitation');
      }
      setInvitedSuccess(supplierId);
    } catch (e: any) {
      alert(e.message || 'Failed to invite supplier');
    } finally {
      setInvitingSupplierId(null);
    }
  };

  const handleOpenSelectModal = (quote: ConstructionQuotation) => {
    setSelectedQuote(quote);
    setModalOpen(true);
  };

  const handleCancelRfq = async () => {
    if (!rfq) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/procurement/rfqs/${rfq.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel', reason: cancelReason }),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to cancel RFQ');
      }
      setRfq(json.data);
      setCancelModalOpen(false);
    } catch (err: any) {
      alert(err.message || 'Error cancelling requirement');
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmAward = async () => {
    if (!selectedQuote || !rfq) return;
    setAwarding(true);
    try {
      const res = await fetch(`/api/procurement/quotations/${selectedQuote.id}/select`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rfqId: rfq.id,
          buyerConfirmed: true,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to award quotation');
      }

      const po = json.data;
      router.push(`/buyer/orders/${po.id}`);
    } catch (err: any) {
      alert(err.message || 'Error awarding quotation');
      setAwarding(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] font-sans py-20 text-center space-y-3">
        <Scale className="w-8 h-8 text-[#C8A96E] animate-spin mx-auto" />
        <div className="font-mono text-xs text-[#C4BCB0]">Generating Side-by-Side Quotation Comparison Matrix...</div>
      </div>
    );
  }

  if (error || !rfq) {
    return (
      <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] font-sans py-20 text-center space-y-4">
        <AlertTriangle className="w-8 h-8 text-[#B44343] mx-auto" />
        <div className="text-lg font-bold text-[#F4EFE6]">Requirement Not Found</div>
        <p className="text-xs text-[#C4BCB0]">{error || 'Invalid RFQ Reference'}</p>
        <Link href="/buyer/dashboard" className="inline-block px-4 py-2 bg-[#111722] border border-[#1E2736] text-xs font-bold uppercase text-[#F4EFE6] rounded-sm">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const quotes = comparison?.quotations || [];

  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] font-sans py-10">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-8">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-xs font-mono text-[#C4BCB0]">
          <Link href="/buyer/dashboard" className="hover:text-[#F4EFE6] flex items-center gap-1">
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Buyer Dashboard</span>
          </Link>
          <span>/</span>
          <span>RFQs</span>
          <span>/</span>
          <span className="text-[#C8A96E] font-bold">{rfq.referenceCode}</span>
        </div>

        {/* RFQ Header Summary Card */}
        <div className="bg-[#111722] border border-[#1E2736] p-6 lg:p-8 space-y-5 shadow-sm rounded-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E2736] pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-[#F4EFE6] px-2 py-0.5 bg-[#161E2B] border border-[#1E2736] rounded-sm">
                  {rfq.referenceCode}
                </span>
                <span className="font-mono text-[11px] uppercase tracking-wider px-2 py-0.5 bg-[#0A0E14] text-[#F4EFE6] rounded-sm">
                  {rfq.projectType}
                </span>
                <span className="font-mono text-[11px] text-[#C4BCB0]">
                  Urgency: <strong className="text-[#F4EFE6]">{rfq.urgency}</strong>
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#F4EFE6] font-heading">
                {rfq.title}
              </h1>
            </div>

            <div className="text-right space-y-2">
              <div>
                <div className="text-xs font-mono text-[#C4BCB0]">Required Delivery</div>
                <div className="text-sm font-bold text-[#F4EFE6]">{rfq.requiredDeliveryDate}</div>
                <div className="text-xs text-[#C8A96E] font-semibold">{rfq.delivery?.city}, Gujarat</div>
              </div>
              {rfq.status !== 'PO_ISSUED' && rfq.status !== 'FULFILLED' && rfq.status !== 'CANCELLED' && (
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0A0E14] hover:bg-[#B44343]/20 border border-[#B44343]/50 text-[11px] font-mono font-bold text-[#B44343] rounded-sm transition-colors cursor-pointer"
                  title="Withdraw or cancel this RFQ"
                >
                  <Ban className="w-3 h-3" />
                  <span>Withdraw RFQ</span>
                </button>
              )}
            </div>
          </div>

          {/* Requested Items Summary */}
          <div className="space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-[#C4BCB0]">
              Requested Material Items ({rfq.items.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {rfq.items.map((it, idx) => (
                <div key={idx} className="p-3 bg-[#0A0E14] border border-[#1E2736] text-xs space-y-1 rounded-sm">
                  <div className="font-bold text-[#F4EFE6]">{it.materialName}</div>
                  <div className="font-mono text-[#C8A96E]">Quantity: {it.quantity} {it.unit}</div>
                  {it.brandPreference && <div className="text-[#C4BCB0]">Brand: {it.brandPreference}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>

        {rfq.status === 'CANCELLED' && (
          <div className="p-4 bg-[#2D2224] border border-[#B44343] text-[#F4EFE6] text-xs font-mono flex items-center justify-between rounded-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B44343]" />
              <span><strong>REQUIREMENT WITHDRAWN:</strong> This RFQ was cancelled by the buyer and is closed for quotation acceptance.</span>
            </div>
            <span className="font-bold text-[#B44343] uppercase">Status: CANCELLED</span>
          </div>
        )}

        {/* Comparison Matrix */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-mono text-[#C8A96E] font-bold">
                <Scale className="w-3.5 h-3.5" />
                <span>STEP 4 · COMPARE & SELECT</span>
              </div>
              <h2 className="text-2xl font-black uppercase tracking-tight text-[#F4EFE6] font-heading">
                Side-by-Side Quotation Matrix ({quotes.length} Submitted)
              </h2>
            </div>
            <div className="text-xs font-mono text-[#C4BCB0]">
              ✓ No auto-selection • Buyer explicit confirmation required
            </div>
          </div>

          {quotes.length === 0 ? (
            <div className="bg-[#111722] border border-[#1E2736] p-12 text-center space-y-3 shadow-sm rounded-sm">
              <Clock className="w-8 h-8 text-[#C8A96E] mx-auto animate-pulse" />
              <div className="text-sm font-semibold text-[#F4EFE6]">Awaiting Quotations from Matching Suppliers</div>
              <p className="text-xs text-[#C4BCB0] max-w-md mx-auto">
                Verified suppliers have been notified. Most stockists submit formal itemized proposals within 2-4 hours.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {quotes.map((quote: ConstructionQuotation) => {
                const isLowest = quote.grandTotal === comparison?.lowestTotalPrice;
                const isFastest = quote.promisedDeliveryDate === comparison?.fastestDeliveryDate;
                const isAccepted = quote.status === 'ACCEPTED';

                return (
                  <div
                    key={quote.id}
                    className={`bg-[#111722] border p-6 space-y-5 flex flex-col justify-between transition-all shadow-sm rounded-sm ${
                      isLowest
                        ? 'border-[#C8A96E]/55 ring-1 ring-[#C8A96E]/45'
                        : isAccepted
                        ? 'border-[#C8A96E]/55 bg-[#0A0E14]'
                        : 'border-[#1E2736] hover:border-[#C8A96E]/55'
                    }`}
                  >
                    <div className="space-y-4">
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#F4EFE6] px-2 py-0.5 bg-[#161E2B] border border-[#1E2736] rounded-sm">
                          {quote.referenceCode}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isLowest && (
                            <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 bg-[#C8A96E] text-[#0A0E14] rounded-sm">
                              Lowest Landed Cost
                            </span>
                          )}
                          {isFastest && (
                            <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 bg-[#C8A96E] text-[#0A0E14] rounded-sm">
                              Fastest
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Supplier Credibility Profile */}
                      <div className="space-y-1.5 pb-4 border-b border-[#1E2736]">
                        <h3 className="font-heading font-black text-lg text-[#F4EFE6]">
                          {quote.supplierName}
                        </h3>
                        <div className="flex items-center gap-2 text-xs text-[#C4BCB0]">
                          <span className="flex items-center gap-1 text-[#C8A96E] font-bold font-mono">
                            <Star className="w-3.5 h-3.5 fill-current" />
                            {quote.supplierRating}
                          </span>
                          <span>•</span>
                          <span className="font-mono">{quote.totalCompletedDeliveries} orders delivered</span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-mono text-[#C8A96E]">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>GSTIN: {quote.supplierGstin} (Verified)</span>
                        </div>
                      </div>

                      {/* Pricing Breakdown */}
                      <div className="space-y-2 bg-[#0A0E14] border border-[#1E2736] p-4 rounded-sm">
                        <div className="flex justify-between text-xs text-[#C4BCB0]">
                          <span>Material Subtotal:</span>
                          <span className="font-mono text-[#F4EFE6]">₹{quote.subtotal.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-xs text-[#C4BCB0]">
                          <span>GST Total:</span>
                          <span className="font-mono text-[#F4EFE6]">₹{quote.totalGst.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-xs text-[#C4BCB0]">
                          <span>Delivery Freight:</span>
                          <span className="font-mono text-[#F4EFE6]">₹{quote.deliveryCharges.toLocaleString('en-IN')}</span>
                        </div>
                        {quote.discountAmount > 0 && (
                          <div className="flex justify-between text-xs text-[#28734D]">
                            <span>Discount Applied:</span>
                            <span className="font-mono">-₹{quote.discountAmount.toLocaleString('en-IN')}</span>
                          </div>
                        )}
                        <div className="pt-2 border-t border-[#1E2736] flex justify-between items-baseline">
                          <span className="text-xs font-bold uppercase text-[#F4EFE6] font-mono">Total Landed Cost:</span>
                          <span className="font-mono text-xl font-black text-[#C8A96E]">
                            ₹{quote.grandTotal.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>

                      {/* Itemized Unit Rates */}
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-mono text-[#C4BCB0] uppercase">Item Unit Rates:</div>
                        <div className="space-y-1 text-xs">
                          {quote.items.map((it: ItemizedQuotationBreakdown, idx: number) => (
                            <div key={idx} className="flex justify-between text-[#F4EFE6] bg-[#0A0E14] px-2 py-1 font-mono text-[11px] border border-[#1E2736] rounded-sm">
                              <span>{it.materialName}:</span>
                              <span className="font-bold text-[#F4EFE6]">₹{it.unitPrice.toLocaleString('en-IN')} / {it.unit}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Commercial Terms */}
                      <div className="text-xs space-y-1 text-[#C4BCB0] pt-2 border-t border-[#1E2736]">
                        <div><strong className="text-[#F4EFE6]">Promised Delivery:</strong> {quote.promisedDeliveryDate}</div>
                        <div><strong className="text-[#F4EFE6]">Payment Terms:</strong> {quote.paymentTerms}</div>
                        <div><strong className="text-[#F4EFE6]">Quotation Validity:</strong> {quote.validityDays} Days</div>
                        {quote.supplierNotes && (
                          <div className="pt-1 text-[#F4EFE6] italic">&ldquo;{quote.supplierNotes}&rdquo;</div>
                        )}
                      </div>
                    </div>

                    {/* Action Button */}
                    <div className="pt-4 border-t border-[#1E2736]">
                      {isAccepted ? (
                        <div className="w-full py-3 bg-[#0A0E14] border border-[#28734D] text-[#28734D] font-bold text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2 rounded-sm">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Quotation Selected & PO Issued</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenSelectModal(quote)}
                          className="w-full py-3 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] font-bold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2 shadow-sm rounded-sm"
                        >
                          <span>Select This Quotation</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Supplier Intelligence: Ranked Matching Suppliers Section */}
        {matchedSuppliers && matchedSuppliers.length > 0 && (
          <div className="bg-[#111722] border border-[#1E2736] p-6 sm:p-8 space-y-6 shadow-sm rounded-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1E2736] pb-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#C8A96E] font-bold uppercase tracking-wider mb-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#C8A96E]" />
                  <span>SUPPLIER INTELLIGENCE & LOCATION MATCHING</span>
                </div>
                <h3 className="font-heading font-black text-lg uppercase tracking-tight text-[#F4EFE6]">
                  Eligible & Verified Matching Suppliers ({matchedSuppliers.length})
                </h3>
                <p className="text-xs text-[#C4BCB0]">
                  Suppliers automatically ranked by material catalogue alignment, physical warehouse proximity, and verified fulfillment credentials.
                </p>
              </div>

              <Link
                href="/buyer/discovery"
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#0A0E14] hover:bg-[#161E2B] border border-[#C8A96E]/55 text-xs font-mono uppercase text-[#F4EFE6] font-bold rounded-sm transition-colors"
              >
                <span>Browse All Suppliers &rarr;</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {matchedSuppliers.map((m: any) => {
                const supp = m.supplier;
                const isInvited = rfq?.invitedSupplierIds?.includes(supp.id) || invitedSuccess === supp.id;

                return (
                  <div
                    key={supp.id}
                    className="bg-[#0A0E14] border border-[#1E2736] hover:border-[#C8A96E]/55 p-5 rounded-sm flex flex-col justify-between space-y-4 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#C8A96E] px-2 py-0.5 bg-[#161E2B] border border-[#1E2736] rounded-sm">
                          Match Score: {m.matchScore} / 100
                        </span>
                        {supp.verificationStatus === 'VERIFIED' && (
                          <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 bg-[#28734D]/10 text-[#28734D] border border-emerald-500/60 rounded-sm flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Verified</span>
                          </span>
                        )}
                      </div>

                      <div>
                        <h4 className="font-bold text-sm text-[#F4EFE6]">{supp.name}</h4>
                        <div className="flex items-center gap-2 text-[11px] text-[#C4BCB0] font-mono mt-0.5">
                          <MapPin className="w-3 h-3 text-[#C8A96E] shrink-0" />
                          <span>{supp.city}, {supp.state}</span>
                          <span>&bull;</span>
                          <span>{supp.classification || 'Distributor'}</span>
                        </div>
                      </div>

                      {/* Matching Reasons */}
                      <div className="space-y-1.5 bg-[#161E2B] p-3 rounded-sm border border-[#1E2736]">
                        <div className="text-[10px] font-mono text-[#C4BCB0] uppercase font-bold">
                          Matching Criteria:
                        </div>
                        {m.matchingReasons && m.matchingReasons.map((reason: string, rIdx: number) => (
                          <div key={rIdx} className="text-[11px] text-[#F4EFE6] flex items-start gap-1.5">
                            <span className="text-[#28734D] mt-0.5">&bull;</span>
                            <span>{reason}</span>
                          </div>
                        ))}
                      </div>

                      {/* Matched Products */}
                      {m.matchedProducts && m.matchedProducts.length > 0 && (
                        <div className="text-[11px] text-[#C4BCB0]">
                          <span className="font-mono text-[#C8A96E] font-semibold">Matched SKU: </span>
                          <span className="text-[#F4EFE6]">{m.matchedProducts[0].name}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t border-[#1E2736]">
                      <Link
                        href={`/suppliers/${supp.slug || supp.id}`}
                        target="_blank"
                        className="flex-1 py-2 px-3 bg-[#161E2B] hover:bg-[#111722] text-[#F4EFE6] text-xs font-mono uppercase text-center rounded-sm transition-colors flex items-center justify-center gap-1.5"
                      >
                        <span>Storefront</span>
                        <ExternalLink className="w-3 h-3 text-[#C4BCB0]" />
                      </Link>

                      {isInvited ? (
                        <div className="py-2 px-3 bg-[#161E2B] border border-[#28734D]/40 text-[#28734D] text-xs font-mono uppercase text-center rounded-sm flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Invited</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={invitingSupplierId === supp.id}
                          onClick={() => handleInviteSupplier(supp.id)}
                          className="py-2 px-3 bg-[#C8A96E] hover:bg-[#637d9e] text-[#0A0E14] text-xs font-mono uppercase font-bold rounded-sm transition-colors flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Send className="w-3 h-3" />
                          <span>{invitingSupplierId === supp.id ? 'Sending...' : 'Invite'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}


        {/* RFQ Withdrawal / Cancellation Modal */}
        {cancelModalOpen && (
          <div className="fixed inset-0 z-50 bg-[#161E2B]  flex items-center justify-center p-4">
            <div className="bg-[#111722] border border-[#1E2736] max-w-md w-full p-6 space-y-5 shadow-xl rounded-sm">
              <div className="space-y-1 border-b border-[#1E2736] pb-3">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#B44343] font-bold">
                  <Ban className="w-4 h-4" />
                  <span>WITHDRAW REQUIREMENT</span>
                </div>
                <h3 className="text-lg font-black uppercase text-[#F4EFE6] font-heading">
                  Cancel RFQ {rfq.referenceCode}?
                </h3>
              </div>

              <div className="space-y-3 text-xs text-[#F4EFE6]">
                <p className="text-[#C4BCB0]">
                  Cancelling this requirement will notify participating suppliers that this RFQ has been withdrawn and will disable quotation awarding.
                </p>

                <div className="space-y-1">
                  <label className="block text-[11px] font-mono uppercase text-[#C4BCB0] font-bold">
                    Reason for Withdrawal:
                  </label>
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full bg-[#161E2B] border border-[#1E2736] text-[#F4EFE6] px-3 py-2 text-xs focus:outline-none focus:border-[#C8A96E]/55 rounded-sm"
                    placeholder="e.g. Schedule postponed / Alternate supply"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1E2736]">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setCancelModalOpen(false)}
                  className="px-4 py-2 bg-[#0A0E14] hover:bg-[#161E2B] border border-[#1E2736] text-xs font-bold uppercase text-[#F4EFE6] rounded-sm"
                >
                  Keep Open
                </button>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleCancelRfq}
                  className="px-5 py-2 bg-[#B44343] hover:bg-[#C9302C] disabled:opacity-50 text-[#F4EFE6] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 rounded-sm"
                >
                  <span>{cancelling ? 'Cancelling...' : 'Confirm Withdrawal'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Confirmation Modal (Explicit Buyer Confirmation) */}
        {modalOpen && selectedQuote && (
          <div className="fixed inset-0 z-50 bg-[#161E2B]  flex items-center justify-center p-4">
            <div className="bg-[#111722] border border-[#1E2736] max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-xl rounded-sm">
              <div className="space-y-2 border-b border-[#1E2736] pb-4">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#C8A96E] font-bold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>MANDATORY EXPLICIT CONFIRMATION</span>
                </div>
                <h3 className="text-xl font-black uppercase text-[#F4EFE6] font-heading">
                  Award Purchase Order to {selectedQuote.supplierName}?
                </h3>
              </div>

              <div className="space-y-3 text-xs text-[#F4EFE6]">
                <p>
                  You are about to accept quotation <strong className="text-[#F4EFE6]">{selectedQuote.referenceCode}</strong> for a total landed cost of <strong className="text-[#C8A96E] font-mono text-sm">₹{selectedQuote.grandTotal.toLocaleString('en-IN')}</strong>.
                </p>

                <div className="bg-[#0A0E14] p-4 border border-[#1E2736] space-y-1.5 font-mono text-[#C4BCB0] rounded-sm">
                  <div className="text-[#F4EFE6] font-bold">Commercial Terms Summary:</div>
                  <div>• Supplier: {selectedQuote.supplierName} ({selectedQuote.supplierGstin})</div>
                  <div>• Promised Delivery Date: {selectedQuote.promisedDeliveryDate}</div>
                  <div>• Payment Terms: {selectedQuote.paymentTerms}</div>
                  <div>• Site: {rfq.delivery?.addressLine}, {rfq.delivery?.city}</div>
                </div>

                <p className="text-[#C4BCB0]">
                  Upon confirmation, an official Purchase Order will be generated. The supplier will receive notice to allocate stock and assign transport dispatch.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#1E2736]">
                <button
                  type="button"
                  disabled={awarding}
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 bg-[#0A0E14] hover:bg-[#161E2B] border border-[#1E2736] text-xs font-bold uppercase text-[#F4EFE6] rounded-sm"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={awarding}
                  onClick={handleConfirmAward}
                  className="px-6 py-2.5 bg-[#C8A96E] hover:bg-[#D9BC84] disabled:opacity-50 text-[#0A0E14] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm rounded-sm"
                >
                  <span>{awarding ? 'Generating PO...' : 'Confirm & Issue Purchase Order'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

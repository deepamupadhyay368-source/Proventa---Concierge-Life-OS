import React from 'react';
import Link from 'next/link';
import { db } from '@/lib/db';
import { requireSuperAdmin } from '@/lib/auth/session';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Building,
  User,
  ExternalLink,
  Search,
  Filter,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams?: { q?: string; status?: string; page?: string };
}) {
  await requireSuperAdmin();

  const query = searchParams?.q?.toLowerCase()?.trim();
  const statusFilter = searchParams?.status;
  const currentPage = Math.max(1, parseInt(searchParams?.page || '1', 10));
  const pageSize = 15;
  const skip = (currentPage - 1) * pageSize;

  const whereClause: any = {
    ...(statusFilter ? { status: statusFilter as any } : {}),
    ...(query
      ? {
          OR: [
            { confirmationRef: { contains: query, mode: 'insensitive' } },
            { customer: { user: { name: { contains: query, mode: 'insensitive' } } } },
            { customer: { user: { email: { contains: query, mode: 'insensitive' } } } },
            { provider: { name: { contains: query, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [totalCount, bookings, totalAll, confirmedCount, payments] = await Promise.all([
    db.booking.count({ where: whereClause }),
    db.booking.findMany({
      where: whereClause,
      include: {
        customer: {
          include: {
            user: { select: { name: true, email: true, phone: true } },
          },
        },
        provider: {
          select: { name: true, category: { select: { name: true } } },
        },
        payment: true,
        request: {
          select: { publicId: true, rawInput: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    }),
    db.booking.count(),
    db.booking.count({ where: { status: 'CONFIRMED' } }),
    db.payment.findMany({
      where: { status: 'CAPTURED' },
      select: { amount: true },
    }),
  ]);

  const totalPages = Math.ceil(totalCount / pageSize);
  const totalGMVPaise = payments.reduce((acc, p) => acc + (p.amount || 0), 0);
  const totalGMVFormatted = (totalGMVPaise / 100).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#1E2736] pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono uppercase tracking-widest bg-[#0D131D] text-[#F4EFE6] px-2.5 py-0.5 rounded border border-[#1E2736] font-medium">
              Transactions Ledger
            </span>
            <span className="text-xs text-[#C4BCB0] font-mono">
              Partner Network Reservations &amp; Settlement
            </span>
          </div>
          <h1 className="text-3xl font-serif font-medium text-[#111820] mt-2">
            Master Bookings Ledger
          </h1>
          <p className="text-xs text-[#C4BCB0] mt-1 max-w-2xl">
            Audit confirmed reservations, payment receipts, external reference codes, and venue fulfillment across all categories.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-[#111722] border border-[#1E2736] text-xs font-mono text-[#F4EFE6] shadow-xs">
            Total Bookings: <span className="font-bold text-[#111820]">{totalAll}</span>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-4 shadow-xs">
          <span className="text-[10px] font-mono text-[#C4BCB0] uppercase block">Total Bookings</span>
          <span className="text-2xl font-bold font-mono text-[#111820] mt-1 block">{totalAll}</span>
          <span className="text-[11px] text-[#C4BCB0] mt-1 block">Lifetime ledger</span>
        </div>
        <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-4 shadow-xs">
          <span className="text-[10px] font-mono text-emerald-300 uppercase block font-semibold">Confirmed &amp; Active</span>
          <span className="text-2xl font-bold font-mono text-emerald-300 mt-1 block">{confirmedCount}</span>
          <span className="text-[11px] text-[#C4BCB0] mt-1 block">Fulfillment verified</span>
        </div>
        <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-4 shadow-xs">
          <span className="text-[10px] font-mono text-amber-300 uppercase block font-semibold">Pending Processing</span>
          <span className="text-2xl font-bold font-mono text-amber-300 mt-1 block">{totalAll - confirmedCount}</span>
          <span className="text-[11px] text-[#C4BCB0] mt-1 block">Awaiting partner lock</span>
        </div>
        <div className="bg-[#111722] border border-[#1E2736] rounded-2xl p-4 shadow-xs">
          <span className="text-[10px] font-mono text-[#111820] uppercase block font-semibold">Captured Volume</span>
          <span className="text-xl font-bold font-mono text-[#111820] mt-1 block truncate" title={totalGMVFormatted}>
            {totalGMVFormatted}
          </span>
          <span className="text-[11px] text-[#C4BCB0] mt-1 block">Gross merchandise value</span>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="p-4 rounded-2xl bg-[#111722] border border-[#1E2736] flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <form method="GET" action="/admin/bookings" className="flex-1 flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#C4BCB0] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              name="q"
              defaultValue={searchParams?.q || ''}
              placeholder="Search by confirmation reference, customer name/email, or provider..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#0A0E14] border border-[#1E2736] text-xs text-[#111820] placeholder-[#68736D] focus:bg-[#111722] focus:outline-hidden focus:border-[#C8A96E] transition-colors"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#C8A96E] hover:bg-[#D9BC84] text-xs font-medium text-[#0A0E14] transition-colors cursor-pointer shadow-xs"
          >
            Filter
          </button>
          {(query || statusFilter) && (
            <Link
              href="/admin/bookings"
              className="px-3 py-2 text-xs text-[#C4BCB0] hover:text-[#111820] transition-colors font-mono"
            >
              Reset
            </Link>
          )}
        </form>

        <div className="flex items-center gap-2">
          {['ALL', 'CONFIRMED', 'DRAFT', 'PROCESSING', 'CANCELLED'].map((st) => {
            const isCurrent = st === 'ALL' ? !statusFilter : statusFilter === st;
            const queryParams = new URLSearchParams();
            if (query) queryParams.set('q', query);
            if (st !== 'ALL') queryParams.set('status', st);

            return (
              <Link
                key={st}
                href={`/admin/bookings?${queryParams.toString()}`}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                  isCurrent
                    ? 'bg-[#C8A96E] text-[#0A0E14] font-medium shadow-xs'
                    : 'text-[#C4BCB0] hover:text-[#111820] hover:bg-[#161E2B]'
                }`}
              >
                {st}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Bookings Ledger Table */}
      <div className="bg-[#111722] border border-[#1E2736] rounded-2xl overflow-hidden shadow-xs">
        {bookings.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#0A0E14] border border-[#1E2736] text-[#C4BCB0] flex items-center justify-center mx-auto">
              <CalendarCheck className="w-6 h-6" />
            </div>
            <div className="text-sm font-medium text-[#111820]">No bookings recorded</div>
            <p className="text-xs text-[#C4BCB0] max-w-sm mx-auto">
              No confirmed bookings match your filter criteria. Bookings are automatically generated once customer approvals are executed.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#1E2736] bg-[#0A0E14] text-[#C4BCB0] font-mono uppercase text-[10px]">
                  <th className="py-3 px-4 font-medium">Reference</th>
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Provider &amp; Venue</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Payment</th>
                  <th className="py-3 px-4 font-medium">Booked At</th>
                  <th className="py-3 px-4 font-medium text-right">Linked Request</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2736]">
                {bookings.map((b) => {
                  const customerUser = b.customer?.user;
                  const details = b.details as any;
                  return (
                    <tr key={b.id} className="hover:bg-[#161E2B]/60 transition-colors group">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#111820]">
                        {b.confirmationRef || `BKG-${b.id.slice(0, 8).toUpperCase()}`}
                      </td>

                      <td className="py-3.5 px-4 font-mono">
                        <div className="text-[#111820] font-medium">{customerUser?.name || 'Private VIP'}</div>
                        <div className="text-[#C4BCB0] text-[11px]">{customerUser?.email}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="text-[#111820] font-medium">
                          {b.provider?.name || details?.venueName || details?.providerName || 'Curated Partner'}
                        </div>
                        <div className="text-[#C4BCB0] text-[11px] font-mono">
                          {b.provider?.category?.name || 'Concierge Partner Network'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-medium ${
                            b.status === 'CONFIRMED'
                              ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-700/50'
                              : b.status === 'CANCELLED'
                              ? 'bg-rose-950/40 text-rose-300 border border-rose-700/50'
                              : 'bg-amber-950/40 text-amber-300 border border-amber-700/50'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono">
                        {b.payment ? (
                          <div>
                            <span className="text-emerald-300 font-semibold">
                              ₹{(b.payment.amount / 100).toLocaleString('en-IN')}
                            </span>
                            <span className="text-[10px] text-[#C4BCB0] block uppercase">
                              {b.payment.status}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[#C4BCB0] text-[11px]">Billed on Fulfilment</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-[#C4BCB0] font-mono text-[11px]">
                        {new Date(b.createdAt).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {b.requestId ? (
                          <Link
                            href={`/admin/requests/${b.requestId}`}
                            className="inline-flex items-center gap-1 text-xs text-[#F4EFE6] font-medium hover:underline font-mono"
                          >
                            <span>#{b.request?.publicId || 'View'}</span>
                            <ArrowUpRight className="w-3 h-3 text-[#C4BCB0]" />
                          </Link>
                        ) : (
                          <span className="text-[#8C96A0] text-[11px] font-mono">Direct Entry</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-[#1E2736] bg-[#0A0E14] flex items-center justify-between">
            <div className="text-xs text-[#C4BCB0] font-mono">
              Showing {skip + 1} - {Math.min(skip + pageSize, totalCount)} of {totalCount} bookings
            </div>
            <div className="flex items-center gap-2">
              {currentPage > 1 ? (
                <Link
                  href={`/admin/bookings?page=${currentPage - 1}${query ? `&q=${query}` : ''}${statusFilter ? `&status=${statusFilter}` : ''}`}
                  className="px-3 py-1.5 rounded-lg bg-[#111722] border border-[#1E2736] text-xs text-[#F4EFE6] hover:bg-[#161E2B] flex items-center gap-1 transition-colors shadow-xs"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </Link>
              ) : (
                <span className="px-3 py-1.5 rounded-lg bg-[#0A0E14] border border-[#1E2736] text-xs text-[#8C96A0] flex items-center gap-1 cursor-not-allowed">
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </span>
              )}

              <span className="text-xs font-mono text-[#111820] px-2 font-medium">
                Page {currentPage} of {totalPages}
              </span>

              {currentPage < totalPages ? (
                <Link
                  href={`/admin/bookings?page=${currentPage + 1}${query ? `&q=${query}` : ''}${statusFilter ? `&status=${statusFilter}` : ''}`}
                  className="px-3 py-1.5 rounded-lg bg-[#111722] border border-[#1E2736] text-xs text-[#F4EFE6] hover:bg-[#161E2B] flex items-center gap-1 transition-colors shadow-xs"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <span className="px-3 py-1.5 rounded-lg bg-[#0A0E14] border border-[#1E2736] text-xs text-[#8C96A0] flex items-center gap-1 cursor-not-allowed">
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

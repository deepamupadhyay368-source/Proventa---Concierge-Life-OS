'use client';

import { Calendar, Clock, MapPin, ShieldCheck, CheckCircle2 } from 'lucide-react';
import type { OptionProposal } from '@/lib/orchestration/types';

interface EventCardProps {
  option: OptionProposal;
  onSelect?: (optionId: string) => void;
  selected?: boolean;
}

export function EventCard({ option, onSelect, selected }: EventCardProps) {
  const meta = option.metadata || {};
  const category = meta.category || 'Event';
  const venue = meta.venue || option.providerName;
  const city = meta.city || 'Ahmedabad';
  const date = meta.date || 'Scheduled Date';
  const timeDisplay = meta.timeDisplay || 'Evening';
  const priceDisplay = option.priceFormatted || (option.priceAmount ? `₹${option.priceAmount.toLocaleString('en-IN')}` : 'Complimentary / RSVP');
  const source = meta.source || 'Proventa Verified Liaison';
  const isExclusive = meta.isExclusive;

  return (
    <div
      className={`p-5 rounded-2xl border transition-all relative flex flex-col justify-between space-y-4 ${
        selected
          ? 'bg-[#0A0E14] border-[#C8A96E] shadow-md ring-2 ring-[#263238]/15'
          : 'bg-[#111722] border-[#1E2736] hover:border-[#C8A96E] shadow-xs hover:shadow-sm'
      }`}
    >
      <div className="space-y-3">
        {/* Header Badges */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-[3px] bg-[#111722] text-[#F4EFE6] text-[10px] font-semibold uppercase tracking-wider border border-[#1E2736]">
              {category}
            </span>
            {isExclusive && (
              <span className="px-2 py-0.5 rounded-full bg-[#E5E9ED]/60 text-[#F4EFE6] text-[10px] font-medium flex items-center gap-1 border border-[#1E2736]">
                <ShieldCheck className="w-3 h-3 text-[#F4EFE6]" />
                <span>Exclusive Access</span>
              </span>
            )}
          </div>
          <span className="text-[11px] font-mono font-semibold text-[#F4EFE6]">{priceDisplay}</span>
        </div>

        {/* Title */}
        <div>
          <h3 className="text-base font-serif font-bold text-[#F4EFE6] leading-snug">
            {option.title}
          </h3>
          <p className="text-xs text-[#C4BCB0] mt-1 line-clamp-2 leading-relaxed">
            {option.description}
          </p>
        </div>

        {/* Event Schedule & Location Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs text-[#C4BCB0]">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-[#F4EFE6] shrink-0" />
            <span className="font-medium text-[#F4EFE6]">{date}</span>
          </div>

          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-[#F4EFE6] shrink-0" />
            <span>{timeDisplay}</span>
          </div>

          <div className="flex items-center gap-2 sm:col-span-2">
            <MapPin className="w-3.5 h-3.5 text-[#F4EFE6] shrink-0" />
            <span className="truncate" title={`${venue}, ${city}`}>
              {venue} · <strong className="font-medium text-[#F4EFE6]">{city}</strong>
            </span>
          </div>
        </div>

        {/* Transparent Availability Badge */}
        <div className="p-2.5 rounded-xl bg-[#0A0E14] border border-[#1E2736] text-[11px] text-[#C4BCB0] flex items-center justify-between gap-2">
          <span>{option.availability || 'Availability subject to provider confirmation.'}</span>
          <span className="text-[10px] text-[#C4BCB0] font-medium shrink-0">{source}</span>
        </div>
      </div>

      {/* Select / Actions Button */}
      {onSelect && (
        <div className="pt-2 border-t border-[#1E2736] flex items-center justify-end">
          <button
            type="button"
            onClick={() => onSelect(option.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              selected
                ? 'bg-[#C8A96E] text-[#0A0E14] shadow-xs'
                : 'bg-[#111722] border border-[#1E2736] text-[#F4EFE6] hover:bg-[#0A0E14]'
            }`}
          >
            {selected ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Selected</span>
              </>
            ) : (
              <span>Select Option</span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}


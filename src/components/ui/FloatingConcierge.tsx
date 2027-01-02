'use client';

import { useState } from 'react';
import { Sparkles, X, ShieldCheck, ArrowRight } from 'lucide-react';

export function FloatingConcierge() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] right-3 sm:bottom-6 sm:right-6 z-40 font-sans">
      {/* Popover Panel */}
      {isOpen && (
        <div className="mb-3 w-[calc(100vw-1.5rem)] max-w-sm right-0 sm:right-auto sm:w-96 rounded-[4px] bg-[#111722] border border-[#1E2736] border-t-2 border-t-[#C8A96E] shadow-elevated p-4 sm:p-5 text-[#F4EFE6]">
          <div className="flex items-start justify-between pb-3 border-b border-[#1E2736]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[3px] bg-[#0D131D] border border-[#C8A96E]/60 text-[#F4EFE6] flex items-center justify-center font-editorial font-semibold text-sm">
                P
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#F4EFE6]">Private Advisory Desk</h4>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C8A96E]"></span>
                </div>
                <p className="text-[11px] text-[#8A8374]">Member Intelligence Support</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 text-[#C4BCB0] hover:text-[#F4EFE6] rounded-[3px] hover:bg-[#161E2B] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="py-4 space-y-3">
            <p className="text-xs text-[#C4BCB0] leading-relaxed">
              Your dedicated PROVENTA advisory team is active. Submit a request to coordinate document checks or portfolio assistance.
            </p>

            <div className="space-y-2">
              <a
                href="/dashboard#new-request"
                onClick={() => setIsOpen(false)}
                className="w-full flex items-center justify-between p-3 rounded-[4px] bg-[#0D131D] border border-[#1E2736] hover:border-[#C8A96E]/55 hover:bg-[#161E2B] transition-colors group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-[3px] bg-[#C8A96E]/10 border border-[#C8A96E]/30 text-[#C8A96E] group-hover:bg-[#C8A96E] group-hover:text-[#0A0E14] transition-colors">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-[#F4EFE6] block">Submit Intelligence Request</span>
                    <span className="text-[10px] text-[#8A8374]">Structured brief + verified advisory review</span>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[#8A8374] group-hover:translate-x-0.5 group-hover:text-[#C8A96E] transition-all" />
              </a>
            </div>
          </div>

          <div className="pt-3 border-t border-[#1E2736] flex items-center justify-between text-[10px] text-[#8A8374]">
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-[#C8A96E]" />
              Access-controlled channel
            </span>
            <span>Active Support</span>
          </div>
        </div>
      )}

      {/* Floating Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 sm:gap-2.5 px-3.5 py-2.5 sm:px-4 sm:py-2.5 rounded-[4px] bg-[#111722] text-[#F4EFE6] shadow-elevated hover:bg-[#161E2B] hover:border-[#C8A96E] transition-colors border border-[#C8A96E]/45 group"
      >
        <span className="relative flex h-2 w-2">
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#C8A96E]"></span>
        </span>
        <span className="font-sans text-xs tracking-wide text-[#F4EFE6] font-medium">Advisory Desk</span>
        <Sparkles className="h-3.5 w-3.5 text-[#C8A96E] transition-transform" />
      </button>
    </div>
  );
}
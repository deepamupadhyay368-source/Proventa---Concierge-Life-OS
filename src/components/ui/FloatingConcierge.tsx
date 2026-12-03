'use client';

import { useState } from 'react';
import { Sparkles, X, ShieldCheck, ArrowRight } from 'lucide-react';

export function FloatingConcierge() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] right-3 sm:bottom-6 sm:right-6 z-40 font-sans">
      {/* Popover Panel */}
      {isOpen && (
        <div className="mb-3 w-[calc(100vw-1.5rem)] max-w-sm right-0 sm:right-auto sm:w-96 rounded-[4px] bg-[#FFFFFF] border border-[#DDE2DB] shadow-[0_8px_24px_rgba(38,50,56,0.12)] p-4 sm:p-5 text-[#263238]">
          <div className="flex items-start justify-between pb-3 border-b border-[#DDE2DB]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[3px] bg-[#173C32] text-white flex items-center justify-center font-semibold text-xs">
                P
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#263238]">Private Advisory Desk</h4>
                  <span className="w-1.5 h-1.5 rounded-[1px] bg-[#28734D]"></span>
                </div>
                <p className="text-[11px] text-[#68736D]">Member Intelligence Support</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 text-[#68736D] hover:text-[#263238] rounded-[3px] hover:bg-[#EEF0EA] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="py-4 space-y-3">
            <p className="text-xs text-[#68736D] leading-relaxed">
              Your dedicated PROVENTA advisory team is active. Submit a request to coordinate document checks or portfolio assistance.
            </p>

            <div className="space-y-2">
              <a
                href="/dashboard#new-request"
                onClick={() => setIsOpen(false)}
                className="w-full flex items-center justify-between p-3 rounded-[4px] bg-[#F7F7F2] border border-[#DDE2DB] hover:border-[#173C32] hover:bg-[#FFFFFF] transition-colors group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-[3px] bg-[#EEF0EA] text-[#173C32] group-hover:bg-[#173C32] group-hover:text-white transition-colors">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-[#263238] block">Submit Intelligence Request</span>
                    <span className="text-[10px] text-[#68736D]">Structured brief + verified advisory review</span>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[#68736D] group-hover:translate-x-0.5 group-hover:text-[#173C32] transition-all" />
              </a>
            </div>
          </div>

          <div className="pt-3 border-t border-[#DDE2DB] flex items-center justify-between text-[10px] text-[#68736D]">
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-[#28734D]" />
              Access-controlled channel
            </span>
            <span>Active Support</span>
          </div>
        </div>
      )}

      {/* Floating Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 sm:gap-2.5 px-3.5 py-2.5 sm:px-4 sm:py-2.5 rounded-[4px] bg-[#173C32] text-white shadow-[0_2px_8px_rgba(38,50,56,0.16)] hover:bg-[#102B24] transition-colors border border-[#DDE2DB]/20 group"
      >
        <span className="relative flex h-2 w-2">
          <span className="relative inline-flex rounded-[1px] h-2 w-2 bg-[#B59A70]"></span>
        </span>
        <span className="font-sans text-xs tracking-wide text-white font-medium">Advisory Desk</span>
        <Sparkles className="h-3.5 w-3.5 text-[#B59A70] transition-transform" />
      </button>
    </div>
  );
}
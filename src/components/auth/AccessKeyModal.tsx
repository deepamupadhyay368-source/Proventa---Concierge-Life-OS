'use client';

import React, { useState, useEffect } from 'react';
import { KeyRound, Copy, Check, ShieldAlert, ArrowRight } from 'lucide-react';

export function AccessKeyModal() {
  const [accessKey, setAccessKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    // Check if there is a pending one-time access key for this newly authenticated session
    async function checkOneTimeKey() {
      try {
        const res = await fetch('/api/auth/one-time-access-key');
        if (res.ok) {
          const data = await res.json();
          if (data.hasKey && data.accessKey) {
            setAccessKey(data.accessKey);
          }
        }
      } catch {
        // Silent fail if network issue
      }
    }

    void checkOneTimeKey();
  }, []);

  if (!accessKey || closed) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(accessKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#111722] border border-[#1E2736] p-6 sm:p-8 rounded-[4px] shadow-[0_8px_24px_rgba(38,50,56,0.14)] space-y-6 text-[#F4EFE6]">
        {/* Header Icon */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#0D131D] text-[#C8A96E] border border-[#1E2736] flex items-center justify-center rounded-[3px]">
            <KeyRound className="w-5 h-5 text-[#C8A96E]" />
          </div>
          <div>
            <h2 className="font-sans font-bold text-lg uppercase tracking-tight text-[#F4EFE6]">
              Your PROVENTA Access Key
            </h2>
            <p className="text-xs text-[#C4BCB0] mt-0.5">
              Unique 128-bit emergency credential for vault recovery &amp; access
            </p>
          </div>
        </div>

        {/* Security Warning Alert */}
        <div className="p-3.5 bg-[#B44343]/10 border border-[#B44343]/30 rounded-[3px] flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
          <div className="text-xs text-[#F4EFE6] leading-relaxed">
            <strong className="text-rose-300">CRITICAL SECURITY NOTICE:</strong> This key will only be shown to you once. For zero-knowledge encryption, only a cryptographic hash is stored in our database. Store this key in a secure password manager or physical vault.
          </div>
        </div>

        {/* Key Display Card */}
        <div className="p-4 bg-[#0A0E14] border border-[#1E2736] rounded-[4px] space-y-3">
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#C4BCB0]">
            CONFIDENTIAL CREDENTIAL
          </div>
          <div className="font-mono font-bold text-lg sm:text-xl tracking-wider text-[#C8A96E] select-all break-all text-center py-2.5 bg-[#111722] border border-[#1E2736] rounded-[3px]">
            {accessKey}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="w-full py-2.5 bg-[#111722] hover:bg-[#161E2B] border border-[#1E2736] text-xs font-mono uppercase tracking-wider text-[#F4EFE6] rounded-[3px] transition-colors flex items-center justify-center gap-2"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-300" />
                <span>Copied to Clipboard</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Access Key</span>
              </>
            )}
          </button>
        </div>

        {/* Explicit Confirmation Checkbox */}
        <div className="space-y-4 pt-2">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#173C32] rounded-[2px]"
            />
            <span className="text-xs text-[#C4BCB0] leading-relaxed">
              I confirm that I have safely copied and stored my PROVENTA Access Key. I understand that PROVENTA cannot restore this plaintext key if lost.
            </span>
          </label>

          <button
            type="button"
            disabled={!confirmed}
            onClick={() => setClosed(true)}
            className="w-full h-10 bg-[#C8A96E] text-[#0A0E14] hover:bg-[#D9BC84] font-semibold text-xs uppercase tracking-wider rounded-[3px] transition-colors flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>Confirm &amp; Enter Workspace</span>
            <ArrowRight className="w-4 h-4 text-[#C8A96E]" />
          </button>
        </div>
      </div>
    </div>
  );
}

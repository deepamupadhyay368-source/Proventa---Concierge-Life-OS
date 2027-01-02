'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { KeyRound, Mail, ArrowLeft, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

export default function ForgotAuthKeyPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/forgot-auth-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      if (res.ok) {
        setSubmitted(true);
      } else {
        setError('Unable to process recovery request. Please try again.');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] flex flex-col justify-center items-center px-4 py-12 font-sans">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-[4px] bg-[#111722] border border-[#C8A96E]/45 text-[#F4EFE6] mb-1">
            <KeyRound className="h-5 w-5 text-[#C8A96E]" />
          </div>
          <h1 className="font-editorial text-2xl font-normal tracking-tight text-[#F4EFE6]">
            Recover Authentication Key
          </h1>
          <p className="text-xs text-[#8A8374] max-w-xs mx-auto">
            PROVENTA — Real Estate Intelligence Security Desk
          </p>
        </div>

        {error && (
          <div className="p-3.5 bg-[#EF4444]/10 border border-[#FCA5A5]/30 rounded-[4px] text-xs text-[#FCA5A5] flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-[#111722] border border-[#1E2736] border-t-2 border-t-[#C8A96E] rounded-[4px] p-6 sm:p-8 shadow-elevated space-y-5">
          {!submitted ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-xs text-[#C4BCB0] leading-relaxed">
                Enter the email address associated with your PROVENTA account. If verified, we will send an Authentication Key reset link.
              </p>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#F4EFE6] mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8A8374]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#0A0E14] border border-[#2B3648] rounded-[3px] text-xs text-[#F4EFE6] placeholder-[#8A8374] focus:outline-none focus:border-[#C8A96E]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 px-4 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] rounded-[3px] text-xs font-bold uppercase tracking-[0.14em] transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin text-[#0A0E14]" />}
                <span>{loading ? 'Dispatching Request...' : 'Send Recovery Link'}</span>
              </button>
            </form>
          ) : (
            <div className="space-y-4 text-center py-2">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-[4px] bg-[#10B981]/10 border border-[#6EE7B7]/30 text-[#6EE7B7] mb-1">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-semibold text-[#F4EFE6]">Recovery Dispatched</h3>
              <p className="text-xs text-[#C4BCB0] leading-relaxed">
                If an active PROVENTA account matches <strong className="text-[#F4EFE6]">{email}</strong>, a secure recovery challenge has been sent.
              </p>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="text-xs text-[#C8A96E] font-semibold hover:text-[#D9BC84]"
                >
                  Return to Sign In
                </Link>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[#1E2736] text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1 text-xs text-[#C4BCB0] hover:text-[#C8A96E]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

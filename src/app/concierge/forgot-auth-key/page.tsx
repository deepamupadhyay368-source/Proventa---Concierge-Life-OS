'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Lock, Mail, ArrowLeft, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

export default function ConciergeForgotAuthKeyPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setError('Please enter a valid work email address.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/concierge/auth/forgot-auth-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      if (res.ok) {
        setSubmitted(true);
      } else {
        setError('Unable to process recovery request. Please contact your Concierge Manager.');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] flex flex-col justify-center items-center px-4 py-12 font-sans">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-[4px] bg-[#EEF0EA] border border-[#DDE2DB] text-[#173C32] mb-1">
            <Lock className="h-5 w-5 text-[#B59A70]" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#263238]">
            Operations Key Recovery
          </h1>
          <p className="text-xs text-[#68736D] max-w-xs mx-auto">
            PROVENTA — Real Estate Intelligence Operations Desk
          </p>
        </div>

        {error && (
          <div className="p-3.5 bg-[#B44343]/10 border border-[#B44343]/30 rounded-[4px] text-xs text-[#B44343] flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-[#FFFFFF] border border-[#DDE2DB] rounded-[4px] p-6 sm:p-8 shadow-[0_1px_2px_rgba(38,50,56,0.04)] space-y-5">
          {!submitted ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-xs text-[#68736D] leading-relaxed">
                Enter your verified staff email. If authenticated in the Operations roster, a recovery challenge will be generated.
              </p>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#263238] mb-1.5">
                  Work Email / Staff ID
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="operator@proventa.in"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] focus:outline-none focus:border-[#173C32] font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 px-4 bg-[#173C32] hover:bg-[#102B24] text-white rounded-[3px] text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin text-[#B59A70]" />}
                <span>{loading ? 'Dispatching Request...' : 'Send Recovery Link'}</span>
              </button>
            </form>
          ) : (
            <div className="space-y-4 text-center py-2">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-[4px] bg-[#28734D]/10 text-[#28734D] mb-1">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-semibold text-[#263238]">Recovery Challenge Initiated</h3>
              <p className="text-xs text-[#68736D] leading-relaxed">
                If an active employee account matches <strong className="text-[#263238]">{email}</strong>, a recovery link has been dispatched.
              </p>
              <div className="pt-2">
                <Link
                  href="/concierge/sign-in"
                  className="text-xs text-[#173C32] font-semibold hover:underline"
                >
                  Return to Operations Sign In
                </Link>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[#DDE2DB] text-center">
            <Link
              href="/concierge/sign-in"
              className="inline-flex items-center gap-1 text-xs text-[#68736D] hover:text-[#173C32]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Operations Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

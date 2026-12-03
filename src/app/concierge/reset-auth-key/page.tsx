'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, ArrowLeft, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { getAuthenticationKeyStrength } from '@/lib/validation/schemas';

function ConciergeResetAuthKeyForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newKey, setNewKey] = useState('');
  const [confirmKey, setConfirmKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(
    !token ? 'Missing or invalid recovery token. Please request a new recovery link from your manager.' : null
  );

  const strength = getAuthenticationKeyStrength(newKey);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      setError('Missing recovery token.');
      return;
    }

    if (newKey.length < 8) {
      setError('Authentication Key must be at least 8 characters long.');
      return;
    }

    if (newKey !== confirmKey) {
      setError('Authentication Keys do not match.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/concierge/auth/reset-auth-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          newAuthenticationKey: newKey,
          confirmNewAuthenticationKey: confirmKey,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || 'Failed to reset Concierge Authentication Key.');
        setLoading(false);
        return;
      }

      setSuccess(true);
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
            Set Operations Authentication Key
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
          {!success ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#263238] mb-1.5">
                  New Operations Authentication Key *
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                  <input
                    type="password"
                    required
                    value={newKey}
                    onChange={(e) => setNewKey(e.target.value)}
                    placeholder="Enter new private key (min 8 chars)"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] focus:outline-none focus:border-[#173C32]"
                  />
                </div>
                {newKey && (
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#68736D]">Strength: <strong className="text-[#263238]">{strength.label}</strong></span>
                      <span className="text-[#68736D]">{strength.feedback}</span>
                    </div>
                    <div className="h-1 w-full bg-[#EEF0EA] rounded-[2px] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          strength.strength === 'STRONG' ? 'bg-[#28734D] w-full' :
                          strength.strength === 'MODERATE' ? 'bg-[#A66A20] w-2/3' : 'bg-[#B44343] w-1/3'
                        }`}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#263238] mb-1.5">
                  Confirm New Authentication Key *
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                  <input
                    type="password"
                    required
                    value={confirmKey}
                    onChange={(e) => setConfirmKey(e.target.value)}
                    placeholder="Re-enter new private key"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] focus:outline-none focus:border-[#173C32]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !token}
                className="w-full h-10 px-4 bg-[#173C32] hover:bg-[#102B24] text-white rounded-[3px] text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin text-[#B59A70]" />}
                <span>{loading ? 'Resetting Key...' : 'Reset Authentication Key'}</span>
              </button>
            </form>
          ) : (
            <div className="space-y-4 text-center py-2">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-[4px] bg-[#28734D]/10 text-[#28734D] mb-1">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-semibold text-[#263238]">Operations Key Reset Complete</h3>
              <p className="text-xs text-[#68736D] leading-relaxed">
                Your Operations Authentication Key has been updated. You can now access the Operations Workspace.
              </p>
              <div className="pt-2">
                <Link
                  href="/concierge/sign-in"
                  className="inline-flex items-center justify-center w-full h-10 px-4 bg-[#173C32] hover:bg-[#102B24] text-white rounded-[3px] text-xs font-semibold"
                >
                  Sign In to Operations Desk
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

export default function ConciergeResetAuthKeyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F7F2] flex items-center justify-center text-xs text-[#173C32]">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      }
    >
      <ConciergeResetAuthKeyForm />
    </Suspense>
  );
}

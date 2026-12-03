'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShieldCheck, Lock, Mail, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';

function ConciergeSignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || '/concierge/tasks';
  const urlError = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authenticationKey, setAuthenticationKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError === 'Unauthorized' ? 'Access denied. Valid Concierge credentials required.' : null
  );

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter your work email and password.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/concierge/auth/sign-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, authenticationKey }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || 'Invalid employee credentials. Please check your email, password, and Authentication Key.');
        setLoading(false);
        return;
      }

      // Successfully authenticated
      router.push(callbackUrl);
      router.refresh();
    } catch (err: any) {
      setError('Network or server error while authenticating. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md space-y-6">
      {/* Brand & Title */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-10 h-10 rounded-[4px] bg-[#173C32] text-white font-bold text-base mb-1">
          P
        </div>
        <div className="flex items-center justify-center gap-2">
          <span className="text-lg font-bold tracking-[0.14em] text-[#173C32]">PROVENTA</span>
          <span className="text-[10px] uppercase tracking-widest font-mono bg-[#EEF0EA] text-[#173C32] border border-[#DDE2DB] px-2 py-0.5 rounded-[3px]">
            Operations Desk
          </span>
        </div>
        <h1 className="text-base font-semibold text-[#263238]">
          Employee Operations Sign-In
        </h1>
        <p className="text-xs text-[#68736D] max-w-xs mx-auto">
          Restricted operations console. Verified credentials and Pass Key required.
        </p>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-3.5 bg-[#B44343]/10 border border-[#B44343]/30 rounded-[4px] flex items-start gap-3 text-xs text-[#B44343]">
          <AlertCircle className="h-4 w-4 text-[#B44343] shrink-0 mt-0.5" />
          <div className="leading-relaxed">{error}</div>
        </div>
      )}

      {/* Login Form */}
      <div className="bg-[#FFFFFF] border border-[#DDE2DB] rounded-[4px] p-6 md:p-8 shadow-[0_1px_2px_rgba(38,50,56,0.04)] space-y-6">
        <form onSubmit={handleSignIn} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#263238] mb-1.5">
              Work Email / Employee ID
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@proventa.in"
                className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32] font-mono"
                autoComplete="username"
                disabled={loading}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-[#263238]">
                Password
              </label>
              <Link href="/forgot-password" className="text-[11px] text-[#173C32] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32]"
                autoComplete="current-password"
                disabled={loading}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#DDE2DB]">
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-[#263238] flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-[#B59A70]" />
                <span>PROVENTA Authentication Key</span>
              </label>
              <Link href="/concierge/forgot-auth-key" className="text-[11px] text-[#173C32] hover:underline">
                Forgot key?
              </Link>
            </div>
            <input
              type="password"
              value={authenticationKey}
              onChange={(e) => setAuthenticationKey(e.target.value)}
              placeholder="••••••••••••"
              className="w-full h-10 px-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32] tracking-[0.2em]"
              autoComplete="one-time-code"
              disabled={loading}
            />
            <p className="text-[11px] text-[#68736D] mt-1.5">
              Required for every Operations Desk login.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 px-4 bg-[#173C32] hover:bg-[#102B24] text-white font-semibold text-xs uppercase tracking-wider rounded-[3px] flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-2 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Verifying Credentials &amp; Key...</span>
              </>
            ) : (
              <>
                <span>Access Operations Workspace</span>
                <ArrowRight className="h-4 w-4 text-[#B59A70]" />
              </>
            )}
          </button>
        </form>

        {/* First-time onboarding link */}
        <div className="pt-2 text-center text-xs text-[#68736D]">
          New staff member?{' '}
          <Link
            href="/concierge/sign-up"
            className="text-[#173C32] hover:underline font-semibold"
          >
            Register for Operations Desk
          </Link>
        </div>

        {/* Policy footer */}
        <div className="pt-4 border-t border-[#DDE2DB] text-center space-y-2">
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#173C32] font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-[#B59A70]" />
            <span>Zero-Fabrication &amp; Strict RBAC Active</span>
          </div>
          <p className="text-[10px] text-[#68736D] leading-relaxed">
            Confidential internal operations system. Access is monitored and audited.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function ConciergeSignInPage() {
  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] flex flex-col justify-center items-center px-4 py-12 selection:bg-[#173C32] selection:text-white">
      <Suspense
        fallback={
          <div className="flex items-center gap-2 text-xs text-[#173C32]">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Loading PROVENTA Operations Desk...</span>
          </div>
        }
      >
        <ConciergeSignInForm />
      </Suspense>
    </div>
  );
}

'use client';

import React, { useState, Suspense } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShieldCheck, Lock, Mail, AlertCircle, ArrowRight, KeyRound, Sparkles } from 'lucide-react';

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || '/admin';
  const urlError = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authenticationKey, setAuthenticationKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError === 'Unauthorized'
      ? 'Access restricted. This portal requires an active Super Admin, Admin, or Support role.'
      : null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter both your founder email and access credentials.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const trimmedKey = authenticationKey.trim();
      const res = await signIn('credentials', {
        email: email.trim().toLowerCase(),
        password,
        ...(trimmedKey
          ? {
              authenticationKey: trimmedKey,
              securityKey: trimmedKey,
            }
          : {}),
        redirect: false,
        callbackUrl,
      });

      if (res?.error) {
        setError('Invalid admin credentials or account does not have administrative privileges.');
      } else if (res?.ok) {
        router.push(callbackUrl);
        router.refresh();
      }
    } catch (err) {
      setError('A secure gateway handshake error occurred. Please check network connectivity.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] flex flex-col justify-center items-center px-4 py-12 selection:bg-[#173C32] selection:text-white">
      {/* Moving Ambient Glow Orbs */}


      {/* Main Container */}
      <div className="w-full max-w-md relative z-10 space-y-8">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[3px] bg-[#EEF0EA] border border-[#DDE2DB] text-[#173C32] text-[11px] font-mono tracking-widest uppercase mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Root Authentication Gateway</span>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#263238]">
            PROVENTA
          </h1>
          <p className="text-xs text-[#68736D] tracking-widest uppercase font-mono">
            Founder &amp; Autonomous Operations Terminal
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-[#FFFFFF] border border-[#DDE2DB] rounded-[4px] p-8 shadow-[0_1px_2px_rgba(38,50,56,0.04)] space-y-6">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#263238] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#263238]" />
              Elevated Session Access
            </h2>
            <p className="text-xs text-[#68736D]">
              Only authenticated administrators, founders, and system operators may proceed.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-mono text-[#263238] tracking-wide uppercase font-semibold">
                Admin Identifier / Email
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@proventa.dev"
                  required
                  autoComplete="username"
                  className="w-full bg-[#F7F7F2] border border-[#DDE2DB] rounded-xl px-4 py-3 pl-10 text-xs text-[#263238] placeholder-[#68736D] focus:outline-none focus:border-[#173C32] focus:bg-white focus:ring-1 focus:ring-[#173C32] transition-all font-mono"
                />
                <Mail className="w-4 h-4 text-[#68736D] absolute left-3.5 top-3.5" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-mono text-[#263238] tracking-wide uppercase font-semibold">
                  Password
                </label>
              </div>
              <div className="relative">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  autoComplete="current-password"
                  className="w-full h-10 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] px-4 py-2.5 pl-10 text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32] font-mono"
                />
                <Lock className="w-4 h-4 text-[#68736D] absolute left-3.5 top-3" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-mono text-[#68736D] tracking-wide uppercase font-medium">
                  Authentication Key <span className="text-[10px] text-[#68736D] normal-case">(if configured)</span>
                </label>
              </div>
              <div className="relative">
                <input
                  type="password"
                  value={authenticationKey}
                  onChange={(e) => setAuthenticationKey(e.target.value)}
                  placeholder="Optional authentication key"
                  autoComplete="off"
                  className="w-full h-10 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] px-4 py-2.5 pl-10 text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32] font-mono"
                />
                <KeyRound className="w-4 h-4 text-[#B59A70] absolute left-3.5 top-3" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 mt-2 bg-[#173C32] hover:bg-[#102B24] text-white font-semibold px-4 rounded-[3px] text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Verifying Session...</span>
                </>
              ) : (
                <>
                  <span>Authenticate Session</span>
                  <ArrowRight className="w-4 h-4 text-[#B59A70]" />
                </>
              )}
            </button>
          </form>

          {/* Security Guarantee */}
          <div className="pt-4 border-t border-[#DDE2DB] flex items-center justify-between text-[11px] text-[#68736D] font-mono">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-[#B59A70]" />
              Secure Cryptographic Session
            </span>
            <span>AES-256 GCM</span>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center text-xs text-[#68736D] space-y-1">
          <p>© {new Date().getFullYear()} PROVENTA Real Estate Intelligence. All rights reserved.</p>
          <p className="text-[10px] text-[#68736D] font-mono">
            Authorized Administration Console
          </p>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F7F7F2] flex items-center justify-center text-xs font-mono text-[#173C32]">Loading Secure Portal...</div>}>
      <AdminLoginForm />
    </Suspense>
  );
}


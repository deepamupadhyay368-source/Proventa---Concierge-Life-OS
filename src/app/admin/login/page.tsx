'use client';

import React, { useState, Suspense } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, Mail, AlertCircle, ArrowRight, KeyRound, Sparkles } from 'lucide-react';
import { InstitutionalAuthShell } from '@/components/auth/InstitutionalAuthShell';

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
    <InstitutionalAuthShell
      mode="admin"
      eyebrow="Root Authentication Gateway"
      headline="Intelligence Operations & Human Review Governance."
      subline="Authenticate to govern live public data connectors, inspect evidence packages, moderate property records, and audit AVM readiness."
      cardTitle="PROVENTA"
      cardSubtitle="Founder & Operations Console — only authorized Super Admin, Admin, or Support roles may proceed."
    >
      <div className="space-y-5">
        {error && (
          <div className="p-3.5 rounded-[4px] bg-[#B44343]/10 border border-[#B44343]/30 text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
            <div className="flex-1 leading-relaxed">{error}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-mono text-[#F4EFE6] tracking-wide uppercase font-semibold">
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
                className="w-full h-10 bg-[#111722] border border-[#1E2736] rounded-[3px] px-4 py-2.5 pl-10 text-xs text-[#F4EFE6] placeholder-[#68736D]/70 focus:outline-none focus:border-[#C8A96E] font-mono"
              />
              <Mail className="w-4 h-4 text-[#C4BCB0] absolute left-3.5 top-3" />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-mono text-[#F4EFE6] tracking-wide uppercase font-semibold">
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
                className="w-full h-10 bg-[#111722] border border-[#1E2736] rounded-[3px] px-4 py-2.5 pl-10 text-xs text-[#F4EFE6] placeholder-[#68736D]/70 focus:outline-none focus:border-[#C8A96E] font-mono"
              />
              <Lock className="w-4 h-4 text-[#C4BCB0] absolute left-3.5 top-3" />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-mono text-[#C4BCB0] tracking-wide uppercase font-medium">
                Authentication Key <span className="text-[10px] text-[#C4BCB0] normal-case">(if configured)</span>
              </label>
            </div>
            <div className="relative">
              <input
                type="password"
                value={authenticationKey}
                onChange={(e) => setAuthenticationKey(e.target.value)}
                placeholder="Optional authentication key"
                autoComplete="off"
                className="w-full h-10 bg-[#111722] border border-[#1E2736] rounded-[3px] px-4 py-2.5 pl-10 text-xs text-[#F4EFE6] placeholder-[#68736D]/70 focus:outline-none focus:border-[#C8A96E] font-mono"
              />
              <KeyRound className="w-4 h-4 text-[#C8A96E] absolute left-3.5 top-3" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 mt-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] font-semibold px-4 rounded-[3px] text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Verifying Session...</span>
              </>
            ) : (
              <>
                <span>Authenticate Session</span>
                <ArrowRight className="w-4 h-4 text-[#C8A96E]" />
              </>
            )}
          </button>
        </form>

        <div className="pt-4 border-t border-[#1E2736] flex items-center justify-between text-[11px] text-[#C4BCB0] font-mono">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[#C8A96E]" />
            Secure Cryptographic Session
          </span>
          <span>AES-256 GCM</span>
        </div>
      </div>
    </InstitutionalAuthShell>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0A0E14] flex items-center justify-center text-xs font-mono text-[#C8A96E]">Loading Secure Portal...</div>}>
      <AdminLoginForm />
    </Suspense>
  );
}


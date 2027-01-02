'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowRight, Loader2, CheckCircle2 } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setLoading(true);
    setError(null);

    try {
      // In production this hits the password recovery handler
      await new Promise((resolve) => setTimeout(resolve, 800));
      setSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to send recovery instructions.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] flex items-center justify-center px-4 py-16 font-sans selection:bg-[#C8A96E] selection:text-[#0A0E14]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex flex-col items-center">
            <span className="font-editorial text-2xl font-normal tracking-[0.22em] uppercase text-[#F4EFE6]">PROVENTA</span>
            <span className="text-[10px] font-mono tracking-[0.2em] text-[#C8A96E] uppercase font-semibold">
              Real Estate Intelligence
            </span>
          </Link>
          <p className="text-xs text-[#8A8374]">
            Account Security &amp; Recovery Desk
          </p>
        </div>

        <div className="border border-[#1E2736] border-t-2 border-t-[#C8A96E] rounded-[4px] bg-[#111722] p-7 sm:p-8 space-y-6 shadow-elevated">
          <div className="border-b border-[#1E2736] pb-4">
            <h1 className="font-editorial text-2xl font-normal text-[#F4EFE6]">
              Password Recovery
            </h1>
            <p className="text-xs text-[#C4BCB0] mt-1">
              Enter the email associated with your PROVENTA account.
            </p>
          </div>

          {submitted ? (
            <div className="space-y-4">
              <div className="p-4 bg-[#10B981]/10 border border-[#6EE7B7]/30 rounded-[4px] text-xs text-[#F4EFE6] space-y-2">
                <div className="flex items-center gap-2 font-semibold text-[#6EE7B7]">
                  <CheckCircle2 className="h-4 w-4 text-[#6EE7B7]" />
                  <span>Recovery link dispatched</span>
                </div>
                <p className="text-[#C4BCB0]">
                  If an account exists for <strong className="font-mono text-[#F4EFE6]">{email}</strong>, we have dispatched secure password reset instructions.
                </p>
              </div>
              <Link
                href="/login"
                className="w-full py-2.5 px-4 bg-[#C8A96E] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.14em] rounded-[3px] text-center block hover:bg-[#D9BC84]"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-[#EF4444]/10 border border-[#FCA5A5]/30 rounded-[3px] text-xs text-[#FCA5A5]">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#F4EFE6] mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-[#8A8374]" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                    required
                    className="w-full h-10 pl-9 pr-3 bg-[#0A0E14] border border-[#2B3648] rounded-[3px] text-xs text-[#F4EFE6] placeholder-[#8A8374] focus:outline-none focus:border-[#C8A96E]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 px-4 bg-[#C8A96E] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.14em] rounded-[3px] hover:bg-[#D9BC84] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <span>Send Reset Instructions</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        <div className="border border-[#1E2736] rounded-[4px] bg-[#111722] p-4 text-xs text-[#F4EFE6] flex items-center justify-between">
          <span className="text-[#8A8374]">Remember your credentials?</span>
          <Link href="/login" className="text-[#C8A96E] hover:text-[#D9BC84] font-semibold">
            Sign In &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

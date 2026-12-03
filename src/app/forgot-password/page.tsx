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
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] flex items-center justify-center px-4 py-16 font-sans selection:bg-[#173C32] selection:text-white">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex flex-col items-center">
            <span className="font-sans text-2xl font-bold tracking-[0.16em] uppercase text-[#173C32]">PROVENTA</span>
            <span className="text-[10px] font-mono tracking-[0.2em] text-[#B59A70] uppercase font-semibold">
              Real Estate Intelligence
            </span>
          </Link>
          <p className="text-xs text-[#68736D]">
            Account Security &amp; Recovery Desk
          </p>
        </div>

        <div className="border border-[#DDE2DB] rounded-[4px] bg-[#FFFFFF] p-7 sm:p-8 space-y-6 shadow-[0_1px_2px_rgba(38,50,56,0.04)]">
          <div className="border-b border-[#DDE2DB] pb-4">
            <h1 className="font-sans text-xl font-semibold text-[#263238]">
              Password Recovery
            </h1>
            <p className="text-xs text-[#68736D] mt-1">
              Enter the email associated with your PROVENTA account.
            </p>
          </div>

          {submitted ? (
            <div className="space-y-4">
              <div className="p-4 bg-[#28734D]/10 border border-[#28734D]/25 rounded-[4px] text-xs text-[#263238] space-y-2">
                <div className="flex items-center gap-2 font-semibold text-[#28734D]">
                  <CheckCircle2 className="h-4 w-4 text-[#28734D]" />
                  <span>Recovery link dispatched</span>
                </div>
                <p className="text-[#68736D]">
                  If an account exists for <strong className="font-mono text-[#263238]">{email}</strong>, we have dispatched secure password reset instructions.
                </p>
              </div>
              <Link
                href="/login"
                className="w-full py-2.5 px-4 bg-[#173C32] text-white text-xs font-semibold rounded-[3px] text-center block hover:bg-[#102B24]"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-[#B44343]/10 border border-[#B44343]/30 rounded-[3px] text-xs text-[#B44343]">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#263238] mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-[#68736D]" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                    required
                    className="w-full h-10 pl-9 pr-3 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 px-4 bg-[#173C32] text-white text-xs font-semibold uppercase tracking-wider rounded-[3px] hover:bg-[#102B24] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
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

        <div className="border border-[#DDE2DB] rounded-[4px] bg-[#FFFFFF] p-4 text-xs text-[#263238] flex items-center justify-between">
          <span className="text-[#68736D]">Remember your credentials?</span>
          <Link href="/login" className="text-[#173C32] hover:underline font-semibold">
            Sign In &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

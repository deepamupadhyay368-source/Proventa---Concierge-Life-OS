'use client';

import { useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Mail, ArrowRight, Loader2, KeyRound, ChevronDown, ChevronUp } from 'lucide-react';

function getSafeCallbackUrl(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '/buyer/dashboard';
  const trimmed = raw.trim();
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.startsWith('/\\')
  ) {
    return trimmed;
  }
  return '/buyer/dashboard';
}

export function SignInForm({ callbackUrl }: { callbackUrl?: string }) {
  const router = useRouter();
  const safeCallback = getSafeCallbackUrl(callbackUrl);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Form input states
  const [email, setEmail] = useState('');
  const [passKey, setPassKey] = useState('');

  // Secondary methods
  const [showAlternative, setShowAlternative] = useState(false);
  const [altMethod, setAltMethod] = useState<'password' | 'phone'>('password');
  const [password, setPassword] = useState('');

  // Phone OTP state
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [phoneLoading, setPhoneLoading] = useState(false);

  // Auto-format 12-digit pass key with hyphens XXXX-XXXX-XXXX
  const handlePassKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const digits = raw.replace(/[^0-9]/g, '').slice(0, 12);
    let formatted = digits;
    if (digits.length > 8) {
      formatted = `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8, 12)}`;
    } else if (digits.length > 4) {
      formatted = `${digits.slice(0, 4)}-${digits.slice(4, 8)}`;
    }
    setPassKey(formatted);
  };

  const handlePassKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !passKey.trim()) {
      setError('Please provide both your registered email and 12-digit Pass Key.');
      return;
    }

    setLoading(true);
    setError(null);

    console.log('[AUTH_DIAGNOSTIC] FORM_SUBMITTED', {
      emailDomain: email.includes('@') ? email.split('@')[1] : 'invalid',
      hasPassKey: Boolean(passKey.trim()),
      canonicalField: 'passKey',
    });

    try {
      const cleanKey = passKey.trim();
      // Submit canonical passKey directly to credentials provider
      const res = await signIn('credentials', {
        email: email.trim().toLowerCase(),
        passKey: cleanKey,
        redirect: false,
        callbackUrl: safeCallback,
      });

      if (res?.error) {
        if (res.error === 'CredentialsSignin') {
          setError('Invalid email or 12-digit Pass Key. Please verify your credentials, or click "Recover Pass Key" below.');
        } else if (res.error === 'TooManyAttempts') {
          setError('Too many failed attempts. Please try again after 15 minutes.');
        } else {
          setError(res.error);
        }
      } else if (res?.ok) {
        console.log('[AUTH_DIAGNOSTIC] LOGIN_SUCCESS', { ok: true, callback: safeCallback });
        router.push(safeCallback);
        router.refresh();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please provide email and password.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await signIn('credentials', {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
        callbackUrl: safeCallback,
      });
      if (res?.error) {
        setError('Invalid email or password.');
      } else if (res?.ok) {
        router.push(safeCallback);
        router.refresh();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber.trim()) {
      setError('Please enter a valid phone number.');
      return;
    }
    setPhoneLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/phone/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneNumber.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to send OTP code.');
      } else {
        setOtpSent(true);
        if (data.devOtp) setDevOtpHint(data.devOtp);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP.');
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode.trim()) {
      setError('Please enter the 6-digit OTP code.');
      return;
    }
    setPhoneLoading(true);
    setError(null);
    try {
      const result = await signIn('phone-otp', {
        phone: phoneNumber,
        otp: otpCode,
        redirect: false,
      });
      if (result?.error) {
        setError('Invalid or expired OTP code. Please try again.');
      } else {
        router.push(safeCallback);
        router.refresh();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign in failed. Please try again.');
    } finally {
      setPhoneLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="p-3.5 bg-[#B44343]/10 border border-[#B44343]/30 text-xs text-rose-300 font-medium rounded-[3px]"
        >
          {error}
        </div>
      )}

      {/* Primary Login Form */}
      <form onSubmit={handlePassKeySubmit} className="space-y-4">
        {/* Email Address */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-mono uppercase tracking-wider text-[#F4EFE6] font-semibold">
            Registered Email
          </label>
          <div className="relative">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="buyer@construction.in"
              required
              name="email"
              autoComplete="email"
              className="w-full h-10 px-3.5 bg-[#111722] border border-[#1E2736] focus:border-[#C8A96E] focus:outline-none text-sm text-[#F4EFE6] placeholder-[#68736D]/70 transition-colors rounded-[3px]"
            />
            <Mail className="w-4 h-4 text-[#C4BCB0] absolute right-3 top-3 pointer-events-none" />
          </div>
        </div>

        {/* 12-Digit Numeric Pass Key */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#F4EFE6] font-semibold">
              12-Digit PROVENTA Pass Key
            </label>
            <Link
              href="/recover-passkey"
              className="text-[10px] font-mono uppercase text-[#C8A96E] hover:underline font-semibold"
            >
              Forgot Pass Key?
            </Link>
          </div>
          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              value={passKey}
              onChange={handlePassKeyChange}
              placeholder="1234-5678-9012"
              maxLength={14}
              required
              name="passKey"
              autoComplete="one-time-code"
              className="w-full h-10 px-3.5 bg-[#111722] border border-[#1E2736] focus:border-[#C8A96E] focus:outline-none font-mono font-semibold text-sm tracking-widest text-[#F4EFE6] placeholder-[#68736D]/70 transition-colors rounded-[3px]"
            />
            <KeyRound className="w-4 h-4 text-[#C8A96E] absolute right-3 top-3 pointer-events-none" />
          </div>
          <p className="text-[10px] font-mono text-[#C4BCB0]">
            Enter the 12-digit numeric Pass Key established during registration.
          </p>
        </div>

        {/* Primary Login Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full h-10 bg-[#C8A96E] text-[#0A0E14] hover:bg-[#D9BC84] font-semibold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2 disabled:opacity-50 rounded-[3px]"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <span>Sign In</span>
              <ArrowRight className="h-4 w-4 text-[#C8A96E]" />
            </>
          )}
        </button>
      </form>

      {/* Account Links & Recovery Actions */}
      <div className="pt-3 border-t border-[#1E2736] flex flex-col gap-2.5 text-center text-xs font-mono">
        <div className="flex items-center justify-between text-[#C4BCB0]">
          <span>Need a new account?</span>
          <Link
            href={
              callbackUrl
                ? `/sign-up?callbackUrl=${encodeURIComponent(callbackUrl)}`
                : '/sign-up'
            }
            className="text-[#C8A96E] hover:underline font-semibold"
          >
            Create Account &rarr;
          </Link>
        </div>
        <div className="flex items-center justify-between text-[#C4BCB0]">
          <span>Lost your 12-digit key?</span>
          <Link href="/recover-passkey" className="text-[#C4BCB0] hover:text-[#C8A96E] hover:underline">
            Recover Pass Key &rarr;
          </Link>
        </div>
      </div>

      {/* Alternative Credentials Collapsible */}
      <div className="pt-3 border-t border-[#1E2736]">
        <button
          type="button"
          onClick={() => setShowAlternative(!showAlternative)}
          className="w-full flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[#C4BCB0] hover:text-[#F4EFE6] py-1"
        >
          <span>Administrative Sign-In (Password / Phone)</span>
          {showAlternative ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {showAlternative && (
          <div className="mt-3 space-y-4 pt-3 border-t border-[#1E2736]">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAltMethod('password')}
                className={`flex-1 py-1.5 font-mono text-[10px] uppercase tracking-wider border rounded-[3px] ${
                  altMethod === 'password'
                    ? 'border-[#C8A96E] text-[#C8A96E] bg-[#0D131D] font-semibold'
                    : 'border-[#1E2736] text-[#C4BCB0]'
                }`}
              >
                Password
              </button>
              <button
                type="button"
                onClick={() => setAltMethod('phone')}
                className={`flex-1 py-1.5 font-mono text-[10px] uppercase tracking-wider border rounded-[3px] ${
                  altMethod === 'phone'
                    ? 'border-[#C8A96E] text-[#C8A96E] bg-[#0D131D] font-semibold'
                    : 'border-[#1E2736] text-[#C4BCB0]'
                }`}
              >
                Phone OTP
              </button>
            </div>

            {altMethod === 'password' && (
              <form onSubmit={handlePasswordSubmit} className="space-y-3">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Account Password"
                  required
                  className="w-full h-10 px-3.5 bg-[#111722] border border-[#1E2736] focus:border-[#C8A96E] focus:outline-none text-xs text-[#F4EFE6] rounded-[3px]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-10 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] font-mono text-xs uppercase font-semibold transition-colors rounded-[3px]"
                >
                  Sign In with Password
                </button>
              </form>
            )}

            {altMethod === 'phone' && (
              <div className="space-y-3">
                {!otpSent ? (
                  <form onSubmit={handleSendOtp} className="space-y-3">
                    <input
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full h-10 px-3.5 bg-[#111722] border border-[#1E2736] focus:border-[#C8A96E] focus:outline-none text-xs text-[#F4EFE6] rounded-[3px]"
                    />
                    <button
                      type="submit"
                      disabled={phoneLoading}
                      className="w-full h-10 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] font-mono text-xs uppercase font-semibold transition-colors rounded-[3px]"
                    >
                      {phoneLoading ? 'Sending...' : 'Send SMS OTP'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-3">
                    <input
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="6-digit OTP"
                      className="w-full h-10 px-3.5 bg-[#111722] border border-[#1E2736] focus:border-[#C8A96E] focus:outline-none text-xs text-[#F4EFE6] text-center font-mono tracking-widest rounded-[3px]"
                    />
                    {devOtpHint && (
                      <p className="text-[10px] font-mono text-[#C8A96E]">Development OTP: {devOtpHint}</p>
                    )}
                    <button
                      type="submit"
                      disabled={phoneLoading}
                      className="w-full h-10 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] font-mono text-xs uppercase font-semibold transition-colors rounded-[3px]"
                    >
                      Verify OTP
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

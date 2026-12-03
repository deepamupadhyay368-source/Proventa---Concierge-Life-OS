'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Lock,
  Mail,
  User,
  Phone,
  Building,
  MapPin,
  BadgePercent,
  Key,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';

function ConciergeSignUpForm() {
  const router = useRouter();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    authenticationKey: '',
    confirmAuthenticationKey: '',
    employeeId: '',
    role: 'CONCIERGE',
    department: 'National Concierge Desk',
    city: 'Ahmedabad',
    inviteCode: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (formData.authenticationKey.length < 8) {
      setError('Authentication Key must be at least 8 characters long.');
      return;
    }

    if (formData.authenticationKey !== formData.confirmAuthenticationKey) {
      setError('Authentication Keys do not match.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/concierge/auth/sign-up', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || 'Registration failed. Please check your inputs.');
        setLoading(false);
        return;
      }

      setSuccessMessage(data.message);
      if (data.status === 'ACTIVE') {
        setTimeout(() => {
          router.push('/concierge/sign-in');
        }, 2000);
      }
    } catch (err: any) {
      setError('Network error during registration. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-xl space-y-6">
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
        <h1 className="text-lg font-semibold text-[#263238]">
          Employee First-Time Registration
        </h1>
        <p className="text-xs text-[#68736D] max-w-sm mx-auto">
          Create your verified Operations employee credentials for the PROVENTA workstation.
        </p>
      </div>

      {/* Success Banner */}
      {successMessage && (
        <div className="p-4 bg-[#28734D]/10 border border-[#28734D]/25 rounded-[4px] flex items-start gap-3 text-xs text-[#263238]">
          <CheckCircle2 className="h-4 w-4 text-[#28734D] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-[#28734D]">Registration Received</div>
            <div className="leading-relaxed text-[#68736D]">{successMessage}</div>
            <div className="pt-2">
              <Link
                href="/concierge/sign-in"
                className="inline-flex items-center gap-1 font-semibold text-[#173C32] underline"
              >
                Proceed to Sign In <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="p-3.5 bg-[#B44343]/10 border border-[#B44343]/30 rounded-[4px] flex items-start gap-3 text-xs text-[#B44343]">
          <AlertCircle className="h-4 w-4 text-[#B44343] shrink-0 mt-0.5" />
          <div className="leading-relaxed">{error}</div>
        </div>
      )}

      {/* Form */}
      {!successMessage && (
        <div className="bg-[#FFFFFF] border border-[#DDE2DB] rounded-[4px] p-6 md:p-8 shadow-[0_1px_2px_rgba(38,50,56,0.04)] space-y-6">
          <form onSubmit={handleSignUp} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-medium text-[#263238] mb-1.5">
                  Full Legal / Display Name *
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                  <input
                    type="text"
                    required
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Deepam Upadhyay"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32]"
                  />
                </div>
              </div>

              {/* Work Email */}
              <div>
                <label className="block text-xs font-medium text-[#263238] mb-1.5">
                  Work Email *
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                  <input
                    type="email"
                    required
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="operator@proventa.in"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32] font-mono"
                  />
                </div>
              </div>

              {/* Mobile Phone */}
              <div>
                <label className="block text-xs font-medium text-[#263238] mb-1.5">
                  Mobile Number
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="+91 98765 43210"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32] font-mono"
                  />
                </div>
              </div>

              {/* Employee ID / Staff Code */}
              <div>
                <label className="block text-xs font-medium text-[#263238] mb-1.5">
                  Staff ID / Employee Code
                </label>
                <div className="relative">
                  <Building className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                  <input
                    type="text"
                    name="employeeId"
                    value={formData.employeeId}
                    onChange={handleChange}
                    placeholder="PV-CON-001"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32] font-mono"
                  />
                </div>
              </div>

              {/* Operational Role */}
              <div>
                <label className="block text-xs font-medium text-[#263238] mb-1.5">
                  Requested Role *
                </label>
                <select
                  name="role"
                  value={formData.role}
                  onChange={handleChange}
                  className="w-full h-10 px-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] focus:outline-none focus:border-[#173C32]"
                >
                  <option value="CONCIERGE">Operations Analyst (General)</option>
                  <option value="SENIOR_CONCIERGE">Senior Analyst (Advisory Desk)</option>
                </select>
              </div>

              {/* Operational City */}
              <div>
                <label className="block text-xs font-medium text-[#263238] mb-1.5">
                  City / Operations Hub *
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                  <input
                    type="text"
                    name="city"
                    value={formData.city}
                    onChange={handleChange}
                    placeholder="Ahmedabad"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32]"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-medium text-[#263238] mb-1.5">
                  Password (min 8 characters) *
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                  <input
                    type="password"
                    required
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••••••"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32]"
                  />
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-xs font-medium text-[#263238] mb-1.5">
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                  <input
                    type="password"
                    required
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    placeholder="••••••••••••"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32]"
                  />
                </div>
              </div>

              {/* Proventa Authentication Key */}
              <div>
                <label className="block text-xs font-medium text-[#173C32] mb-1.5">
                  PROVENTA Authentication Key (min 8 chars) *
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B59A70]" />
                  <input
                    type="password"
                    required
                    name="authenticationKey"
                    value={formData.authenticationKey}
                    onChange={handleChange}
                    placeholder="Create private key"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32]"
                  />
                </div>
              </div>

              {/* Confirm Authentication Key */}
              <div>
                <label className="block text-xs font-medium text-[#173C32] mb-1.5">
                  Confirm Authentication Key *
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B59A70]" />
                  <input
                    type="password"
                    required
                    name="confirmAuthenticationKey"
                    value={formData.confirmAuthenticationKey}
                    onChange={handleChange}
                    placeholder="Re-enter private key"
                    className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32]"
                  />
                </div>
              </div>
            </div>

            <div className="p-3 bg-[#EEF0EA] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] leading-relaxed">
              <strong className="text-[#173C32]">Security Notice:</strong> Never share your Authentication Key with anyone. It is required for every Operations Workspace access session.
            </div>

            {/* Invitation / Authorization Code (Optional) */}
            <div className="pt-2">
              <label className="block text-xs font-medium text-[#263238] mb-1.5">
                Staff Invitation Code (Optional for Instant Activation)
              </label>
              <div className="relative">
                <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                <input
                  type="text"
                  name="inviteCode"
                  value={formData.inviteCode}
                  onChange={handleChange}
                  placeholder="Enter staff invitation token if provided by manager"
                  className="w-full h-10 pl-10 pr-3.5 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-xs text-[#263238] placeholder-[#68736D]/70 focus:outline-none focus:border-[#173C32] font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 px-4 bg-[#173C32] hover:bg-[#102B24] text-white font-semibold text-xs uppercase tracking-wider rounded-[3px] flex items-center justify-center gap-2 transition-colors disabled:opacity-50 mt-4 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Registering Employee Account...</span>
                </>
              ) : (
                <>
                  <span>Create Operations Account</span>
                  <ArrowRight className="h-4 w-4 text-[#B59A70]" />
                </>
              )}
            </button>
          </form>

          {/* Already have account */}
          <div className="pt-4 border-t border-[#DDE2DB] text-center text-xs text-[#68736D]">
            Already registered as an employee?{' '}
            <Link
              href="/concierge/sign-in"
              className="text-[#173C32] hover:underline font-semibold"
            >
              Sign In to Operations Desk
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ConciergeSignUpPage() {
  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] flex flex-col justify-center items-center px-4 py-12 selection:bg-[#173C32] selection:text-white">
      <Suspense
        fallback={
          <div className="flex items-center gap-2 text-xs text-[#173C32]">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Loading Employee Registration...</span>
          </div>
        }
      >
        <ConciergeSignUpForm />
      </Suspense>
    </div>
  );
}

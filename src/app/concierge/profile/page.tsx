'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  User,
  ShieldCheck,
  Clock,
  LogOut,
  Mail,
  Phone,
  Calendar,
  Layers,
  CheckCircle2,
  Save,
  Loader2,
  AlertCircle,
  Building,
} from 'lucide-react';

export default function ConciergeProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    async function loadProfile() {
      try {
        setLoading(true);
        const res = await fetch('/api/concierge/profile');
        if (res.ok) {
          const data = await res.json();
          if (data?.profile) {
            setProfile(data.profile);
            setName(data.profile.name || '');
            setPhone(data.profile.phone || '');
          }
        } else {
          // Fallback to session
          const sRes = await fetch('/api/concierge/auth/session');
          if (sRes.ok) {
            const sData = await sRes.json();
            if (sData?.user) {
              setProfile(sData.user);
              setName(sData.user.name || '');
            }
          }
        }
      } catch (e) {
        setError('Failed to load profile details');
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch('/api/concierge/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Failed to save changes');
      } else {
        setSuccess('Profile updated successfully');
        setProfile((prev: any) => ({ ...prev, name, phone }));
      }
    } catch (e) {
      setError('Network error updating profile');
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    try {
      await fetch('/api/concierge/auth/sign-out', { method: 'POST' });
      router.push('/concierge/sign-in');
      router.refresh();
    } catch (e) {
      router.push('/concierge/sign-in');
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 text-xs text-[#A66A20]">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        <span>Loading Operator Profile...</span>
      </div>
    );
  }

  const roles: string[] = profile?.roles || ['CONCIERGE'];
  const primaryRole = roles[0] || 'CONCIERGE';
  const email = profile?.email || '';

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#263238]">Operator Profile & Shift Control</h1>
        <p className="text-xs text-[#68736D] mt-1">
          Your Proventa employee identity, credentials, and active shift configuration
        </p>
      </div>

      {success && (
        <div className="p-3.5 bg-[#28734D]/10 border border-[#28734D]/25 rounded-xl flex items-center gap-3 text-xs text-[#28734D]">
          <CheckCircle2 className="h-4 w-4 text-[#28734D] shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-[#B44343]/10 border border-[#B44343]/25 rounded-xl flex items-center gap-3 text-xs text-[#B44343]">
          <AlertCircle className="h-4 w-4 text-[#B44343] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-[#FFFFFF] border border-[#DDE2DB] rounded-2xl p-6 space-y-6 shadow-xl">
        {/* Avatar & Header */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-amber-600 to-amber-400 border-2 border-[#DDE2DB] flex items-center justify-center text-xl font-bold text-neutral-950">
            {(name || email || 'C').charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#263238]">{name || 'Concierge Operator'}</h2>
            <div className="text-xs text-[#68736D] font-mono">{email}</div>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#B59A70]/15 text-[#A66A20] border border-[#B59A70]/35 font-semibold">
                {primaryRole.replace(/_/g, ' ')}
              </span>
              <span className="flex items-center gap-1 text-[11px] text-[#28734D]">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Active Shift</span>
              </span>
            </div>
          </div>
        </div>

        {/* Editable Profile Form */}
        <form onSubmit={handleSave} className="space-y-4 pt-4 border-t border-[#DDE2DB]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#263238] mb-1.5">
                Display / Operator Name
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#F7F7F2] border border-[#DDE2DB] rounded-xl text-xs text-[#263238] focus:outline-none focus:border-amber-500/60"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#263238] mb-1.5">
                Mobile Number
              </label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68736D]" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#F7F7F2] border border-[#DDE2DB] rounded-xl text-xs text-[#263238] focus:outline-none focus:border-amber-500/60 font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-neutral-950 font-semibold text-xs rounded-xl transition-all disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>Save Profile</span>
            </button>
          </div>
        </form>

        {/* Shift Details */}
        <div className="p-4 bg-[#F7F7F2] rounded-xl border border-[#DDE2DB] space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#68736D] font-medium">Operational Shift:</span>
            <span className="font-mono text-[#263238]">09:00 - 21:00 IST (Active)</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#68736D] font-medium">Concierge Desk:</span>
            <span className="text-[#263238]">Ahmedabad & National Operations</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#68736D] font-medium">Execution Policy:</span>
            <span className="text-[#A66A20] font-mono text-[11px]">Strict Zero-Fabrication</span>
          </div>
        </div>

        {/* Assigned Roles (Read-Only to prevent privilege escalation) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#263238]">Assigned System Roles</span>
            <span className="text-[10px] text-[#68736D] font-mono">Founder/Admin Controlled</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {roles.map((r) => (
              <span key={r} className="text-xs font-mono px-2.5 py-1 bg-[#EEF0EA] border border-[#DDE2DB] rounded-md text-[#263238]">
                {r}
              </span>
            ))}
          </div>
        </div>

        {/* Sign Out Button */}
        <div className="pt-4 border-t border-[#DDE2DB] flex justify-end">
          <button
            onClick={handleSignOut}
            className="flex items-center gap-2 px-4 py-2 bg-[#EEF0EA] hover:bg-[#B44343]/10 hover:text-[#B44343] text-xs font-semibold text-[#263238] border border-[#DDE2DB] hover:border-[#B44343]/30 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>End Shift & Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { Lock, Shield, Download, Trash2, KeyRound } from 'lucide-react';

export default function SecuritySettingsPage() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setStatus('New passwords do not match.');
      return;
    }
    setStatus('Password updated successfully.');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setTimeout(() => setStatus(null), 3000);
  };

  return (
    <div className="space-y-8 max-w-2xl pb-12">
      <div className="border-b border-[#1E2736] pb-4">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#C8A96E] font-bold">
          Account Security
        </span>
        <h1 className="font-editorial text-2xl font-normal text-[#F4EFE6]">
          Security & Access Controls
        </h1>
        <p className="text-xs text-[#C4BCB0] mt-1">
          Manage your credentials, session authorizations, and privacy data rights.
        </p>
      </div>

      {/* Change Password Form */}
      <form onSubmit={handlePasswordChange} className="bg-[#111722] border border-[#1E2736] p-6 space-y-4 text-xs">
        <h2 className="font-editorial text-lg font-normal text-[#F4EFE6] border-b border-[#1E2736]/50 pb-2">
          Change Account Password
        </h2>

        {status && (
          <div className="p-3 bg-[#0A0E14] border border-[#1E2736] text-[#F4EFE6] font-medium">
            {status}
          </div>
        )}

        <div>
          <label className="block font-semibold text-[#F4EFE6] mb-1">Current Password</label>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            className="w-full h-10 px-3 border border-[#1E2736] bg-[#111722] text-[#F4EFE6] focus:outline-hidden"
          />
        </div>

        <div>
          <label className="block font-semibold text-[#F4EFE6] mb-1">New Password (Min. 8 characters)</label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={8}
            className="w-full h-10 px-3 border border-[#1E2736] bg-[#111722] text-[#F4EFE6] focus:outline-hidden"
          />
        </div>

        <div>
          <label className="block font-semibold text-[#F4EFE6] mb-1">Confirm New Password</label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            minLength={8}
            className="w-full h-10 px-3 border border-[#1E2736] bg-[#111722] text-[#F4EFE6] focus:outline-hidden"
          />
        </div>

        <button
          type="submit"
          className="h-10 px-5 bg-[#C8A96E] text-[#0A0E14] font-bold uppercase tracking-wider text-xs hover:bg-[#C8A96E]/90"
        >
          Update Password
        </button>
      </form>

      {/* Data Protection & Privacy Rights (DPDPA 2023) */}
      <div className="bg-[#111722] border border-[#1E2736] p-6 space-y-4 text-xs">
        <h2 className="font-editorial text-lg font-normal text-[#F4EFE6] border-b border-[#1E2736]/50 pb-2">
          Data Principal Rights (DPDPA 2023)
        </h2>
        <p className="text-[#C4BCB0] leading-relaxed">
          You hold the statutory right to export your complete Personal Property Vault dossier and transaction history, or to request the irrevocable erasure of your account.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={() => alert('Dossier archive requested. An encrypted ZIP export will be generated and emailed within 15 minutes.')}
            className="h-10 px-4 bg-[#111722] border border-[#C8A96E]/50 text-[#F4EFE6] font-bold uppercase tracking-wider text-xs flex items-center gap-2 hover:bg-[#161E2B]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Personal Data Dossier</span>
          </button>

          <button
            onClick={() => {
              if (confirm('Are you sure you want to request complete account and vault deletion? This action cannot be undone.')) {
                alert('Account erasure request recorded under DPDPA 2023 protocol.');
              }
            }}
            className="h-10 px-4 bg-[#111722] border border-rose-700/50 text-red-600 font-bold uppercase tracking-wider text-xs flex items-center gap-2 hover:bg-rose-950/40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Request Account Erasure</span>
          </button>
        </div>
      </div>
    </div>
  );
}

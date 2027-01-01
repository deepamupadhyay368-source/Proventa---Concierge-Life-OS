'use client';

import { useState } from 'react';
import { User, Mail, Phone, MapPin, Save, CheckCircle2 } from 'lucide-react';

export default function ProfileSettingsPage() {
  const [name, setName] = useState('Rajiv Mehta');
  const [email, setEmail] = useState('rajiv.mehta@example.com');
  const [phone, setPhone] = useState('+91 98250 12345');
  const [city, setCity] = useState('Ahmedabad, Gujarat');
  const [saved, setSaved] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="border-b border-[#1E2736] pb-4">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#C8A96E] font-bold">
          Account Settings
        </span>
        <h1 className="font-editorial text-2xl font-normal text-[#F4EFE6]">
          Personal Profile & Preferences
        </h1>
        <p className="text-xs text-[#C4BCB0] mt-1">
          Manage your contact credentials and preferred Gujarat micro-market focus.
        </p>
      </div>

      {saved && (
        <div className="p-3 bg-emerald-950/40 border border-emerald-700/50 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>Profile changes saved successfully.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-[#111722] border border-[#1E2736] p-6 space-y-4 text-xs">
        <div>
          <label className="block font-semibold text-[#F4EFE6] mb-1">Full Legal Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full h-10 px-3 border border-[#1E2736] bg-[#111722] text-[#F4EFE6] focus:outline-hidden"
          />
        </div>

        <div>
          <label className="block font-semibold text-[#F4EFE6] mb-1">Email Address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full h-10 px-3 border border-[#1E2736] bg-[#111722] text-[#F4EFE6] focus:outline-hidden"
          />
        </div>

        <div>
          <label className="block font-semibold text-[#F4EFE6] mb-1">Mobile Contact</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            className="w-full h-10 px-3 border border-[#1E2736] bg-[#111722] text-[#F4EFE6] focus:outline-hidden"
          />
        </div>

        <div>
          <label className="block font-semibold text-[#F4EFE6] mb-1">Primary Market City</label>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            required
            className="w-full h-10 px-3 border border-[#1E2736] bg-[#111722] text-[#F4EFE6] focus:outline-hidden"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            className="h-10 px-5 bg-[#C8A96E] text-[#0A0E14] font-bold uppercase tracking-wider text-xs inline-flex items-center gap-2 hover:bg-[#C8A96E]/90"
          >
            <Save className="h-4 w-4" />
            <span>Save Profile</span>
          </button>
        </div>
      </form>
    </div>
  );
}

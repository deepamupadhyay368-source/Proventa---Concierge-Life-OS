'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Calendar, 
  Clock, 
  MapPin, 
  CheckCircle2, 
  Save, 
  ShieldCheck, 
  Sparkles,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';
import { AHMEDABAD_LOCALITIES } from '@/lib/home/constants';

export default function PartnerAvailabilityPage() {
  const [schedule, setSchedule] = useState({
    monday: { morning: true, afternoon: true, evening: false },
    tuesday: { morning: true, afternoon: true, evening: false },
    wednesday: { morning: true, afternoon: true, evening: false },
    thursday: { morning: true, afternoon: true, evening: false },
    friday: { morning: true, afternoon: true, evening: false },
    saturday: { morning: true, afternoon: true, evening: true },
    sunday: { morning: false, afternoon: false, evening: false },
  });

  const [selectedLocalities, setSelectedLocalities] = useState<string[]>([
    'Bopal',
    'South Bopal',
    'Satellite',
    'Prahlad Nagar'
  ]);

  const [radiusKm, setRadiusKm] = useState('6');
  const [onCallEmergency, setOnCallEmergency] = useState(true);
  const [saved, setSaved] = useState(false);

  const toggleSlot = (day: keyof typeof schedule, slot: 'morning' | 'afternoon' | 'evening') => {
    setSchedule(prev => ({
      ...prev,
      [day]: {
        ...prev[day],
        [slot]: !prev[day][slot]
      }
    }));
  };

  const toggleLocality = (locName: string) => {
    if (selectedLocalities.includes(locName)) {
      if (selectedLocalities.length > 1) {
        setSelectedLocalities(selectedLocalities.filter(l => l !== locName));
      }
    } else {
      setSelectedLocalities([...selectedLocalities, locName]);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const days = [
    { key: 'monday', label: 'Monday' },
    { key: 'tuesday', label: 'Tuesday' },
    { key: 'wednesday', label: 'Wednesday' },
    { key: 'thursday', label: 'Thursday' },
    { key: 'friday', label: 'Friday' },
    { key: 'saturday', label: 'Saturday' },
    { key: 'sunday', label: 'Sunday (Rest Day)' },
  ] as const;

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="border-b border-[#1E2736] pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase font-bold tracking-wider text-[#C8A96E]">Roster & Working Hours</span>
          <h1 className="text-3xl font-bold text-[#F4EFE6] mt-1">Availability & Schedule</h1>
          <p className="text-xs text-[#8A8374] mt-1">Configure your weekly arrival shifts, dispatch radius & emergency standby status</p>
        </div>

        <button
          onClick={handleSave}
          className="inline-flex items-center gap-2 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-6 py-2.5 rounded-xl shadow-xs transition self-start sm:self-auto"
        >
          <Save className="w-4 h-4" />
          <span>Save Changes</span>
        </button>
      </div>

      {saved && (
        <div className="bg-[#10B981]/10 border border-[#6EE7B7]/30 text-[#6EE7B7] text-xs p-4 rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#6EE7B7] shrink-0" />
          <span>Availability schedule and operating cluster updated successfully.</span>
        </div>
      )}

      {/* Emergency On-call Card */}
      <div className="bg-[#111722] rounded-3xl p-6 sm:p-8 border border-[#1E2736] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase font-bold tracking-wider text-[#FCD34D]">24/7 Breakdown Roster</span>
            <span className="bg-[#F59E0B]/15 text-[#FCD34D] text-[10px] font-bold px-2 py-0.5 rounded-full">₹150 Surge per Call</span>
          </div>
          <h3 className="text-lg font-bold text-[#F4EFE6]">Emergency Breakdown Standby</h3>
          <p className="text-xs text-[#8A8374]">Allow dispatch for urgent water leakages and main electrical trips during night/early hours</p>
        </div>

        <button
          onClick={() => setOnCallEmergency(!onCallEmergency)}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
            onCallEmergency 
              ? 'bg-[#C8A96E] text-[#0A0E14]' 
              : 'bg-stone-200 text-[#C4BCB0]'
          }`}
        >
          {onCallEmergency ? 'Standby Active (Opted In)' : 'Disabled'}
        </button>
      </div>

      {/* Weekly Shifts Grid */}
      <div className="bg-[#111722] rounded-3xl p-6 sm:p-8 border border-[#1E2736] shadow-xs space-y-6">
        <h2 className="text-lg font-bold text-[#F4EFE6] flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#C8A96E]" /> Standard 2-Hour Arrival Windows
        </h2>

        <div className="divide-y divide-[#1E2736]">
          {days.map(day => (
            <div key={day.key} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="font-bold text-sm text-[#F4EFE6] sm:w-44">{day.label}</div>
              
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => toggleSlot(day.key, 'morning')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    schedule[day.key].morning
                      ? 'bg-[#10B981]/10 text-[#6EE7B7] border border-emerald-300 font-semibold'
                      : 'bg-[#161E2B] text-[#8A8374] border border-[#1E2736]'
                  }`}
                >
                  Morning (09:00 - 13:00)
                </button>

                <button
                  type="button"
                  onClick={() => toggleSlot(day.key, 'afternoon')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    schedule[day.key].afternoon
                      ? 'bg-[#10B981]/10 text-[#6EE7B7] border border-emerald-300 font-semibold'
                      : 'bg-[#161E2B] text-[#8A8374] border border-[#1E2736]'
                  }`}
                >
                  Afternoon (14:00 - 18:00)
                </button>

                <button
                  type="button"
                  onClick={() => toggleSlot(day.key, 'evening')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    schedule[day.key].evening
                      ? 'bg-[#10B981]/10 text-[#6EE7B7] border border-emerald-300 font-semibold'
                      : 'bg-[#161E2B] text-[#8A8374] border border-[#1E2736]'
                  }`}
                >
                  Evening (18:00 - 20:00)
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Operating Locality & Dispatch Radius */}
      <div className="bg-[#111722] rounded-3xl p-6 sm:p-8 border border-[#1E2736] shadow-xs space-y-6">
        <h2 className="text-lg font-bold text-[#F4EFE6] flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#C8A96E]" /> Operating Localities in Ahmedabad
        </h2>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {AHMEDABAD_LOCALITIES.map(loc => {
              const isSelected = selectedLocalities.includes(loc.name);
              return (
                <button
                  key={loc.name}
                  type="button"
                  onClick={() => toggleLocality(loc.name)}
                  className={`px-3.5 py-2 rounded-xl text-xs transition flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#C8A96E] text-[#0A0E14] font-bold shadow-2xs'
                      : 'bg-[#161E2B] text-[#C4BCB0] hover:bg-stone-200'
                  }`}
                >
                  <span>{loc.name}</span>
                  {isSelected && <span>✓</span>}
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#1E2736] flex items-center justify-between text-xs text-[#C4BCB0]">
            <span>Maximum travel radius from primary hub:</span>
            <strong className="text-[#F4EFE6] bg-[#161E2B] px-3 py-1 rounded-lg border border-[#1E2736]">
              {radiusKm} Kilometres
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  FileText, 
  ShieldCheck, 
  PlusCircle, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  Wrench, 
  ArrowLeft,
  Download,
  AlertTriangle
} from 'lucide-react';
import { homeDataStore } from '@/lib/home/repository';
import { HouseholdAsset, MaintenancePassportEntry } from '@/lib/home/types';

export default function PassportPage() {
  const customerId = 'cust-bopal-01';
  const customer = homeDataStore.getCustomerById(customerId);
  const assets = homeDataStore.getAssetsByCustomerId(customerId);
  const passportEntries = homeDataStore.getPassportEntries(customerId);

  const [showAddAsset, setShowAddAsset] = useState(false);
  const [newAsset, setNewAsset] = useState({
    customName: '',
    assetType: 'AIR_CONDITIONER' as any,
    brand: '',
    modelNumber: '',
    installedLocation: 'Living Room'
  });

  const handleCreateAsset = (e: React.FormEvent) => {
    e.preventDefault();
    homeDataStore.createAsset({
      customerId,
      customName: newAsset.customName,
      assetType: newAsset.assetType,
      brand: newAsset.brand,
      modelNumber: newAsset.modelNumber,
      installedLocation: newAsset.installedLocation
    });
    setShowAddAsset(false);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-10">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E2736] pb-6">
        <div>
          <Link href="/customer/dashboard" className="text-xs text-[#C8A96E] font-semibold flex items-center gap-1 mb-2 hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Member Dashboard
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold text-[#F4EFE6]">Digital Home Maintenance Passport</h1>
            <span className="text-xs uppercase font-semibold tracking-wider px-2 py-0.5 rounded bg-[#10B981]/15 text-[#6EE7B7]">
              Verified Log
            </span>
          </div>
          <p className="text-xs text-[#8A8374] mt-1">
            Registered Property: {customer?.apartmentOrSociety}, Flat {customer?.flatOrHouseNumber}, {customer?.locality}, Ahmedabad
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowAddAsset(true)}
            className="inline-flex items-center gap-1.5 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Appliance / Asset</span>
          </button>
        </div>
      </div>

      {/* Asset Register */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#F4EFE6]">Tracked Household Assets ({assets.length})</h2>
          <span className="text-xs text-[#8A8374]">Scheduled for seasonal preventive checks</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {assets.map(asset => (
            <div key={asset.id} className="bg-[#111722] p-5 rounded-2xl border border-[#1E2736] shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#161E2B] text-[#C4BCB0] font-semibold">
                  {asset.assetType.replace(/_/g, ' ')}
                </span>
                <span className="text-[11px] text-[#8A8374]">{asset.installedLocation}</span>
              </div>

              <div>
                <h3 className="font-bold text-base text-[#F4EFE6]">{asset.customName}</h3>
                <p className="text-xs text-[#8A8374]">{asset.brand} {asset.modelNumber ? `• ${asset.modelNumber}` : ''}</p>
              </div>

              <div className="text-xs text-[#C4BCB0] space-y-1 pt-2 border-t border-[#1E2736]">
                {asset.lastServicedDate && (
                  <div>Last Serviced: <strong>{asset.lastServicedDate}</strong></div>
                )}
                {asset.nextRecommendedServiceDate && (
                  <div className="text-[#FCD34D] font-medium">
                    Next Due: <strong>{asset.nextRecommendedServiceDate}</strong>
                  </div>
                )}
              </div>

              {asset.notes && (
                <div className="p-2.5 rounded-xl bg-[#0D131D] text-[11px] text-[#C4BCB0] italic">
                  "{asset.notes}"
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Add Asset Modal */}
      {showAddAsset && (
        <div className="fixed inset-0 z-50 bg-black/40  flex items-center justify-center p-4">
          <div className="bg-[#111722] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-[#1E2736]">
              <h3 className="font-bold text-lg text-[#F4EFE6]">Register Household Appliance</h3>
              <button onClick={() => setShowAddAsset(false)} className="text-[#8A8374] hover:text-[#C4BCB0] text-sm">✕</button>
            </div>

            <form onSubmit={handleCreateAsset} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#C4BCB0] mb-1">Asset Name / Description *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Master Bedroom 1.5T Inverter AC"
                  value={newAsset.customName}
                  onChange={e => setNewAsset({ ...newAsset, customName: e.target.value })}
                  className="w-full text-sm rounded-xl border border-[#1E2736] px-3.5 py-2.5 bg-[#0D131D]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#C4BCB0] mb-1">Appliance Category *</label>
                <select
                  value={newAsset.assetType}
                  onChange={e => setNewAsset({ ...newAsset, assetType: e.target.value as any })}
                  className="w-full text-sm rounded-xl border border-[#1E2736] px-3.5 py-2.5 bg-[#0D131D]"
                >
                  <option value="AIR_CONDITIONER">Air Conditioner</option>
                  <option value="WATER_PURIFIER_RO">Water Purifier (RO)</option>
                  <option value="GEYSER">Water Geyser</option>
                  <option value="REFRIGERATOR">Refrigerator</option>
                  <option value="WASHING_MACHINE">Washing Machine</option>
                  <option value="MAIN_ELECTRICAL_PANEL">Main Electrical Panel</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#C4BCB0] mb-1">Brand *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Daikin, Kent, Bosch"
                    value={newAsset.brand}
                    onChange={e => setNewAsset({ ...newAsset, brand: e.target.value })}
                    className="w-full text-sm rounded-xl border border-[#1E2736] px-3.5 py-2.5 bg-[#0D131D]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#C4BCB0] mb-1">Room / Location *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Master Bed"
                    value={newAsset.installedLocation}
                    onChange={e => setNewAsset({ ...newAsset, installedLocation: e.target.value })}
                    className="w-full text-sm rounded-xl border border-[#1E2736] px-3.5 py-2.5 bg-[#0D131D]"
                  />
                </div>
              </div>

              <div className="pt-3 flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowAddAsset(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#1E2736] text-[#C4BCB0] font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#C8A96E] text-[#0A0E14] font-semibold"
                >
                  Save Asset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Historical Maintenance Passport Timeline */}
      <div className="bg-[#111722] rounded-3xl p-6 sm:p-8 border border-[#1E2736] shadow-xs space-y-6">
        <div>
          <h2 className="text-xl font-bold text-[#F4EFE6]">Verified Service History Timeline</h2>
          <p className="text-xs text-[#8A8374]">Immutable ledger of repairs, replacements, and warranties</p>
        </div>

        <div className="space-y-6">
          {passportEntries.map((entry, idx) => (
            <div key={entry.id} className="relative pl-6 pb-6 border-l-2 border-[#C8A96E]/55 last:border-l-transparent last:pb-0">
              <span className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-[#C8A96E] border-4 border-white shadow-xs"></span>

              <div className="bg-[#0D131D] p-5 rounded-2xl border border-[#1E2736] space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <div className="font-bold text-sm text-[#F4EFE6]">{entry.serviceType}</div>
                  <span className="text-[#8A8374] font-mono">{entry.date}</span>
                </div>

                <div className="text-xs text-[#C4BCB0]">
                  Technician: <strong className="text-[#F4EFE6]">{entry.performedBy}</strong>
                </div>

                <p className="text-xs text-[#C4BCB0] bg-[#111722] p-3 rounded-xl border border-[#1E2736]/60 leading-relaxed">
                  {entry.findingsAndWork}
                </p>

                {entry.partsReplaced && entry.partsReplaced.length > 0 && (
                  <div className="text-xs text-[#C4BCB0] flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-[#C4BCB0]">Parts Replaced:</span>
                    {entry.partsReplaced.map((part, pidx) => (
                      <span key={pidx} className="px-2 py-0.5 rounded bg-[#10B981]/10 text-[#6EE7B7] border border-[#6EE7B7]/30 text-[11px]">
                        {part}
                      </span>
                    ))}
                  </div>
                )}

                {entry.warrantyGrantedMonths && (
                  <div className="inline-flex items-center gap-1.5 text-xs text-[#6EE7B7] font-semibold bg-[#10B981]/10 px-2.5 py-1 rounded-lg">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{entry.warrantyGrantedMonths}-Month Workmanship Guarantee Granted</span>
                  </div>
                )}

                {entry.nextActionRecommendation && (
                  <div className="text-[11px] text-[#8A8374] pt-1">
                    Recommendation: {entry.nextActionRecommendation}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}

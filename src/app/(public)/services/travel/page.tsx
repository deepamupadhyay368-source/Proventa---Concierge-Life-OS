import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Travel Concierge — Proventa', description: 'Flight and hotel bookings, itineraries, and travel arrangements.' };

export default function TravelPage() {
  return (
    <div className="min-h-screen bg-[#111722] pt-16">
      <div className="max-w-3xl mx-auto px-4 py-20">
        <h1 className="text-4xl font-semibold mb-6">Travel</h1>
        <p className="text-neutral-500 leading-relaxed mb-8">Tell Proventa where you want to go. Flights, hotels, itineraries, and travel coordination — handled.</p>
        <Link href="/wave1" className="inline-flex px-5 py-2.5 bg-[#C8A96E] text-[#0A0E14] text-sm rounded-lg">Join Wave 1</Link>
      </div>
    </div>
  );
}

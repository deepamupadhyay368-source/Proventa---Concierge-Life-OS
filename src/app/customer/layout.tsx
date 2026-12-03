'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  Home, 
  CalendarCheck, 
  FileText, 
  ShieldCheck, 
  CreditCard, 
  User, 
  PhoneCall, 
  PlusCircle,
  Clock,
  Sparkles,
  ArrowLeft
} from 'lucide-react';

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const navItems = [
    { label: 'Overview', href: '/customer/dashboard', icon: Home },
    { label: 'Book Service', href: '/customer/book', icon: PlusCircle },
    { label: 'Service Requests', href: '/customer/requests', icon: Clock },
    { label: 'Maintenance Passport', href: '/customer/passport', icon: ShieldCheck },
    { label: 'My Membership', href: '/customer/subscription', icon: Sparkles },
    { label: 'Invoices & Payments', href: '/customer/payments', icon: CreditCard },
    { label: 'Household Profile', href: '/customer/profile', icon: User },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F2] text-[#263238] font-sans antialiased">
      {/* Top Banner */}
      <div className="bg-[#FFFFFF] text-[#263238] border-b border-[#DDE2DB] text-xs py-2 px-4 sm:px-8 border-b border-[#323631]">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span className="font-semibold text-[#173C32]">Member:</span>
            <span>Rajesh & Meera Patel</span>
            <span className="text-stone-400">• Flat 402, Shivalik Parkview, South Bopal, Ahmedabad</span>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="bg-[#173C32] text-white px-2.5 py-0.5 rounded-[3px] font-medium">Family Plan Active</span>
            <span className="font-mono text-[#28734D]">3 of 4 visits left this month</span>
            <span className="hidden md:inline text-[#68736D]">24/7 Helpline: <strong className="text-[#263238] font-mono tabular-nums">+91 79 4900 8800</strong></span>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="bg-white border-b border-[#DDE2DB] sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#173C32] text-white flex items-center justify-center font-bold text-base">
                P
              </div>
              <div className="flex flex-col">
                <span className="font-bold tracking-tight text-lg text-[#263238] leading-tight">PROVENTA</span>
                <span className="text-[10px] text-stone-500 uppercase tracking-wider font-medium">Member Portal</span>
              </div>
            </Link>

            <Link 
              href="/"
              className="hidden sm:inline-flex items-center gap-1 text-xs text-stone-500 hover:text-[#173C32] font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Website
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/customer/book"
              className="inline-flex items-center gap-1.5 bg-[#173C32] hover:bg-[#102B24] text-white text-xs font-semibold px-4 py-2 rounded-[3px] transition-colors"
            >
              <CalendarCheck className="w-4 h-4" />
              <span>Book Service Visit</span>
            </Link>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-8 border-t border-[#DDE2DB] overflow-x-auto scrollbar-none">
          <nav className="flex space-x-1 min-w-max py-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== '/customer/dashboard' && pathname?.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-[3px] transition-colors ${
                    isActive
                      ? 'bg-[#EEF0EA] text-[#173C32] font-semibold border border-[#DDE2DB]'
                      : 'text-[#68736D] hover:text-[#263238] hover:bg-[#F7F7F2]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-8 py-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#DDE2DB] bg-[#FFFFFF] py-6 text-center text-xs text-[#68736D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© {new Date().getFullYear()} PROVENTA Real Estate Intelligence • Member Care Ahmedabad</p>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-[#173C32] hover:underline">Terms of Service</Link>
            <Link href="/privacy" className="hover:text-[#173C32] hover:underline">Privacy Policy</Link>
            <Link href="/refund-policy" className="hover:text-[#173C32] hover:underline">Refund Policy</Link>
            <a href="tel:+917949008800" className="text-[#173C32] font-semibold flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> Member Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  FileSpreadsheet,
  Layers,
  Package,
  Search,
  Truck,
  CreditCard,
  Settings,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const BUYER_PORTAL_LINKS = [
  { label: 'Overview', href: '/buyer/dashboard', icon: LayoutDashboard },
  { label: 'Requirements', href: '/buyer/rfqs', icon: FileSpreadsheet },
  { label: 'Quotations', href: '/buyer/rfqs?tab=quotes', icon: Layers },
  { label: 'Purchase Orders', href: '/buyer/orders', icon: Package },
  { label: 'Supplier Network', href: '/buyer/discovery', icon: Search },
  { label: 'Deliveries', href: '/logistics/deliveries', icon: Truck },
  { label: 'Payment Intelligence', href: '/buyer/payments', icon: CreditCard },
  { label: 'Settings', href: '/settings/business-profile', icon: Settings },
];

export function BuyerPortalNav() {
  const pathname = usePathname();

  return (
    <div className="w-full bg-[#111722] border-b border-[#1E2736] overflow-x-auto scrollbar-none">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex items-center gap-1 py-1.5">
          <div className="hidden md:flex items-center gap-2 pr-4 border-r border-[#1E2736] font-mono text-[10px] uppercase tracking-wider text-[#C8A96E] font-bold shrink-0">
            <span className="w-1.5 h-1.5 bg-[#C8A96E] rounded-[1px]" />
            <span>Buyer Command Desk</span>
          </div>

          <nav className="flex items-center gap-1 flex-nowrap shrink-0">
            {BUYER_PORTAL_LINKS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/buyer/dashboard'
                  ? pathname === '/buyer/dashboard'
                  : pathname.startsWith(item.href.split('?')[0]);

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-2 text-xs font-mono uppercase tracking-wider transition-colors rounded-[3px] shrink-0',
                    isActive
                      ? 'bg-[#161E2B] text-[#C8A96E] font-bold border-b-2 border-[#C8A96E]/55'
                      : 'text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#0A0E14]'
                  )}
                >
                  <Icon className={cn('w-3.5 h-3.5', isActive ? 'text-[#C8A96E]' : 'text-[#C4BCB0]')} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}

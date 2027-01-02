import { PublicNav } from '@/components/marketing/nav';
import { PublicFooter } from '@/components/marketing/footer';
import { BuyerPortalNav } from '@/components/portal/BuyerPortalNav';

export default function BuyerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#0A0E14] text-[#F4EFE6] flex flex-col font-sans">
      <PublicNav />
      <BuyerPortalNav />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}

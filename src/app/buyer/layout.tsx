import { PublicNav } from '@/components/marketing/nav';
import { PublicFooter } from '@/components/marketing/footer';
import { BuyerPortalNav } from '@/components/portal/BuyerPortalNav';

export default function BuyerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] flex flex-col font-sans">
      <PublicNav />
      <BuyerPortalNav />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}

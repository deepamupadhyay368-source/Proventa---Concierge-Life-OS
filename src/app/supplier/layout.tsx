import { PublicNav } from '@/components/marketing/nav';
import { PublicFooter } from '@/components/marketing/footer';
import { SupplierPortalNav } from '@/components/portal/SupplierPortalNav';

export default function SupplierLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] flex flex-col font-sans">
      <PublicNav />
      <SupplierPortalNav />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}

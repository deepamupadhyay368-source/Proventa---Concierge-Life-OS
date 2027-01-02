import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Page Not Found' };

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#0A0E14] flex items-center justify-center px-4 text-[#F4EFE6]">
      <div className="text-center max-w-md bg-[#111722] border border-[#1E2736] border-t-2 border-t-[#C8A96E] rounded-[4px] p-8 space-y-4 shadow-elevated">
        <p className="text-[11px] font-mono font-semibold text-[#C8A96E] uppercase tracking-[0.22em]">Error 404</p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-normal tracking-tight text-[#F4EFE6]">
          Page Not Found
        </h1>
        <p className="text-sm text-[#C4BCB0]">We could not locate the requested page. It may have moved or the URL may be incorrect.</p>
        <div className="pt-2">
          <Link href="/" className="inline-flex items-center px-6 py-2.5 bg-[#C8A96E] text-[#0A0E14] text-xs font-bold uppercase tracking-[0.14em] rounded-[3px] hover:bg-[#D9BC84] transition-colors">
            Back to PROVENTA
          </Link>
        </div>
      </div>
    </div>
  );
}

import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Page Not Found' };

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F7F7F2] flex items-center justify-center px-4 text-[#263238]">
      <div className="text-center max-w-md bg-[#FFFFFF] border border-[#DDE2DB] rounded-[4px] p-8 space-y-4 shadow-[0_1px_2px_rgba(38,50,56,0.04)]">
        <p className="text-xs font-mono font-semibold text-[#B59A70] uppercase tracking-widest">Error 404</p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#263238]">
          Page Not Found
        </h1>
        <p className="text-sm text-[#68736D]">We could not locate the requested page. It may have moved or the URL may be incorrect.</p>
        <div className="pt-2">
          <Link href="/" className="inline-flex items-center px-5 py-2.5 bg-[#173C32] text-white text-xs font-semibold uppercase tracking-wider rounded-[3px] hover:bg-[#102B24] transition-colors">
            Back to PROVENTA
          </Link>
        </div>
      </div>
    </div>
  );
}

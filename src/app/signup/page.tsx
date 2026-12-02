import type { Metadata } from 'next';
import { HomeSignUpForm } from '@/components/auth/home-sign-up-form';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Create Account | PROVENTA Real Estate Intelligence',
  description: 'Create a free PROVENTA account to start tracking properties, accessing locality reports, and valuing real estate.',
};

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{
    callbackUrl?: string;
    plan?: string;
    billing?: string;
  }>;
}) {
  const params = await searchParams;

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#263238] flex items-center justify-center px-4 py-16 font-sans selection:bg-[#173C32] selection:text-white">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex flex-col items-center">
            <span className="font-sans text-2xl font-bold tracking-[0.16em] uppercase text-[#173C32]">PROVENTA</span>
            <span className="text-[10px] font-mono tracking-[0.2em] text-[#B59A70] uppercase font-semibold">
              Real Estate Intelligence
            </span>
          </Link>
          <p className="text-xs text-[#68736D]">
            Know your property. Know its value.
          </p>
        </div>

        {params.plan && (
          <div className="p-3 bg-[#EEF0EA] border border-[#DDE2DB] rounded-[4px] text-xs text-[#263238] font-medium text-center">
            Selected Tier: <strong className="uppercase font-mono text-[#173C32]">{params.plan}</strong> ({params.billing || 'monthly'})
          </div>
        )}

        <div className="border border-[#DDE2DB] rounded-[4px] bg-[#FFFFFF] p-7 sm:p-8 space-y-6 shadow-[0_1px_2px_rgba(38,50,56,0.04)]">
          <div className="border-b border-[#DDE2DB] pb-4">
            <h1 className="font-sans text-xl font-semibold text-[#263238]">
              Create Member Account
            </h1>
            <p className="text-xs text-[#68736D] mt-1">
              Start building your Personal Property Vault and access verified market intelligence.
            </p>
          </div>

          <HomeSignUpForm callbackUrl={params.callbackUrl || '/dashboard'} />
        </div>

        <div className="border border-[#DDE2DB] rounded-[4px] bg-[#FFFFFF] p-4 text-xs text-[#263238] flex items-center justify-between">
          <span className="text-[#68736D]">Already have an account?</span>
          <Link
            href={
              params.callbackUrl
                ? `/login?callbackUrl=${encodeURIComponent(params.callbackUrl)}`
                : '/login'
            }
            className="text-[#173C32] hover:underline font-semibold"
          >
            Sign In &rarr;
          </Link>
        </div>

        <div className="text-center text-[11px] text-[#68736D]">
          <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
          <span className="mx-2">•</span>
          <Link href="/terms" className="hover:underline">Terms of Service</Link>
        </div>
      </div>
    </div>
  );
}

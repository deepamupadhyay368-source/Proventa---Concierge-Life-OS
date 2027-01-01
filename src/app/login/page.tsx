import type { Metadata } from 'next';
import Link from 'next/link';
import { HomeSignInForm } from '@/components/auth/home-sign-in-form';
import { InstitutionalAuthShell } from '@/components/auth/InstitutionalAuthShell';

export const metadata: Metadata = {
  title: 'Sign In | PROVENTA Real Estate Intelligence',
  description: 'Sign in to access your Personal Property Vault, valuation dossiers, and market intelligence.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    registered?: string;
    callbackUrl?: string;
  }>;
}) {
  const params = await searchParams;

  return (
    <InstitutionalAuthShell
      mode="member"
      eyebrow="Member Access"
      headline="Evidence before estimates. Clarity before capital."
      subline="Sign in to inspect your Property OS Vault, run multi-method valuations without payment barriers, and track Ahmedabad & GIFT City benchmarks."
      cardTitle="Member Sign In"
      cardSubtitle="Access your Property Vault, tracked assets & valuation dossiers."
      banner={
        params.registered ? (
          <div className="p-3 bg-[#28734D]/10 border border-[#28734D]/30 rounded-[4px] text-xs text-emerald-300 font-medium text-center">
            Account created successfully. Please sign in with your email and password or PROVENTA Pass Key.
          </div>
        ) : undefined
      }
      footerAction={
        <div className="border border-[#1E2736] rounded-[4px] bg-[#111722] p-4 text-xs text-[#F4EFE6] flex items-center justify-between">
          <span className="text-[#C4BCB0]">New to PROVENTA?</span>
          <Link
            href={
              params.callbackUrl
                ? `/signup?callbackUrl=${encodeURIComponent(params.callbackUrl)}`
                : '/signup'
            }
            className="text-[#C8A96E] hover:underline font-semibold"
          >
            Create Account &rarr;
          </Link>
        </div>
      }
    >
      <HomeSignInForm
        callbackUrl={params.callbackUrl || '/dashboard'}
        initialError={params.error}
      />
    </InstitutionalAuthShell>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { HomeSignUpForm } from '@/components/auth/home-sign-up-form';
import { InstitutionalAuthShell } from '@/components/auth/InstitutionalAuthShell';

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
    <InstitutionalAuthShell
      mode="member"
      eyebrow="Member Onboarding"
      headline="Establish your private real-estate intelligence workspace."
      subline="Register once to generate evidence-backed valuation reports, organize ownership records in your Property OS Vault, and monitor micro-markets."
      cardTitle="Create Member Account"
      cardSubtitle="Start building your Personal Property Vault and access verified market intelligence."
      banner={
        params.plan ? (
          <div className="p-3 bg-[#EEF0EA] border border-[#DDE2DB] rounded-[4px] text-xs text-[#263238] font-medium text-center">
            Selected Tier: <strong className="uppercase font-mono text-[#173C32]">{params.plan}</strong> ({params.billing || 'monthly'})
          </div>
        ) : undefined
      }
      footerAction={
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
      }
    >
      <HomeSignUpForm callbackUrl={params.callbackUrl || '/dashboard'} />
    </InstitutionalAuthShell>
  );
}

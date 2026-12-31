import { auth } from '@/lib/auth/config';
import {
  RealEstateTerminalNav,
  type NavInitialSession,
} from '@/components/real-estate/RealEstateTerminalNav';
import { RealEstateTerminalFooter } from '@/components/real-estate/RealEstateTerminalFooter';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  let initialSession: NavInitialSession = null;
  try {
    const session = await auth();
    if (session?.user?.id || session?.user?.email) {
      initialSession = {
        user: {
          name: session.user.name ?? null,
          email: session.user.email ?? null,
          image: session.user.image ?? null,
        },
      };
    }
  } catch {
    initialSession = null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] selection:bg-[var(--brand-blue)] selection:text-white font-sans antialiased">
      <RealEstateTerminalNav initialSession={initialSession} />
      <main className="flex-1">{children}</main>
      <RealEstateTerminalFooter />
    </div>
  );
}

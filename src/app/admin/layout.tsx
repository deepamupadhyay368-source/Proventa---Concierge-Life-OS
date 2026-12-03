import React from 'react';
import { auth } from '@/lib/auth/config';
import { AdminShell } from '@/components/admin/AdminShell';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const roles = (session?.user as { roles?: string[] } | undefined)?.roles ?? [];
  const isAdminSession =
    Boolean(session?.user) &&
    roles.some((r) => ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_ADMIN', 'SUPPORT_ADMIN', 'SUPPORT'].includes(r));

  if (!isAdminSession) {
    return <>{children}</>;
  }

  return (
    <AdminShell sessionUser={session?.user || null}>
      {children}
    </AdminShell>
  );
}

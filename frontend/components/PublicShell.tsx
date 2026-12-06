'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

export default function PublicShell({
  navbar,
  footer,
  children,
}: {
  navbar: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin');

  if (isAdminRoute) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen flex-col">
      {navbar}
      <main className="flex-1">{children}</main>
      {footer}
    </div>
  );
}

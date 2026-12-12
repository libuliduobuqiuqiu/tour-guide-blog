'use client';

import { useAuth } from '@/lib/hooks/useAuth';
import AdminSidebar from '@/components/admin/AdminSidebar';
import { usePathname } from 'next/navigation';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated } = useAuth();
  const pathname = usePathname();

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  if (isAuthenticated === null) {
    return (
      <div className="admin-shell flex min-h-screen items-center justify-center px-4">
        <div className="inline-flex items-center gap-3 rounded-full border border-[#e2eceb] bg-white px-5 py-2.5 text-sm font-semibold text-[#0f766e] shadow-sm">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#0d9488]" />
          Loading workspace...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // Will redirect in useAuth
  }

  return (
    <div className="admin-shell flex min-h-screen">
      <AdminSidebar />
      <main className="flex min-h-screen min-w-0 flex-1 flex-col px-4 py-6 md:px-8 md:py-8">
        <div key={pathname} className="admin-page-enter mx-auto flex min-h-full w-full max-w-7xl flex-1 flex-col">
          {children}
        </div>
      </main>
    </div>
  );
}

'use client';

import type { ReactNode } from 'react';
import { Sidebar } from '@/components/layout/sidebar/Sidebar';
import { SidebarToggleButton } from '@/components/layout/sidebar/SidebarToggleButton';
import { TopBar } from '@/components/layout/topbar/TopBar';
import { PageTransition } from '@/components/layout/PageTransition';
import { DashboardAuthGuard } from '@/components/layout/DashboardAuthGuard';
import { BackendStatusBanner } from '@/components/layout/BackendStatusBanner';
import { useSidebarStore } from '@/store/useSidebarStore';

export function DashboardLayoutClient({ children }: { children: ReactNode }) {
  const open = useSidebarStore((s) => s.open);
  const setOpen = useSidebarStore((s) => s.setOpen);

  return (
    <DashboardAuthGuard>
    <div className="dashboard-ui flex h-screen bg-[#F3F7F4] font-sans text-[16px] sm:text-[17px] leading-relaxed antialiased">
      {open ? (
        <button
          type="button"
          aria-label="Cerrar menú lateral"
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <Sidebar />

      <SidebarToggleButton variant="edge" />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <BackendStatusBanner />
        <TopBar />
        <main className="min-h-0 flex-1 overflow-y-auto scroll-smooth p-6 md:p-9 lg:p-10">
          <div className="mx-auto w-full max-w-[1440px]">
            <PageTransition>{children}</PageTransition>
          </div>
        </main>
      </div>
    </div>
    </DashboardAuthGuard>
  );
}

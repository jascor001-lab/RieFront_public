// app/(dashboard)/layout.tsx

import { Sidebar, TopBar } from '@/components';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="dashboard-ui flex h-screen bg-[#F3F7F4] font-sans text-[16px] sm:text-[17px] leading-relaxed antialiased">

      {/* SIDEBAR */}
      <Sidebar />

      {/* MAIN */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">

        {/* TOPBAR */}
        <TopBar />

        {/* CONTENT */}
        <main className="min-h-0 flex-1 overflow-y-auto p-6 md:p-9 lg:p-10">
          <div className="mx-auto w-full max-w-[1440px]">
            {children}
          </div>
        </main>

      </div>
    </div>
  );
}
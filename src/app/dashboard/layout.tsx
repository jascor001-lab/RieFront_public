// app/(dashboard)/layout.tsx

import { DashboardLayoutClient } from '@/components/layout/DashboardLayoutClient';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <DashboardLayoutClient>{children}</DashboardLayoutClient>;
}
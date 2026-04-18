"use client";

import dynamic from "next/dynamic";

const DashboardClient = dynamic(
  () => import("@/components/dashboard-client").then((mod) => mod.DashboardClient),
  { ssr: false },
);

export function DashboardShell({ initialData }: { initialData: unknown }) {
  return <DashboardClient initialData={initialData as never} />;
}

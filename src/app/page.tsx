import { DashboardShell } from "@/components/dashboard-shell";
import { getDashboardData } from "@/lib/dashboard";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export default async function Home() {
  await seedDatabase();
  const data = await getDashboardData();

  return <DashboardShell initialData={data} />;
}

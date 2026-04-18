import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/dashboard";
import { seedDatabase } from "@/lib/seed";

export async function GET() {
  await seedDatabase();
  const data = await getDashboardData();
  return NextResponse.json(data);
}

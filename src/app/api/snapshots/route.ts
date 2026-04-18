import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSnapshot, seedDatabase } from "@/lib/seed";

export async function GET() {
  await seedDatabase();
  const snapshots = await prisma.snapshot.findMany({
    orderBy: { takenAt: "desc" },
    include: {
      items: true,
    },
    take: 30,
  });

  return NextResponse.json(snapshots);
}

export async function POST(request: NextRequest) {
  await seedDatabase();
  const body = await request.json().catch(() => ({}));
  const snapshot = await createSnapshot(body?.note);
  return NextResponse.json(snapshot, { status: 201 });
}

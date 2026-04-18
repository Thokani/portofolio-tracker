import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ChainType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { seedDatabase } from "@/lib/seed";

const walletSchema = z.object({
  name: z.string().min(2),
  address: z.string().min(4),
  chain: z.nativeEnum(ChainType),
  color: z.string().optional(),
});

export async function GET() {
  await seedDatabase();
  const wallets = await prisma.wallet.findMany({
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(wallets);
}

export async function POST(request: NextRequest) {
  const json = await request.json();
  const parsed = walletSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const wallet = await prisma.wallet.create({
    data: {
      name: parsed.data.name,
      address: parsed.data.address,
      chain: parsed.data.chain,
      color: parsed.data.color ?? "#22d3ee",
    },
  });

  return NextResponse.json(wallet, { status: 201 });
}

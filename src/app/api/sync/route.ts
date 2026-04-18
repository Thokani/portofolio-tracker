import { NextResponse } from "next/server";
import { syncLivePortfolio } from "@/lib/live-sync";

export async function POST() {
  try {
    const result = await syncLivePortfolio();
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Sync failed",
      },
      { status: 500 },
    );
  }
}

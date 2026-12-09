import { NextResponse } from "next/server";
import { listAnalyses } from "@/lib/insforge";

export async function GET() {
  try {
    const items = await listAnalyses();
    return NextResponse.json({ items });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch analyses";
    return NextResponse.json({ detail: message }, { status: 500 });
  }
}

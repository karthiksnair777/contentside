import { NextRequest, NextResponse } from "next/server";
import { deleteAnalysis, getAnalysis } from "@/lib/insforge";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const item = await getAnalysis(id);
  if (!item) {
    return NextResponse.json({ detail: "Analysis not found" }, { status: 404 });
  }
  return NextResponse.json(item);
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const deleted = await deleteAnalysis(id);
  if (!deleted) {
    return NextResponse.json({ detail: "Analysis not found" }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}

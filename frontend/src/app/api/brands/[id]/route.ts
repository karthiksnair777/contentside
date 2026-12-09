import { NextRequest, NextResponse } from "next/server";
import { deleteBrand } from "@/lib/insforge";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const deleted = await deleteBrand(id);
  if (!deleted) {
    return NextResponse.json({ detail: "Brand not found" }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}

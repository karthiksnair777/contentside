import { NextRequest, NextResponse } from "next/server";
import { createStorageUploadStrategy } from "@/lib/insforge";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const filename = String(body.filename || "media.mp4");
    const contentType = String(body.contentType || "application/octet-stream");
    const size = Number(body.size || 0);

    const res = await createStorageUploadStrategy(filename, contentType, size);
    return NextResponse.json(res);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to prepare upload";
    return NextResponse.json({ detail: message }, { status: 500 });
  }
}

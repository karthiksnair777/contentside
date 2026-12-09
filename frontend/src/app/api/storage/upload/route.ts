import { NextRequest, NextResponse } from "next/server";
import { uploadMediaToStorage } from "@/lib/insforge";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ detail: "Missing file" }, { status: 400 });
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadMediaToStorage(
      file.name || "upload.bin",
      bytes,
      file.type || "application/octet-stream"
    );
    return NextResponse.json(uploaded);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ detail: message }, { status: 500 });
  }
}

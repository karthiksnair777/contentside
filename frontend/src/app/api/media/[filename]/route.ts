import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getLocalMediaPath } from "@/lib/insforge";

const MIME_MAP: Record<string, string> = {
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".m4v": "video/x-m4v",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const filePath = getLocalMediaPath(filename);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ detail: "Media not found" }, { status: 404 });
  }

  const ext = path.extname(filePath).toLowerCase();
  const data = fs.readFileSync(filePath);
  return new NextResponse(data, {
    status: 200,
    headers: {
      "Content-Type": MIME_MAP[ext] || "application/octet-stream",
      "Content-Length": String(data.byteLength),
    },
  });
}

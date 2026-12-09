import { NextRequest, NextResponse } from "next/server";
import { createBrand, listBrands } from "@/lib/insforge";

export async function GET() {
  try {
    const items = await listBrands();
    return NextResponse.json({ items });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load brands";
    return NextResponse.json({ detail: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.name || !body.industry || !body.target_audience) {
      return NextResponse.json(
        { detail: "name, industry, and target_audience are required." },
        { status: 400 }
      );
    }
    const created = await createBrand({
      name: String(body.name),
      industry: String(body.industry),
      target_audience: String(body.target_audience),
      tone_of_voice: String(body.tone_of_voice || ""),
      primary_language: String(body.primary_language || "English"),
    });
    return NextResponse.json(created);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create brand";
    return NextResponse.json({ detail: message }, { status: 500 });
  }
}

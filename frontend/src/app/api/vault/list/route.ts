import { NextRequest, NextResponse } from "next/server";
import { listFiles } from "@/lib/vault";

export async function GET(req: NextRequest) {
  const dir = req.nextUrl.searchParams.get("dir") || ".";
  try {
    const entries = await listFiles(dir);
    return NextResponse.json({ entries });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

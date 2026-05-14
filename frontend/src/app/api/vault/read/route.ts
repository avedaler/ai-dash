import { NextRequest, NextResponse } from "next/server";
import { readFile, parseMarkdown } from "@/lib/vault";

export async function GET(req: NextRequest) {
  const filePath = req.nextUrl.searchParams.get("path");
  if (!filePath) {
    return NextResponse.json({ error: "path param is required" }, { status: 400 });
  }
  try {
    const raw = await readFile(filePath);
    const parsed = parseMarkdown(raw);
    return NextResponse.json({ raw, ...parsed });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    if (msg.includes("ENOENT")) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { writeFile, appendToFile } from "@/lib/vault";

export async function POST(req: NextRequest) {
  try {
    const { path: filePath, content, append } = await req.json();
    if (!filePath || typeof filePath !== "string") {
      return NextResponse.json({ error: "path is required" }, { status: 400 });
    }
    if (typeof content !== "string") {
      return NextResponse.json({ error: "content is required" }, { status: 400 });
    }
    if (append) {
      await appendToFile(filePath, content);
    } else {
      await writeFile(filePath, content);
    }
    return NextResponse.json({ ok: true, path: filePath });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

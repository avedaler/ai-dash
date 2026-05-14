import { NextRequest, NextResponse } from "next/server";
import { getVaultPath } from "@/lib/vault";
import fs from "fs/promises";
import path from "path";

export async function POST(req: NextRequest) {
  try {
    const { filePath } = await req.json();
    if (!filePath || typeof filePath !== "string") {
      return NextResponse.json({ error: "filePath required" }, { status: 400 });
    }

    if (filePath.includes("..")) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 });
    }

    const vaultPath = await getVaultPath();
    const fullPath = path.join(vaultPath, filePath);
    const buffer = await fs.readFile(fullPath);

    // Import the lib directly to avoid pdf-parse's test-file auto-load
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfParse = require("pdf-parse/lib/pdf-parse");
    const data = await pdfParse(buffer);

    const text = data.text?.trim() || "";
    const truncated = text.length > 50000 ? text.slice(0, 50000) + "\n\n[...truncated — full PDF is " + text.length + " chars]" : text;

    return NextResponse.json({
      text: truncated,
      pages: data.numpages || 0,
      chars: text.length,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "PDF extraction failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

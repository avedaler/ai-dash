import { NextRequest, NextResponse } from "next/server";
import { getVaultPath } from "@/lib/vault";
import fs from "fs/promises";
import path from "path";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const targetDir = (formData.get("dir") as string) || "01_Inbox/Attachments";

    if (files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    const vaultPath = await getVaultPath();
    const fullDir = path.resolve(vaultPath, targetDir);
    if (!fullDir.startsWith(path.resolve(vaultPath))) {
      return NextResponse.json({ error: "Path traversal detected" }, { status: 400 });
    }

    await fs.mkdir(fullDir, { recursive: true });

    const saved: { name: string; path: string; size: number; type: string }[] = [];

    for (const file of files) {
      const safeName = file.name
        .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
        .replace(/\.{2,}/g, ".");

      const timestamp = Date.now();
      const ext = path.extname(safeName);
      const base = path.basename(safeName, ext);
      const uniqueName = `${base}_${timestamp}${ext}`;

      const fullPath = path.join(fullDir, uniqueName);
      const buffer = Buffer.from(await file.arrayBuffer());
      await fs.writeFile(fullPath, buffer);

      saved.push({
        name: uniqueName,
        path: `${targetDir}/${uniqueName}`,
        size: file.size,
        type: file.type,
      });
    }

    return NextResponse.json({ files: saved });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

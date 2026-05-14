import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { getVaultPath } from "@/lib/vault";

async function getLatestMtime(dir: string, depth = 0): Promise<number> {
  if (depth > 3) return 0;
  let latest = 0;
  try {
    const stat = await fs.stat(dir);
    latest = stat.mtimeMs;
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const sub = await getLatestMtime(fullPath, depth + 1);
        if (sub > latest) latest = sub;
      } else {
        const s = await fs.stat(fullPath);
        if (s.mtimeMs > latest) latest = s.mtimeMs;
      }
    }
  } catch { /* skip */ }
  return latest;
}

export async function GET() {
  try {
    const vaultPath = await getVaultPath();
    const mtime = await getLatestMtime(vaultPath);
    return NextResponse.json({ mtime, vaultPath });
  } catch {
    return NextResponse.json({ mtime: 0, vaultPath: "" });
  }
}

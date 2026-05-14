import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import os from "os";

interface FolderEntry {
  name: string;
  path: string;
  isVault: boolean;
}

async function isObsidianVault(dirPath: string): Promise<boolean> {
  try {
    await fs.access(path.join(dirPath, ".obsidian"));
    return true;
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const browsePath = searchParams.get("path") || os.homedir();

  try {
    const resolved = path.resolve(browsePath);
    const entries = await fs.readdir(resolved, { withFileTypes: true });
    const folders: FolderEntry[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith(".") && entry.name !== ".obsidian") continue;

      const fullPath = path.join(resolved, entry.name);
      const isVault = await isObsidianVault(fullPath);
      folders.push({ name: entry.name, path: fullPath, isVault });
    }

    folders.sort((a, b) => {
      if (a.isVault !== b.isVault) return a.isVault ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    // Also scan for vaults in common locations if browsing home
    const vaults: FolderEntry[] = [];
    if (resolved === os.homedir()) {
      const home = os.homedir();
      const scanDirs = [home, path.join(home, "Documents")];

      // Scan iCloud Obsidian folder (up to 3 levels deep)
      const icloudObsidian = path.join(home, "Library/Mobile Documents/iCloud~md~obsidian");
      async function scanDeep(dir: string, depth: number) {
        if (depth > 3) return;
        try {
          const entries = await fs.readdir(dir, { withFileTypes: true });
          for (const e of entries) {
            if (!e.isDirectory() || e.name.startsWith(".")) continue;
            const fp = path.join(dir, e.name);
            if (await isObsidianVault(fp)) {
              if (!vaults.find((v) => v.path === fp)) {
                vaults.push({ name: `${e.name} (iCloud)`, path: fp, isVault: true });
              }
            } else {
              await scanDeep(fp, depth + 1);
            }
          }
        } catch { /* skip */ }
      }
      await scanDeep(icloudObsidian, 0);

      for (const scanDir of scanDirs) {
        try {
          const scanEntries = await fs.readdir(scanDir, { withFileTypes: true });
          for (const e of scanEntries) {
            if (!e.isDirectory() || e.name.startsWith(".")) continue;
            const fp = path.join(scanDir, e.name);
            if (await isObsidianVault(fp)) {
              if (!vaults.find((v) => v.path === fp)) {
                vaults.push({ name: e.name, path: fp, isVault: true });
              }
            }
          }
        } catch { /* skip inaccessible dirs */ }
      }
    }

    return NextResponse.json({
      current: resolved,
      parent: path.dirname(resolved),
      folders,
      vaults,
    });
  } catch {
    return NextResponse.json(
      { error: "Cannot read directory" },
      { status: 400 }
    );
  }
}

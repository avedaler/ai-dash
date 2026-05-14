import { NextRequest, NextResponse } from "next/server";
import { getVaultPath, setVaultPath, initVault } from "@/lib/vault";

export async function GET() {
  const vaultPath = await getVaultPath();
  return NextResponse.json({ vaultPath });
}

export async function POST(req: NextRequest) {
  try {
    const { vaultPath } = await req.json();
    if (!vaultPath || typeof vaultPath !== "string") {
      return NextResponse.json({ error: "vaultPath is required" }, { status: 400 });
    }
    await setVaultPath(vaultPath);
    const created = await initVault(vaultPath);
    return NextResponse.json({ vaultPath, created });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

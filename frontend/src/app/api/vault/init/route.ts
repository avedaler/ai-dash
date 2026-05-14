import { NextResponse } from "next/server";
import { getVaultPath, initVault } from "@/lib/vault";

export async function POST() {
  try {
    const vaultPath = await getVaultPath();
    const created = await initVault(vaultPath);
    return NextResponse.json({ vaultPath, created });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

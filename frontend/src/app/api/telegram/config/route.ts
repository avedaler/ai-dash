import { NextRequest, NextResponse } from "next/server";
import { getTelegramConfig, setTelegramConfig } from "@/lib/telegram-config";

export async function GET() {
  const config = await getTelegramConfig();
  return NextResponse.json({
    hasToken: !!config.botToken,
    botToken: config.botToken ? config.botToken.slice(0, 6) + "..." + config.botToken.slice(-4) : "",
    chatId: config.chatId,
    enabled: config.enabled,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const update: Partial<{ botToken: string; chatId: string; enabled: boolean }> = {};

    if (typeof body.botToken === "string" && body.botToken && !body.botToken.includes("...")) {
      update.botToken = body.botToken;

      // Verify the token by calling getMe
      const res = await fetch(`https://api.telegram.org/bot${body.botToken}/getMe`);
      const data = await res.json();
      if (!data.ok) {
        return NextResponse.json({ error: "Invalid bot token" }, { status: 400 });
      }
    }

    if (typeof body.chatId === "string") update.chatId = body.chatId;
    if (typeof body.enabled === "boolean") update.enabled = body.enabled;

    const config = await setTelegramConfig(update);
    return NextResponse.json({
      hasToken: !!config.botToken,
      botToken: config.botToken ? config.botToken.slice(0, 6) + "..." + config.botToken.slice(-4) : "",
      chatId: config.chatId,
      enabled: config.enabled,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

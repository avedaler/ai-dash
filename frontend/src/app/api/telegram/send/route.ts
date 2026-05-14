import { NextRequest, NextResponse } from "next/server";
import { getTelegramConfig } from "@/lib/telegram-config";

export async function POST(req: NextRequest) {
  const config = await getTelegramConfig();

  if (!config.botToken || !config.enabled) {
    return NextResponse.json({ error: "Telegram not configured or disabled" }, { status: 400 });
  }

  if (!config.chatId) {
    return NextResponse.json({ error: "No chat ID — send /start in Telegram first" }, { status: 400 });
  }

  try {
    const { text } = await req.json();
    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "Missing text" }, { status: 400 });
    }

    const chatId = /^\d+$/.test(config.chatId) ? Number(config.chatId) : config.chatId;
    const res = await fetch(`https://api.telegram.org/bot${config.botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
    });
    const data = await res.json();

    if (!data.ok) {
      return NextResponse.json({ error: data.description || "Send failed" }, { status: 500 });
    }

    return NextResponse.json({ sent: true, messageId: data.result?.message_id });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getTelegramConfig, setTelegramConfig } from "@/lib/telegram-config";
import { getAIConfig } from "@/lib/ai-config";
import { getVaultPath } from "@/lib/vault";
import { appendToFile } from "@/lib/vault";
import fs from "fs/promises";
import path from "path";

interface TgMessage {
  message_id: number;
  chat: { id: number; type: string };
  from?: { id: number; first_name?: string; username?: string };
  date: number;
  text?: string;
  caption?: string;
  photo?: { file_id: string; width: number; height: number }[];
  document?: { file_id: string; file_name?: string; mime_type?: string };
  voice?: { file_id: string; duration: number };
  audio?: { file_id: string; file_name?: string };
  video?: { file_id: string; file_name?: string };
}

interface TgUpdate {
  update_id: number;
  message?: TgMessage;
}

async function downloadTgFile(botToken: string, fileId: string, saveName: string): Promise<string | null> {
  try {
    const fileRes = await fetch(`https://api.telegram.org/bot${botToken}/getFile?file_id=${fileId}`);
    const fileData = await fileRes.json();
    if (!fileData.ok || !fileData.result?.file_path) return null;

    const downloadUrl = `https://api.telegram.org/file/bot${botToken}/${fileData.result.file_path}`;
    const resp = await fetch(downloadUrl);
    const buffer = Buffer.from(await resp.arrayBuffer());

    const vaultPath = await getVaultPath();
    const attachDir = path.join(vaultPath, "01_Inbox/Attachments");
    await fs.mkdir(attachDir, { recursive: true });

    const ext = path.extname(fileData.result.file_path) || path.extname(saveName) || "";
    const finalName = `tg_${Date.now()}${ext}`;
    await fs.writeFile(path.join(attachDir, finalName), buffer);

    return `01_Inbox/Attachments/${finalName}`;
  } catch {
    return null;
  }
}

async function transcribeVoice(botToken: string, fileId: string): Promise<string | null> {
  try {
    const aiConfig = await getAIConfig();
    if (!aiConfig.openaiKey) return null;

    const fileRes = await fetch(`https://api.telegram.org/bot${botToken}/getFile?file_id=${fileId}`);
    const fileData = await fileRes.json();
    if (!fileData.ok || !fileData.result?.file_path) return null;

    const downloadUrl = `https://api.telegram.org/file/bot${botToken}/${fileData.result.file_path}`;
    const audioResp = await fetch(downloadUrl);
    const audioBuffer = await audioResp.arrayBuffer();

    const ext = path.extname(fileData.result.file_path) || ".ogg";
    const blob = new Blob([audioBuffer], { type: "audio/ogg" });

    const form = new FormData();
    form.append("file", blob, `voice${ext}`);
    form.append("model", "whisper-1");

    const baseUrl = aiConfig.openaiBaseUrl || "https://api.openai.com/v1";
    const res = await fetch(`${baseUrl}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${aiConfig.openaiKey}` },
      body: form,
    });

    if (!res.ok) return null;
    const data = await res.json();
    return data.text?.trim() || null;
  } catch {
    return null;
  }
}

function formatCapture(text: string, type: string, attachmentPath?: string): string {
  const now = new Date().toISOString().slice(0, 16).replace("T", " ");
  let entry = `\n## [${type.toUpperCase()}] ${now}\n\n${text}\n`;
  if (attachmentPath) {
    entry += `\n![attachment](${attachmentPath})\n`;
  }
  return entry;
}

export async function POST() {
  const config = await getTelegramConfig();

  if (!config.botToken || !config.enabled) {
    return NextResponse.json({ error: "Telegram not configured or disabled" }, { status: 400 });
  }

  try {
    const url = `https://api.telegram.org/bot${config.botToken}/getUpdates?offset=${config.lastUpdateId + 1}&timeout=1&allowed_updates=["message"]`;
    const res = await fetch(url);
    const data = await res.json();

    if (!data.ok) {
      return NextResponse.json({ error: "Telegram API error" }, { status: 500 });
    }

    const updates: TgUpdate[] = data.result || [];
    const newMessages: { text: string; type: string; date: string; attachment?: string; from?: string }[] = [];

    for (const update of updates) {
      const msg = update.message;
      if (!msg) continue;

      // Auto-detect chat ID from first message
      if (!config.chatId) {
        config.chatId = String(msg.chat.id);
        await setTelegramConfig({ chatId: config.chatId });
      }

      let text = msg.text || msg.caption || "";
      let type = "NOTE";
      let attachmentPath: string | null = null;

      // Parse type from commands
      if (text.startsWith("/idea")) {
        type = "IDEA";
        text = text.replace(/^\/idea\s*/, "").trim();
      } else if (text.startsWith("/task")) {
        type = "TASK";
        text = text.replace(/^\/task\s*/, "").trim();
      } else if (text.startsWith("/thought")) {
        type = "THOUGHT";
        text = text.replace(/^\/thought\s*/, "").trim();
      } else if (text.startsWith("/note")) {
        type = "NOTE";
        text = text.replace(/^\/note\s*/, "").trim();
      } else if (text.startsWith("/start")) {
        // Send welcome, skip capture
        await fetch(`https://api.telegram.org/bot${config.botToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: msg.chat.id,
            text: "🧠 Mind OS connected!\n\nSend me anything to capture it.\n\nCommands:\n/idea - Save as idea\n/task - Save as task\n/thought - Save as thought\n/note - Save as note\n\nPhotos, docs & voice notes are saved to your vault.",
          }),
        });
        await setTelegramConfig({ lastUpdateId: update.update_id });
        continue;
      } else if (text) {
        type = "THOUGHT";
      }

      // Handle media
      if (msg.photo && msg.photo.length > 0) {
        const largest = msg.photo[msg.photo.length - 1];
        attachmentPath = await downloadTgFile(config.botToken, largest.file_id, "photo.jpg");
        if (!text) text = "Photo from Telegram";
      } else if (msg.document) {
        attachmentPath = await downloadTgFile(config.botToken, msg.document.file_id, msg.document.file_name || "document");
        if (!text) text = `File: ${msg.document.file_name || "document"}`;
      } else if (msg.voice) {
        attachmentPath = await downloadTgFile(config.botToken, msg.voice.file_id, "voice.ogg");
        const transcript = await transcribeVoice(config.botToken, msg.voice.file_id);
        if (transcript) {
          text = transcript;
          if (!type || type === "NOTE") type = "THOUGHT";
        } else if (!text) {
          text = "Voice note from Telegram";
        }
      } else if (msg.audio) {
        attachmentPath = await downloadTgFile(config.botToken, msg.audio.file_id, msg.audio.file_name || "audio.mp3");
        if (!text) text = `Audio: ${msg.audio.file_name || "audio"}`;
      } else if (msg.video) {
        attachmentPath = await downloadTgFile(config.botToken, msg.video.file_id, msg.video.file_name || "video.mp4");
        if (!text) text = `Video: ${msg.video.file_name || "video"}`;
      }

      if (text) {
        const md = formatCapture(text, type, attachmentPath || undefined);
        await appendToFile("01_Inbox/Raw_Thoughts.md", md);

        const date = new Date(msg.date * 1000).toISOString();
        newMessages.push({
          text,
          type: type.toLowerCase(),
          date,
          attachment: attachmentPath || undefined,
          from: msg.from?.first_name || msg.from?.username || "Telegram",
        });
      }

      await setTelegramConfig({ lastUpdateId: update.update_id });
    }

    return NextResponse.json({
      processed: newMessages.length,
      messages: newMessages,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

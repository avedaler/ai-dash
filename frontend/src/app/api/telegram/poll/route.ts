import { NextResponse } from "next/server";
import { getTelegramConfig, setTelegramConfig } from "@/lib/telegram-config";
import { getAIConfig } from "@/lib/ai-config";
import { getVaultPath } from "@/lib/vault";
import { appendToFile } from "@/lib/vault";
import { triageCapture } from "@/lib/capture-triage";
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

async function sendTgReply(botToken: string, chatId: number | string, text: string) {
  try {
    const id = typeof chatId === "string" && /^\d+$/.test(chatId) ? Number(chatId) : chatId;
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: id, text }),
    });
  } catch { /* silent */ }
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
    const newMessages: { text: string; type: string; date: string; attachment?: string; from?: string; actionResult?: string }[] = [];

    for (const update of updates) {
      const msg = update.message;
      if (!msg) continue;

      // Auto-detect chat ID from first message
      if (!config.chatId) {
        config.chatId = String(msg.chat.id);
        await setTelegramConfig({ chatId: config.chatId });
      }

      let text = msg.text || msg.caption || "";
      let forceType: string | null = null;
      let attachmentPath: string | null = null;

      // Parse type from commands
      if (text.startsWith("/idea")) {
        forceType = "IDEA";
        text = text.replace(/^\/idea\s*/, "").trim();
      } else if (text.startsWith("/task")) {
        forceType = "TASK";
        text = text.replace(/^\/task\s*/, "").trim();
      } else if (text.startsWith("/thought")) {
        forceType = "THOUGHT";
        text = text.replace(/^\/thought\s*/, "").trim();
      } else if (text.startsWith("/note")) {
        forceType = "NOTE";
        text = text.replace(/^\/note\s*/, "").trim();
      } else if (text.startsWith("/start")) {
        await fetch(`https://api.telegram.org/bot${config.botToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: msg.chat.id,
            text: "🧠 Mind OS connected!\n\nSend me anything — I'll auto-analyze and route it.\n\nCommands:\n/idea - Force save as idea\n/task - Force save as task\n/thought - Force save as thought\n/note - Force save as note\n\nOr just send text/voice/photos and AI will figure out what to do.",
          }),
        });
        await setTelegramConfig({ lastUpdateId: update.update_id });
        continue;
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

      if (!text) {
        await setTelegramConfig({ lastUpdateId: update.update_id });
        continue;
      }

      const date = new Date(msg.date * 1000).toISOString();
      let type = forceType || "THOUGHT";
      let actionResult: string | null = null;

      // AI triage — analyze the message and execute actions
      if (!forceType) {
        try {
          const triage = await triageCapture(text);
          type = triage.type.toUpperCase();
          actionResult = triage.actionResult;

          // Save to inbox with correct type (triage already executed actions)
          const now = new Date().toISOString().slice(0, 16).replace("T", " ");
          let entry = `\n## [${type}] ${now}\n\n${triage.content}\n`;
          if (attachmentPath) entry += `\n![attachment](${attachmentPath})\n`;
          // Only save to inbox if triage didn't already save it (tasks get saved by triage)
          if (type !== "TASK" || !triage.action?.create_task) {
            await appendToFile("01_Inbox/Raw_Thoughts.md", entry);
          }

          // Reply to Telegram with confirmation
          if (actionResult && config.chatId) {
            await sendTgReply(config.botToken, config.chatId, `✅ ${actionResult}`);
          }
        } catch {
          // AI triage failed, save as raw capture
          const now = new Date().toISOString().slice(0, 16).replace("T", " ");
          let entry = `\n## [${type}] ${now}\n\n${text}\n`;
          if (attachmentPath) entry += `\n![attachment](${attachmentPath})\n`;
          await appendToFile("01_Inbox/Raw_Thoughts.md", entry);
        }
      } else {
        // Forced type via command — save directly
        const now = new Date().toISOString().slice(0, 16).replace("T", " ");
        let entry = `\n## [${type}] ${now}\n\n${text}\n`;
        if (attachmentPath) entry += `\n![attachment](${attachmentPath})\n`;
        await appendToFile("01_Inbox/Raw_Thoughts.md", entry);
      }

      newMessages.push({
        text,
        type: type.toLowerCase(),
        date,
        attachment: attachmentPath || undefined,
        from: msg.from?.first_name || msg.from?.username || "Telegram",
        actionResult: actionResult || undefined,
      });

      await setTelegramConfig({ lastUpdateId: update.update_id });
    }

    return NextResponse.json({
      processed: newMessages.length,
      messages: newMessages,
    });
  } catch (e: unknown) {
    const errMsg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}

"use client";

import { useEffect, useRef, useCallback } from "react";

interface TelegramMessage {
  text: string;
  type: string;
  date: string;
  attachment?: string;
  from?: string;
}

interface PollResult {
  processed: number;
  messages: TelegramMessage[];
}

export function useTelegramSync(onMessages: (msgs: TelegramMessage[]) => void, intervalMs = 5000) {
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const enabledRef = useRef(false);

  const poll = useCallback(async () => {
    if (!enabledRef.current) return;
    try {
      const res = await fetch("/api/telegram/poll", { method: "POST" });
      if (!res.ok) return;
      const data: PollResult = await res.json();
      if (data.processed > 0) {
        onMessages(data.messages);
      }
    } catch {
      // silent — retry next interval
    }
  }, [onMessages]);

  const start = useCallback(() => {
    enabledRef.current = true;
    poll();
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(poll, intervalMs);
  }, [poll, intervalMs]);

  const stop = useCallback(() => {
    enabledRef.current = false;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  return { start, stop };
}

export type { TelegramMessage };

"use client";

import { useEffect, useRef, useCallback } from "react";

const POLL_INTERVAL = 3000;

export function useVaultSync(onChanged: () => void) {
  const lastMtime = useRef<number>(0);
  const callbackRef = useRef(onChanged);
  callbackRef.current = onChanged;

  const check = useCallback(async () => {
    try {
      const res = await fetch("/api/vault/watch");
      const data = await res.json();
      const mtime = data.mtime || 0;
      if (lastMtime.current > 0 && mtime > lastMtime.current) {
        callbackRef.current();
      }
      lastMtime.current = mtime;
    } catch { /* skip */ }
  }, []);

  useEffect(() => {
    check();
    const id = setInterval(check, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [check]);
}

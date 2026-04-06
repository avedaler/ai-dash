"use client";

import { useEffect, useRef, useState } from "react";
import { Search, Bell, LogOut, ShieldCheck, Radio, CheckSquare } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { useUIStore } from "@/stores/uiStore";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import type { Approval, Signal } from "@/types";

export default function Topbar() {
  const { user, logout } = useAuthStore();
  const { setCommandPaletteOpen } = useUIStore();
  const router = useRouter();
  const [showNotifs, setShowNotifs] = useState(false);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [signals, setSignals] = useState<Signal[]>([]);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get<Approval[]>("/api/approvals").then((data) =>
      setApprovals(data.filter((a) => a.status === "pending"))
    );
    api.get<{ items: Signal[] }>("/api/signals?per_page=5").then((r) =>
      setSignals(r.items.filter((s) => !s.read))
    );
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifs(false);
      }
    };
    if (showNotifs) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showNotifs]);

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const totalNotifs = approvals.length + signals.length;

  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-surface px-4">
      <div className="flex items-center gap-3">
        <button
          onClick={() => setCommandPaletteOpen(true)}
          className="flex h-8 items-center gap-2 rounded-md border border-border bg-background px-3 text-sm text-muted hover:text-foreground transition-colors"
        >
          <Search size={14} />
          <span>Search...</span>
          <kbd className="ml-4 rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] font-mono text-muted">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-2">
        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotifs(!showNotifs)}
            className="relative flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-surface-hover hover:text-foreground"
          >
            <Bell size={16} />
            {totalNotifs > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[9px] font-bold text-white">
                {totalNotifs}
              </span>
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 top-full mt-1 w-80 rounded-lg border border-border bg-surface shadow-xl overflow-hidden z-50">
              <div className="border-b border-border px-4 py-2.5">
                <h3 className="text-xs font-semibold">Notifications</h3>
              </div>
              <div className="max-h-72 overflow-auto">
                {approvals.length === 0 && signals.length === 0 && (
                  <p className="px-4 py-6 text-center text-xs text-muted">
                    No new notifications
                  </p>
                )}
                {approvals.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => {
                      setShowNotifs(false);
                      router.push("/tasks");
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-surface-hover transition-colors"
                  >
                    <ShieldCheck size={14} className="mt-0.5 shrink-0 text-amber-400" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">
                        {a.type.replace("_", " ")} approval pending
                      </p>
                      {a.notes && (
                        <p className="text-[11px] text-muted truncate">{a.notes}</p>
                      )}
                    </div>
                  </button>
                ))}
                {signals.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      setShowNotifs(false);
                      router.push("/signals");
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-surface-hover transition-colors"
                  >
                    <Radio size={14} className="mt-0.5 shrink-0 text-blue-400" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{s.title}</p>
                      <p className="text-[11px] text-muted truncate">{s.type} signal</p>
                    </div>
                  </button>
                ))}
              </div>
              <div className="border-t border-border px-4 py-2">
                <button
                  onClick={() => {
                    setShowNotifs(false);
                    router.push("/tasks");
                  }}
                  className="text-xs text-accent hover:text-accent-hover"
                >
                  View all approvals
                </button>
              </div>
            </div>
          )}
        </div>

        {user && (
          <div className="flex items-center gap-2 ml-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/20 text-xs font-medium text-accent">
              {user.name?.[0]?.toUpperCase() || "U"}
            </div>
            <span className="text-sm text-muted hidden sm:block">
              {user.name}
            </span>
            <button
              onClick={handleLogout}
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-surface-hover hover:text-foreground ml-1"
              title="Log out"
            >
              <LogOut size={14} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

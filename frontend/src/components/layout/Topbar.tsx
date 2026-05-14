"use client";

import { Search } from "lucide-react";
import { useUIStore } from "@/stores/uiStore";

export default function Topbar() {
  const { setCommandPaletteOpen } = useUIStore();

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
        <div className="flex items-center gap-2 ml-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/20 text-xs font-medium text-accent">
            D
          </div>
          <span className="text-sm text-muted hidden sm:block">Daler</span>
        </div>
      </div>
    </header>
  );
}

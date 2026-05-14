"use client";

import { useState } from "react";
import { Search, LogOut } from "lucide-react";
import { useUIStore } from "@/stores/uiStore";
import { useAuth } from "@/contexts/AuthContext";

export default function Topbar() {
  const { setCommandPaletteOpen } = useUIStore();
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const displayName = user?.displayName || "User";
  const initial = displayName.charAt(0).toUpperCase();
  const photoURL = user?.photoURL;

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

      <div className="relative">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-surface-hover transition-colors"
        >
          {photoURL ? (
            <img src={photoURL} alt={displayName} className="h-7 w-7 rounded-full" referrerPolicy="no-referrer" />
          ) : (
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/20 text-xs font-medium text-accent">
              {initial}
            </div>
          )}
          <span className="text-sm text-muted hidden sm:block">{displayName}</span>
        </button>

        {menuOpen && (
          <div className="absolute right-0 top-full mt-1 z-50 w-48 rounded-lg border border-border bg-surface shadow-lg py-1">
            <div className="px-3 py-2 border-b border-border">
              <p className="text-xs font-medium truncate">{displayName}</p>
              <p className="text-[10px] text-muted truncate">{user?.email}</p>
            </div>
            <button
              onClick={() => { setMenuOpen(false); signOut(); }}
              className="flex items-center gap-2 w-full px-3 py-2 text-xs text-red-400 hover:bg-surface-hover transition-colors"
            >
              <LogOut size={12} />
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

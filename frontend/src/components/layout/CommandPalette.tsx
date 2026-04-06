"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  MessageSquare,
  Radio,
  Brain,
  CheckSquare,
  GitBranch,
  Bot,
  FolderKanban,
  Settings,
  Search,
  Inbox,
} from "lucide-react";
import { useUIStore } from "@/stores/uiStore";

const COMMANDS = [
  { label: "Home", href: "/", icon: LayoutDashboard, section: "Pages" },
  { label: "Chat", href: "/chat", icon: MessageSquare, section: "Pages" },
  { label: "Capture", href: "/capture", icon: Inbox, section: "Pages" },
  { label: "Signals", href: "/signals", icon: Radio, section: "Pages" },
  { label: "Memory", href: "/memory", icon: Brain, section: "Pages" },
  { label: "Tasks", href: "/tasks", icon: CheckSquare, section: "Pages" },
  { label: "Workflows", href: "/workflows", icon: GitBranch, section: "Pages" },
  { label: "Agents", href: "/agents", icon: Bot, section: "Pages" },
  { label: "Projects", href: "/projects", icon: FolderKanban, section: "Pages" },
  { label: "Settings", href: "/settings", icon: Settings, section: "Pages" },
  { label: "Chat with Asita", href: "/chat?agent=asita", icon: Bot, section: "Agents" },
  { label: "Chat with Thinklog", href: "/chat?agent=thinklog", icon: Bot, section: "Agents" },
  { label: "Chat with Intelflow", href: "/chat?agent=intelflow", icon: Bot, section: "Agents" },
];

export default function CommandPalette() {
  const { commandPaletteOpen: open, setCommandPaletteOpen: setOpen } = useUIStore();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        useUIStore.getState().toggleCommandPalette();
      }
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setOpen]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const filtered = COMMANDS.filter(
    (cmd) =>
      cmd.label.toLowerCase().includes(query.toLowerCase()) ||
      cmd.section.toLowerCase().includes(query.toLowerCase())
  );

  const sections = Array.from(new Set(filtered.map((c) => c.section)));

  const handleSelect = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(prev + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && filtered[selectedIndex]) {
      handleSelect(filtered[selectedIndex].href);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => setOpen(false)}
      />
      <div className="relative w-full max-w-lg rounded-xl border border-border bg-surface shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search size={16} className="text-muted" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search commands..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted outline-none"
          />
          <kbd className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-mono text-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-72 overflow-auto p-2">
          {filtered.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-muted">
              No results found
            </p>
          )}
          {sections.map((section) => (
            <div key={section}>
              <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                {section}
              </p>
              {filtered
                .filter((c) => c.section === section)
                .map((cmd) => {
                  const globalIdx = filtered.indexOf(cmd);
                  return (
                    <button
                      key={cmd.href}
                      onClick={() => handleSelect(cmd.href)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                        globalIdx === selectedIndex
                          ? "bg-accent/15 text-accent"
                          : "text-foreground hover:bg-surface-hover"
                      }`}
                    >
                      <cmd.icon size={16} className="shrink-0" />
                      <span>{cmd.label}</span>
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

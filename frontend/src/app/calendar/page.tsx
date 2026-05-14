"use client";

import { useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, FolderOpen, Loader2, Zap } from "lucide-react";
import Badge from "@/components/ui/Badge";
import { vault } from "@/lib/vault-client";
import { useVaultSync } from "@/hooks/useVaultSync";

interface CalendarTask {
  id: string;
  title: string;
  date: string;
  type: "task" | "project_due" | "review";
  status?: string;
  source: string;
}

function getDaysInMonth(year: number, month: number): Date[] {
  const days: Date[] = [];
  const d = new Date(year, month, 1);
  while (d.getMonth() === month) {
    days.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return days;
}

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function CalendarPage() {
  const [tasks, setTasks] = useState<CalendarTask[]>([]);
  const [vaultReady, setVaultReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const days = getDaysInMonth(year, month);
  const today = dateKey(new Date());

  const firstDayOfWeek = (new Date(year, month, 1).getDay() + 6) % 7;

  const loadFromVault = async () => {
    setLoading(true);
    try {
      await vault.getConfig();
      setVaultReady(true);
      const loaded: CalendarTask[] = [];

      try {
        const raw = await vault.read("01_Inbox/Raw_Thoughts.md");
        const sections = raw.raw.split(/\n## \[/).filter(Boolean);
        for (const section of sections) {
          const match = section.match(/^TASK\]\s*(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})\s*\n+([\s\S]*?)$/);
          if (!match) continue;
          loaded.push({
            id: crypto.randomUUID(),
            title: match[3].trim().split("\n")[0],
            date: match[1],
            type: "task",
            source: "Inbox",
          });
        }
      } catch { /* no inbox */ }

      try {
        const { entries } = await vault.list("02_Projects");
        for (const file of entries.filter((e) => e.name.endsWith(".md"))) {
          try {
            const doc = await vault.read(file.path);
            if (doc.frontmatter.due_date) {
              loaded.push({
                id: file.path,
                title: doc.frontmatter.title || file.name.replace(".md", "").replace(/_/g, " "),
                date: doc.frontmatter.due_date,
                type: "project_due",
                status: doc.frontmatter.status,
                source: "Projects",
              });
            }
          } catch { /* skip */ }
        }
      } catch { /* no projects */ }

      try {
        const { entries } = await vault.list("06_Reviews");
        for (const file of entries.filter((e) => e.name.endsWith(".md"))) {
          try {
            const doc = await vault.read(file.path);
            if (doc.frontmatter.week) {
              loaded.push({
                id: file.path,
                title: `Weekly Review — ${doc.frontmatter.week}`,
                date: doc.frontmatter.week,
                type: "review",
                source: "Reviews",
              });
            }
          } catch { /* skip */ }
        }
      } catch { /* no reviews */ }

      setTasks(loaded);
    } catch {
      // vault not ready
    } finally {
      setLoading(false);
    }
  };

  useVaultSync(loadFromVault);
  useEffect(() => { loadFromVault(); }, []);

  const tasksByDate = tasks.reduce<Record<string, CalendarTask[]>>((acc, t) => {
    (acc[t.date] ??= []).push(t);
    return acc;
  }, {});

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const goToday = () => { setCurrentDate(new Date()); setSelectedDate(today); };

  const selectedTasks = selectedDate ? (tasksByDate[selectedDate] || []) : [];

  const TYPE_COLOR: Record<string, string> = {
    task: "bg-amber-400",
    project_due: "bg-accent",
    review: "bg-emerald-400",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold">Calendar</h1>
          <p className="text-sm text-muted mt-1">Tasks, deadlines & reviews at a glance</p>
        </div>
        <div className="flex items-center gap-2">
          {vaultReady && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-400 mr-2">
              <FolderOpen size={12} />
              Vault
            </div>
          )}
          <button
            onClick={goToday}
            className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover hover:text-foreground transition-colors"
          >
            Today
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="animate-spin text-muted" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">
          {/* Calendar Grid */}
          <div className="rounded-lg border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-4">
              <button onClick={prevMonth} className="p-1.5 rounded-md text-muted hover:bg-surface-hover hover:text-foreground transition-colors">
                <ChevronLeft size={16} />
              </button>
              <h2 className="text-sm font-medium">
                {new Date(year, month).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </h2>
              <button onClick={nextMonth} className="p-1.5 rounded-md text-muted hover:bg-surface-hover hover:text-foreground transition-colors">
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-px">
              {WEEKDAYS.map((d) => (
                <div key={d} className="text-center text-[10px] font-medium text-muted py-2">{d}</div>
              ))}

              {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                <div key={`pad-${i}`} />
              ))}

              {days.map((day) => {
                const key = dateKey(day);
                const dayTasks = tasksByDate[key] || [];
                const isToday = key === today;
                const isSelected = key === selectedDate;

                return (
                  <button
                    key={key}
                    onClick={() => setSelectedDate(key)}
                    className={`relative rounded-md p-1.5 min-h-[56px] text-left transition-colors ${
                      isSelected
                        ? "bg-accent/15 border border-accent/30"
                        : isToday
                          ? "bg-surface-hover border border-border"
                          : "hover:bg-surface-hover border border-transparent"
                    }`}
                  >
                    <span className={`text-xs ${isToday ? "font-bold text-accent" : "text-muted"}`}>
                      {day.getDate()}
                    </span>
                    {dayTasks.length > 0 && (
                      <div className="flex flex-wrap gap-0.5 mt-1">
                        {dayTasks.slice(0, 3).map((t) => (
                          <div
                            key={t.id}
                            className={`h-1.5 w-1.5 rounded-full ${TYPE_COLOR[t.type] || "bg-muted"}`}
                            title={t.title}
                          />
                        ))}
                        {dayTasks.length > 3 && (
                          <span className="text-[8px] text-muted">+{dayTasks.length - 3}</span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-4 mt-4 pt-3 border-t border-border">
              <div className="flex items-center gap-1.5 text-[10px] text-muted">
                <div className="h-2 w-2 rounded-full bg-amber-400" /> Tasks
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-muted">
                <div className="h-2 w-2 rounded-full bg-accent" /> Project Due
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-muted">
                <div className="h-2 w-2 rounded-full bg-emerald-400" /> Reviews
              </div>
            </div>
          </div>

          {/* Day Detail Panel */}
          <div className="rounded-lg border border-border bg-surface p-4">
            <div className="flex items-center gap-2 mb-3">
              <CalendarDays size={14} className="text-accent" />
              <h3 className="text-sm font-medium">
                {selectedDate
                  ? new Date(selectedDate + "T00:00:00").toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "short",
                      day: "numeric",
                    })
                  : "Select a day"}
              </h3>
            </div>

            {selectedDate && selectedTasks.length === 0 && (
              <p className="text-xs text-muted py-8 text-center">Nothing scheduled</p>
            )}

            <div className="space-y-2">
              {selectedTasks.map((t) => (
                <div key={t.id} className="flex items-start gap-2 rounded-md border border-border bg-background p-2.5">
                  <div className={`mt-1 h-2 w-2 rounded-full shrink-0 ${TYPE_COLOR[t.type] || "bg-muted"}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium">{t.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="default">{t.type.replace("_", " ")}</Badge>
                      <span className="text-[10px] text-muted">{t.source}</span>
                      {t.status && <Badge variant="info">{t.status}</Badge>}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {!selectedDate && (
              <div className="flex flex-col items-center justify-center py-8 text-muted">
                <Zap size={20} className="mb-2 opacity-40" />
                <p className="text-xs">Click a day to see details</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

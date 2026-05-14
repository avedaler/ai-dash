"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Inbox,
  FolderKanban,
  Lightbulb,
  Scale,
  CalendarDays,
  Zap,
  MessageSquare,
  ArrowRight,
  Target,
  Loader2,
} from "lucide-react";
import WidgetCard from "@/components/ui/WidgetCard";
import Badge from "@/components/ui/Badge";
import { vault } from "@/lib/vault-client";
import { useVaultSync } from "@/hooks/useVaultSync";

interface DashStats {
  inboxCount: number;
  projectCount: number;
  ideaCount: number;
  decisionCount: number;
  recentCaptures: { content: string; type: string }[];
  activeProjects: { name: string; progress: number; status: string }[];
  pendingDecisions: { title: string; context: string }[];
}

export default function HomePage() {
  const router = useRouter();
  const [stats, setStats] = useState<DashStats | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    setLoading(true);
    const s: DashStats = {
      inboxCount: 0,
      projectCount: 0,
      ideaCount: 0,
      decisionCount: 0,
      recentCaptures: [],
      activeProjects: [],
      pendingDecisions: [],
    };

    try {
      await vault.getConfig();

      // Load captures
      try {
        const doc = await vault.read("01_Inbox/Raw_Thoughts.md");
        const sections = doc.raw.split(/\n## \[/).filter(Boolean);
        s.inboxCount = sections.length;
        for (const sec of sections.slice(-3).reverse()) {
          const match = sec.match(/^([A-Z]+)\]\s*\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}\s*\n+([\s\S]*?)$/);
          if (match) {
            s.recentCaptures.push({ content: match[2].trim(), type: match[1].toLowerCase() });
          }
        }
      } catch { /* no captures */ }

      // Load projects
      try {
        const { entries } = await vault.list("02_Projects");
        const mdFiles = entries.filter((e) => e.name.endsWith(".md"));
        s.projectCount = mdFiles.length;
        for (const file of mdFiles.slice(0, 3)) {
          try {
            const doc = await vault.read(file.path);
            const name = doc.frontmatter.title || file.name.replace(".md", "").replace(/_/g, " ");
            const progress = parseInt(doc.frontmatter.progress || "0", 10);
            const status = doc.frontmatter.status || "active";
            if (status === "active") {
              s.activeProjects.push({ name, progress, status });
            }
          } catch { /* skip */ }
        }
      } catch { /* no projects */ }

      // Load ideas
      try {
        const { entries } = await vault.list("03_Ideas");
        s.ideaCount = entries.filter((e) => e.name.endsWith(".md")).length;
      } catch { /* no ideas */ }

      // Load decisions
      try {
        const doc = await vault.read("04_Decisions/Decision_Log.md");
        const sections = doc.raw.split(/\n## /).filter(Boolean);
        s.decisionCount = sections.length;
        for (const sec of sections) {
          const lines = sec.split("\n");
          const title = lines[0]?.replace(/^#+\s*/, "").trim();
          let status = "";
          let context = "";
          for (const line of lines) {
            if (line.startsWith("**Status:**")) status = line.replace("**Status:**", "").trim().toLowerCase();
            if (line.startsWith("### Context")) {
              const idx = lines.indexOf(line);
              context = lines.slice(idx + 2, idx + 4).join(" ").trim();
            }
          }
          if (status === "pending" && title) {
            s.pendingDecisions.push({ title, context });
          }
        }
      } catch { /* no decisions */ }
    } catch {
      // vault not configured
    }

    setStats(s);
    setLoading(false);
  };

  useVaultSync(loadDashboard);
  useEffect(() => { loadDashboard(); }, []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={24} className="animate-spin text-muted" />
      </div>
    );
  }

  const s = stats!;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">{greeting}, Daler</h1>
          <p className="text-sm text-muted mt-1">Here&apos;s what&apos;s on your mind</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => router.push("/capture")}
            className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <Zap size={14} />
            Quick Capture
          </button>
          <button
            onClick={() => router.push("/chat")}
            className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
          >
            <MessageSquare size={14} />
            AI Chat
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <button onClick={() => router.push("/capture")} className="text-left">
          <WidgetCard title="Inbox" icon={Inbox} value={s.inboxCount} subtitle="Captures" />
        </button>
        <button onClick={() => router.push("/projects")} className="text-left">
          <WidgetCard title="Projects" icon={FolderKanban} value={s.projectCount} subtitle="In vault" />
        </button>
        <button onClick={() => router.push("/ideas")} className="text-left">
          <WidgetCard title="Ideas" icon={Lightbulb} value={s.ideaCount} subtitle="In vault" />
        </button>
        <button onClick={() => router.push("/decisions")} className="text-left">
          <WidgetCard title="Decisions" icon={Scale} value={s.decisionCount} subtitle="Logged" />
        </button>
        <button onClick={() => router.push("/calendar")} className="text-left">
          <WidgetCard title="Calendar" icon={CalendarDays} value="—" subtitle="Schedule" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Inbox */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-muted">Recent Captures</h3>
            <button onClick={() => router.push("/capture")} className="text-xs text-accent hover:text-accent-hover">
              View all <ArrowRight size={10} className="inline" />
            </button>
          </div>
          <div className="space-y-3">
            {s.recentCaptures.map((c, i) => (
              <div key={i} className="flex items-start gap-2 rounded-md p-1.5 -mx-1.5 hover:bg-surface-hover transition-colors">
                <Zap size={14} className="mt-0.5 shrink-0 text-amber-400" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm truncate">{c.content}</p>
                  <Badge variant="default">{c.type}</Badge>
                </div>
              </div>
            ))}
            {s.recentCaptures.length === 0 && <p className="text-sm text-muted">Inbox zero</p>}
          </div>
        </div>

        {/* Active Projects */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-muted">Active Projects</h3>
            <button onClick={() => router.push("/projects")} className="text-xs text-accent hover:text-accent-hover">
              View all <ArrowRight size={10} className="inline" />
            </button>
          </div>
          <div className="space-y-3">
            {s.activeProjects.map((p, i) => (
              <div key={i} className="rounded-md p-1.5 -mx-1.5 hover:bg-surface-hover transition-colors">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-medium truncate">{p.name}</p>
                  <span className="text-xs text-muted shrink-0 ml-2">{p.progress}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-hover overflow-hidden">
                  <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${p.progress}%` }} />
                </div>
              </div>
            ))}
            {s.activeProjects.length === 0 && <p className="text-sm text-muted">No active projects</p>}
          </div>
        </div>

        {/* Pending Decisions */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-muted">Pending Decisions</h3>
            <button onClick={() => router.push("/decisions")} className="text-xs text-accent hover:text-accent-hover">
              View all <ArrowRight size={10} className="inline" />
            </button>
          </div>
          <div className="space-y-3">
            {s.pendingDecisions.map((d, i) => (
              <div key={i} className="flex items-start gap-2 rounded-md p-1.5 -mx-1.5 hover:bg-surface-hover transition-colors">
                <Scale size={14} className="mt-0.5 shrink-0 text-blue-400" />
                <div className="min-w-0">
                  <p className="text-sm truncate">{d.title}</p>
                  <p className="text-xs text-muted truncate">{d.context}</p>
                </div>
              </div>
            ))}
            {s.pendingDecisions.length === 0 && <p className="text-sm text-muted">All clear</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

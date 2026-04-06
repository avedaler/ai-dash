"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bot,
  CheckSquare,
  Radio,
  ShieldCheck,
  Brain,
  FolderKanban,
  Activity,
  TrendingUp,
  MessageSquare,
  GitBranch,
  Check,
  X,
  Play,
  ArrowRight,
} from "lucide-react";
import WidgetCard from "@/components/ui/WidgetCard";
import Badge from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { DashboardSummary, Signal, Task, Approval, Workflow, Agent } from "@/types";

export default function HomePage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    api.get<DashboardSummary>("/api/dashboard/summary").then(setSummary);
    api.get<{ items: Signal[] }>("/api/signals?per_page=5").then((r) => setSignals(r.items));
    api.get<Task[]>("/api/tasks").then((t) => setTasks(t.filter((x) => x.status !== "done" && x.status !== "cancelled").slice(0, 5)));
    api.get<Approval[]>("/api/approvals").then((a) => setApprovals(a.filter((x) => x.status === "pending")));
    api.get<Workflow[]>("/api/workflows").then((w) => setWorkflows(w.filter((x) => x.status === "active" || x.status === "paused").slice(0, 3)));
    api.get<Agent[]>("/api/agents").then(setAgents);
  }, []);

  const resolveApproval = async (id: string, status: "approved" | "rejected") => {
    try {
      await api.post(`/api/approvals/${id}/resolve`, { status });
      setApprovals((prev) => prev.filter((a) => a.id !== id));
      toast.add("success", `Approval ${status}`);
    } catch {
      toast.add("error", "Failed to resolve approval");
    }
  };

  const startTask = async (task: Task) => {
    try {
      await api.put(`/api/tasks/${task.id}`, { status: "in_progress" });
      setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, status: "in_progress" as const } : t));
      toast.add("success", "Task started");
    } catch {
      toast.add("error", "Failed to update task");
    }
  };

  const urgencyDot = (u: string) => {
    if (u === "critical") return "bg-red-500";
    if (u === "high") return "bg-amber-500";
    if (u === "medium") return "bg-blue-500";
    return "bg-zinc-500";
  };

  const urgencyVariant = (u: string) => {
    if (u === "critical") return "danger";
    if (u === "high") return "warning";
    if (u === "medium") return "info";
    return "default";
  };

  const priorityVariant = (p: string) => {
    if (p === "critical") return "danger";
    if (p === "high") return "warning";
    if (p === "medium") return "info";
    return "default";
  };

  const statusDot: Record<string, string> = {
    active: "bg-emerald-500",
    idle: "bg-zinc-500",
    error: "bg-red-500",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Command Center</h1>
          <p className="text-sm text-muted mt-1">What matters right now</p>
        </div>
        <button
          onClick={() => router.push("/chat")}
          className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
        >
          <MessageSquare size={14} />
          Open Chat
        </button>
      </div>

      {/* Stats grid — clickable */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <button onClick={() => router.push("/agents")} className="text-left">
          <WidgetCard title="Active Agents" icon={Bot} value={summary?.active_agents ?? "—"} subtitle="Online and operational" />
        </button>
        <button onClick={() => router.push("/tasks")} className="text-left">
          <WidgetCard title="Pending Tasks" icon={CheckSquare} value={summary?.pending_tasks ?? "—"} subtitle="Awaiting completion" />
        </button>
        <button onClick={() => router.push("/signals")} className="text-left">
          <WidgetCard title="Unread Signals" icon={Radio} value={summary?.unread_signals ?? "—"} subtitle="Require attention" />
        </button>
        <button onClick={() => router.push("/tasks")} className="text-left">
          <WidgetCard title="Pending Approvals" icon={ShieldCheck} value={summary?.pending_approvals ?? "—"} subtitle="Awaiting your review" />
        </button>
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Recent Signals */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-muted">Recent Signals</h3>
            <button onClick={() => router.push("/signals")} className="text-xs text-accent hover:text-accent-hover">
              View all <ArrowRight size={10} className="inline" />
            </button>
          </div>
          <div className="space-y-3">
            {signals.map((s) => (
              <button
                key={s.id}
                onClick={() => router.push("/signals")}
                className="flex items-start gap-2 w-full text-left hover:bg-surface-hover rounded-md p-1.5 -mx-1.5 transition-colors"
              >
                <div className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${urgencyDot(s.urgency)}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm truncate">{s.title}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Badge variant={urgencyVariant(s.urgency) as "danger" | "warning" | "info" | "default"}>{s.urgency}</Badge>
                    <span className="text-xs text-muted">{s.type}</span>
                  </div>
                </div>
              </button>
            ))}
            {signals.length === 0 && <p className="text-sm text-muted">No signals yet</p>}
          </div>
        </div>

        {/* Active Tasks — with inline actions */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-muted">Active Tasks</h3>
            <button onClick={() => router.push("/tasks")} className="text-xs text-accent hover:text-accent-hover">
              View all <ArrowRight size={10} className="inline" />
            </button>
          </div>
          <div className="space-y-2">
            {tasks.map((t) => (
              <div key={t.id} className="flex items-center gap-2 rounded-md p-1.5 -mx-1.5 hover:bg-surface-hover transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate">{t.title}</p>
                  <span className="text-xs text-muted">{t.status.replace("_", " ")}</span>
                </div>
                <Badge variant={priorityVariant(t.priority) as "danger" | "warning" | "info" | "default"}>{t.priority}</Badge>
                {t.status === "pending" && (
                  <button
                    onClick={() => startTask(t)}
                    className="flex h-5 items-center gap-0.5 rounded bg-blue-500/15 px-1.5 text-[10px] font-medium text-blue-400 hover:bg-blue-500/25 shrink-0"
                  >
                    <Play size={8} /> Start
                  </button>
                )}
              </div>
            ))}
            {tasks.length === 0 && <p className="text-sm text-muted">No active tasks</p>}
          </div>
        </div>

        {/* Pending Approvals — with approve/reject */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-muted">Pending Approvals</h3>
            <button onClick={() => router.push("/tasks")} className="text-xs text-accent hover:text-accent-hover">
              View all <ArrowRight size={10} className="inline" />
            </button>
          </div>
          <div className="space-y-2">
            {approvals.map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded-md p-1.5 -mx-1.5">
                <ShieldCheck size={14} className="shrink-0 text-amber-400" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate">{a.type.replace("_", " ")} approval</p>
                  {a.notes && <p className="text-[11px] text-muted truncate">{a.notes}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => resolveApproval(a.id, "approved")}
                    className="flex h-5 w-5 items-center justify-center rounded bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25"
                    title="Approve"
                  >
                    <Check size={10} />
                  </button>
                  <button
                    onClick={() => resolveApproval(a.id, "rejected")}
                    className="flex h-5 w-5 items-center justify-center rounded bg-red-500/15 text-red-400 hover:bg-red-500/25"
                    title="Reject"
                  >
                    <X size={10} />
                  </button>
                </div>
              </div>
            ))}
            {approvals.length === 0 && <p className="text-sm text-muted">No pending approvals</p>}
          </div>
        </div>
      </div>

      {/* Bottom row — workflows + agents + stats */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Active Workflows */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-muted">Active Workflows</h3>
            <button onClick={() => router.push("/workflows")} className="text-xs text-accent hover:text-accent-hover">
              View all <ArrowRight size={10} className="inline" />
            </button>
          </div>
          <div className="space-y-3">
            {workflows.map((wf) => (
              <button
                key={wf.id}
                onClick={() => router.push("/workflows")}
                className="flex items-start gap-2 w-full text-left hover:bg-surface-hover rounded-md p-1.5 -mx-1.5 transition-colors"
              >
                <GitBranch size={14} className="mt-0.5 shrink-0 text-muted" />
                <div className="min-w-0">
                  <p className="text-sm truncate">{wf.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Badge variant={wf.status === "active" ? "success" : "warning"}>{wf.status}</Badge>
                    {wf.steps && <span className="text-xs text-muted">{wf.current_step + 1}/{wf.steps.length} steps</span>}
                  </div>
                </div>
              </button>
            ))}
            {workflows.length === 0 && <p className="text-sm text-muted">No active workflows</p>}
          </div>
        </div>

        {/* Agent Status */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-muted">Agent Status</h3>
            <button onClick={() => router.push("/agents")} className="text-xs text-accent hover:text-accent-hover">
              View all <ArrowRight size={10} className="inline" />
            </button>
          </div>
          <div className="space-y-2">
            {agents.map((a) => (
              <button
                key={a.id}
                onClick={() => router.push(`/chat?agent=${a.slug}`)}
                className="flex items-center gap-3 w-full text-left hover:bg-surface-hover rounded-md p-1.5 -mx-1.5 transition-colors"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 shrink-0">
                  <Bot size={14} className="text-accent" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{a.name}</p>
                  <p className="text-xs text-muted">{a.role}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className={`h-2 w-2 rounded-full ${statusDot[a.status] || "bg-zinc-500"}`} />
                  <span className="text-xs text-muted capitalize">{a.status}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Quick Stats */}
        <div className="space-y-4">
          <button onClick={() => router.push("/predictions")} className="w-full text-left">
            <WidgetCard title="Active Predictions" icon={TrendingUp} value={summary?.active_predictions ?? "—"} subtitle="Forecasts being tracked" />
          </button>
          <button onClick={() => router.push("/memory")} className="w-full text-left">
            <WidgetCard title="Memory Items" icon={Brain} value={summary?.total_memories ?? "—"} subtitle="Stored knowledge" />
          </button>
          <button onClick={() => router.push("/projects")} className="w-full text-left">
            <WidgetCard title="Active Projects" icon={FolderKanban} value={summary?.active_projects ?? "—"} subtitle="In progress" />
          </button>
        </div>
      </div>
    </div>
  );
}

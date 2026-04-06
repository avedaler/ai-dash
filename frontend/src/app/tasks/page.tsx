"use client";

import { useEffect, useState } from "react";
import {
  CheckSquare,
  Circle,
  Clock,
  AlertTriangle,
  CheckCircle,
  XCircle,
  ShieldCheck,
  Check,
  X,
  Plus,
  Play,
  Trash2,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { Task, Approval } from "@/types";

const STATUS_ICON: Record<string, React.ReactNode> = {
  pending: <Circle size={14} className="text-zinc-500" />,
  in_progress: <Clock size={14} className="text-blue-400" />,
  blocked: <AlertTriangle size={14} className="text-amber-400" />,
  done: <CheckCircle size={14} className="text-emerald-400" />,
  cancelled: <XCircle size={14} className="text-zinc-500" />,
};

const PRIORITY_VARIANT: Record<string, string> = {
  critical: "danger",
  high: "warning",
  medium: "info",
  low: "default",
};

const STATUSES = ["all", "pending", "in_progress", "blocked", "done"];

const TASK_STATUSES = ["pending", "in_progress", "blocked", "done", "cancelled"];

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [tab, setTab] = useState<"tasks" | "approvals">("tasks");
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<Task | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  const [newTask, setNewTask] = useState({ title: "", description: "", priority: "medium" });
  const toast = useToast();

  const loadTasks = () => {
    const params = statusFilter !== "all" ? `?status=${statusFilter}` : "";
    api.get<Task[]>(`/api/tasks${params}`).then(setTasks);
  };

  useEffect(() => {
    loadTasks();
    api.get<Approval[]>("/api/approvals").then(setApprovals);
  }, [statusFilter]);

  const updateTaskStatus = async (task: Task, status: string) => {
    try {
      await api.put(`/api/tasks/${task.id}`, { status });
      toast.add("success", `Task ${status.replace("_", " ")}`);
      loadTasks();
    } catch {
      toast.add("error", "Failed to update task");
    }
  };

  const deleteTask = async (id: string) => {
    try {
      await api.delete(`/api/tasks/${id}`);
      toast.add("success", "Task deleted");
      loadTasks();
    } catch {
      toast.add("error", "Failed to delete task");
    }
  };

  const resolveApproval = async (id: string, status: "approved" | "rejected") => {
    await api.post(`/api/approvals/${id}/resolve`, { status });
    setApprovals((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status } : a))
    );
    toast.add("success", `Approval ${status}`);
  };

  const createTask = async () => {
    if (!newTask.title.trim()) return;
    await api.post("/api/tasks", {
      title: newTask.title,
      description: newTask.description,
      priority: newTask.priority,
      status: "pending",
    });
    setShowCreate(false);
    setNewTask({ title: "", description: "", priority: "medium" });
    toast.add("success", "Task created");
    loadTasks();
  };

  return (
    <div>
      <PageHeader
        title="Tasks & Approvals"
        description="Track work and review pending decisions"
        actions={
          <button
            onClick={() => setShowCreate(true)}
            className="flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <Plus size={14} />
            New Task
          </button>
        }
      />

      {/* Tabs */}
      <div className="flex items-center gap-1 mb-5 border-b border-border">
        <button
          onClick={() => setTab("tasks")}
          className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === "tasks"
              ? "border-accent text-accent"
              : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          Tasks
        </button>
        <button
          onClick={() => setTab("approvals")}
          className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors relative ${
            tab === "approvals"
              ? "border-accent text-accent"
              : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          Approvals
          {approvals.filter((a) => a.status === "pending").length > 0 && (
            <span className="ml-1.5 rounded-full bg-accent px-1.5 py-0.5 text-[10px] text-white">
              {approvals.filter((a) => a.status === "pending").length}
            </span>
          )}
        </button>
      </div>

      {tab === "tasks" && (
        <>
          <div className="flex flex-wrap gap-1.5 mb-4">
            {STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === s
                    ? "bg-accent text-white"
                    : "bg-surface border border-border text-muted hover:text-foreground hover:bg-surface-hover"
                }`}
              >
                {s === "all" ? "All" : s.replace("_", " ")}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            {tasks.map((task) => (
              <div
                key={task.id}
                onClick={() => setSelected(task)}
                className="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3 hover:border-accent/20 transition-colors cursor-pointer"
              >
                {STATUS_ICON[task.status]}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{task.title}</p>
                  {task.description && (
                    <p className="text-xs text-muted truncate">{task.description}</p>
                  )}
                </div>
                <Badge variant={PRIORITY_VARIANT[task.priority] as "danger" | "warning" | "info" | "default"}>
                  {task.priority}
                </Badge>

                {/* Status action buttons */}
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {task.status === "pending" && (
                    <button
                      onClick={() => updateTaskStatus(task, "in_progress")}
                      className="flex h-6 items-center gap-1 rounded bg-blue-500/15 px-2 text-[11px] font-medium text-blue-400 hover:bg-blue-500/25 transition-colors"
                      title="Start task"
                    >
                      <Play size={10} />
                      Start
                    </button>
                  )}
                  {task.status === "in_progress" && (
                    <button
                      onClick={() => updateTaskStatus(task, "done")}
                      className="flex h-6 items-center gap-1 rounded bg-emerald-500/15 px-2 text-[11px] font-medium text-emerald-400 hover:bg-emerald-500/25 transition-colors"
                      title="Complete task"
                    >
                      <Check size={10} />
                      Done
                    </button>
                  )}
                  {(task.status === "pending" || task.status === "in_progress") && (
                    <button
                      onClick={() => updateTaskStatus(task, "blocked")}
                      className="flex h-6 items-center gap-1 rounded bg-amber-500/15 px-2 text-[11px] font-medium text-amber-400 hover:bg-amber-500/25 transition-colors"
                      title="Mark blocked"
                    >
                      <AlertTriangle size={10} />
                    </button>
                  )}
                  {task.status === "blocked" && (
                    <button
                      onClick={() => updateTaskStatus(task, "in_progress")}
                      className="flex h-6 items-center gap-1 rounded bg-blue-500/15 px-2 text-[11px] font-medium text-blue-400 hover:bg-blue-500/25 transition-colors"
                      title="Unblock"
                    >
                      <Play size={10} />
                      Resume
                    </button>
                  )}
                  <button
                    onClick={() => deleteTask(task.id)}
                    className="flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-red-500/15 hover:text-red-400 transition-colors"
                    title="Delete task"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
            {tasks.length === 0 && (
              <EmptyState
                icon={CheckSquare}
                title="No tasks"
                description="Tasks assigned by agents or created manually will appear here."
              />
            )}
          </div>
        </>
      )}

      {tab === "approvals" && (
        <div className="space-y-2">
          {approvals.map((approval) => (
            <div
              key={approval.id}
              className="rounded-lg border border-border bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-500/15">
                    <ShieldCheck size={16} className="text-amber-400" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      {approval.type.replace("_", " ")} approval
                    </p>
                    {approval.notes && (
                      <p className="text-xs text-muted mt-0.5">{approval.notes}</p>
                    )}
                    <p className="text-xs text-muted mt-1">
                      {new Date(approval.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                {approval.status === "pending" ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => resolveApproval(approval.id, "approved")}
                      className="flex h-7 items-center gap-1 rounded-md bg-emerald-500/15 px-2.5 text-xs font-medium text-emerald-400 hover:bg-emerald-500/25"
                    >
                      <Check size={12} /> Approve
                    </button>
                    <button
                      onClick={() => resolveApproval(approval.id, "rejected")}
                      className="flex h-7 items-center gap-1 rounded-md bg-red-500/15 px-2.5 text-xs font-medium text-red-400 hover:bg-red-500/25"
                    >
                      <X size={12} /> Reject
                    </button>
                  </div>
                ) : (
                  <Badge
                    variant={
                      approval.status === "approved" ? "success" : approval.status === "rejected" ? "danger" : "default"
                    }
                  >
                    {approval.status}
                  </Badge>
                )}
              </div>
            </div>
          ))}
          {approvals.length === 0 && (
            <EmptyState
              icon={ShieldCheck}
              title="No approvals"
              description="Pending approvals from agents will appear here for your review."
            />
          )}
        </div>
      )}

      {/* Create Task Modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create Task">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Title</label>
            <input
              type="text"
              value={newTask.title}
              onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
              placeholder="What needs to be done?"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Description</label>
            <textarea
              value={newTask.description}
              onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
              placeholder="Optional details..."
              rows={3}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent resize-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Priority</label>
            <select
              value={newTask.priority}
              onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={() => setShowCreate(false)}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover"
            >
              Cancel
            </button>
            <button
              onClick={createTask}
              disabled={!newTask.title.trim()}
              className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-40"
            >
              Create Task
            </button>
          </div>
        </div>
      </Modal>

      {/* Task Detail Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title || "Task"}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              {STATUS_ICON[selected.status]}
              <span className="text-sm capitalize">{selected.status.replace("_", " ")}</span>
              <Badge variant={PRIORITY_VARIANT[selected.priority] as "danger" | "warning" | "info" | "default"}>
                {selected.priority}
              </Badge>
            </div>

            {selected.description && (
              <div>
                <label className="text-xs text-muted">Description</label>
                <p className="text-sm mt-0.5 whitespace-pre-wrap">{selected.description}</p>
              </div>
            )}

            <div className="flex gap-6">
              <div>
                <label className="text-xs text-muted">Created</label>
                <p className="text-sm mt-0.5">{new Date(selected.created_at).toLocaleString()}</p>
              </div>
              {selected.due_at && (
                <div>
                  <label className="text-xs text-muted">Due</label>
                  <p className="text-sm mt-0.5">{new Date(selected.due_at).toLocaleString()}</p>
                </div>
              )}
            </div>

            {/* Status changer */}
            <div>
              <label className="text-xs text-muted">Change Status</label>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {TASK_STATUSES.map((s) => (
                  <button
                    key={s}
                    onClick={async () => {
                      await updateTaskStatus(selected, s);
                      setSelected({ ...selected, status: s as Task["status"] });
                    }}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                      selected.status === s
                        ? "border-accent bg-accent/15 text-accent"
                        : "border-border text-muted hover:bg-surface-hover"
                    }`}
                  >
                    {s.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  deleteTask(selected.id);
                  setSelected(null);
                }}
                className="flex items-center gap-1.5 rounded-md bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/25"
              >
                <Trash2 size={12} />
                Delete
              </button>
              <button
                onClick={() => setSelected(null)}
                className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

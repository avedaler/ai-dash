"use client";

import { useEffect, useState } from "react";
import { TrendingUp, Plus, Trash2, CheckCircle, XCircle, Archive } from "lucide-react";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { Prediction } from "@/types";

const SCOPE_COLORS: Record<string, string> = {
  market: "info",
  regulation: "warning",
  technology: "accent",
  macro: "default",
  company: "success",
  person: "default",
  internal: "default",
};

const STATUS_COLORS: Record<string, string> = {
  active: "info",
  resolved_correct: "success",
  resolved_incorrect: "danger",
  expired: "default",
  archived: "default",
};

const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  resolved_correct: "Correct",
  resolved_incorrect: "Incorrect",
  expired: "Expired",
  archived: "Archived",
};

const URGENCY_DOT: Record<string, string> = {
  critical: "bg-red-500",
  high: "bg-amber-500",
  medium: "bg-blue-500",
  low: "bg-zinc-500",
};

const SCOPES = [
  "all", "market", "regulation", "technology", "macro", "company", "person", "internal",
];

const STATUSES = [
  "all", "active", "resolved_correct", "resolved_incorrect", "expired", "archived",
];

function ProbBar({ bull, base, bear }: { bull: number | null; base: number | null; bear: number | null }) {
  if (bull == null && base == null && bear == null) return null;
  const b = bull ?? 0;
  const m = base ?? 0;
  const r = bear ?? 0;
  const total = b + m + r;
  if (total === 0) return null;

  return (
    <div className="flex items-center gap-2 mt-2">
      <div className="flex h-2 flex-1 rounded-full overflow-hidden bg-zinc-800">
        <div className="bg-emerald-500 transition-all" style={{ width: `${(b / total) * 100}%` }} title={`Bull: ${Math.round((b / total) * 100)}%`} />
        <div className="bg-blue-500 transition-all" style={{ width: `${(m / total) * 100}%` }} title={`Base: ${Math.round((m / total) * 100)}%`} />
        <div className="bg-red-500 transition-all" style={{ width: `${(r / total) * 100}%` }} title={`Bear: ${Math.round((r / total) * 100)}%`} />
      </div>
      <div className="flex gap-3 text-[10px] text-muted shrink-0">
        <span className="text-emerald-400">{Math.round((b / total) * 100)}%</span>
        <span className="text-blue-400">{Math.round((m / total) * 100)}%</span>
        <span className="text-red-400">{Math.round((r / total) * 100)}%</span>
      </div>
    </div>
  );
}

function TagList({ items, label }: { items: string[] | null; label: string }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <label className="text-xs text-muted">{label}</label>
      <div className="flex flex-wrap gap-1 mt-1">
        {items.map((item, i) => (
          <span key={i} className="inline-block rounded-md bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">{item}</span>
        ))}
      </div>
    </div>
  );
}

const EMPTY_FORM: Omit<Prediction, "id" | "created_at" | "updated_at" | "resolved_at" | "actual_outcome" | "metadata"> = {
  question: "",
  time_horizon: "",
  scope: "market",
  success_condition: null,
  base_rate: null,
  status: "active",
  bull_case: null,
  base_case: null,
  bear_case: null,
  prob_bull: null,
  prob_base: null,
  prob_bear: null,
  key_drivers: null,
  leading_signals: null,
  confirmation_triggers: null,
  invalidation_triggers: null,
  hidden_assumption: null,
  strongest_counterargument: null,
  decision_implication: null,
  urgency: "medium",
  next_review_at: null,
  review_cadence: null,
  project_id: null,
  agent_id: null,
};

type BadgeVariant = "info" | "warning" | "default" | "accent" | "danger" | "success";

export default function PredictionsPanel({ agentId }: { agentId?: string }) {
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [scopeFilter, setScopeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<Prediction | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [driversText, setDriversText] = useState("");
  const [signalsText, setSignalsText] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [invalidText, setInvalidText] = useState("");
  const toast = useToast();

  const load = () => {
    const params = new URLSearchParams();
    if (scopeFilter !== "all") params.set("scope", scopeFilter);
    if (statusFilter !== "all") params.set("status", statusFilter);
    const qs = params.toString();
    api
      .get<{ items: Prediction[] }>(`/api/predictions${qs ? `?${qs}` : ""}`)
      .then((r) => setPredictions(r.items));
  };

  useEffect(() => { load(); }, [scopeFilter, statusFilter]);

  const handleCreate = async () => {
    if (!form.question.trim() || !form.time_horizon.trim()) {
      toast.add("error", "Question and time horizon are required");
      return;
    }
    try {
      await api.post("/api/predictions", {
        ...form,
        agent_id: agentId || form.agent_id,
        key_drivers: driversText ? driversText.split("\n").filter(Boolean) : null,
        leading_signals: signalsText ? signalsText.split("\n").filter(Boolean) : null,
        confirmation_triggers: confirmText ? confirmText.split("\n").filter(Boolean) : null,
        invalidation_triggers: invalidText ? invalidText.split("\n").filter(Boolean) : null,
        prob_bull: form.prob_bull ? Number(form.prob_bull) : null,
        prob_base: form.prob_base ? Number(form.prob_base) : null,
        prob_bear: form.prob_bear ? Number(form.prob_bear) : null,
      });
      setShowCreate(false);
      setForm(EMPTY_FORM);
      setDriversText("");
      setSignalsText("");
      setConfirmText("");
      setInvalidText("");
      load();
      toast.add("success", "Prediction created");
    } catch {
      toast.add("error", "Failed to create prediction");
    }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/api/predictions/${id}`, {
        status,
        ...(status.startsWith("resolved") ? { resolved_at: new Date().toISOString() } : {}),
      });
      load();
      setSelected(null);
      toast.add("success", `Marked as ${STATUS_LABELS[status]?.toLowerCase()}`);
    } catch {
      toast.add("error", "Failed to update prediction");
    }
  };

  const deletePrediction = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await api.delete(`/api/predictions/${id}`);
      setPredictions((prev) => prev.filter((p) => p.id !== id));
      if (selected?.id === id) setSelected(null);
      toast.add("success", "Prediction deleted");
    } catch {
      toast.add("error", "Failed to delete prediction");
    }
  };

  return (
    <div>
      {/* Header with create button */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold">Predictions</h3>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent/80"
        >
          <Plus size={14} />
          New Prediction
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 mb-5">
        <div className="flex flex-wrap gap-1.5">
          <span className="text-xs text-muted self-center mr-1">Scope:</span>
          {SCOPES.map((s) => (
            <button
              key={s}
              onClick={() => setScopeFilter(s)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                scopeFilter === s
                  ? "bg-accent text-white"
                  : "bg-surface border border-border text-muted hover:text-foreground hover:bg-surface-hover"
              }`}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="text-xs text-muted self-center mr-1">Status:</span>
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
              {(STATUS_LABELS[s] || s).charAt(0).toUpperCase() + (STATUS_LABELS[s] || s).slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Predictions list */}
      <div className="space-y-2">
        {predictions.map((pred) => (
          <div
            key={pred.id}
            onClick={() => setSelected(pred)}
            className={`rounded-lg border border-border bg-surface p-4 hover:border-accent/20 transition-colors cursor-pointer ${
              pred.status !== "active" ? "opacity-60" : ""
            }`}
          >
            <div className="flex items-start gap-3">
              <div className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${URGENCY_DOT[pred.urgency]}`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-medium">{pred.question}</h3>
                  <button onClick={(e) => deletePrediction(e, pred.id)} className="text-muted hover:text-red-400 shrink-0" title="Delete prediction">
                    <Trash2 size={14} />
                  </button>
                </div>
                <ProbBar bull={pred.prob_bull} base={pred.prob_base} bear={pred.prob_bear} />
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant={SCOPE_COLORS[pred.scope] as BadgeVariant}>{pred.scope}</Badge>
                  <Badge variant={STATUS_COLORS[pred.status] as BadgeVariant}>{STATUS_LABELS[pred.status]}</Badge>
                  <span className="text-xs text-muted ml-auto">{pred.time_horizon}</span>
                  {pred.review_cadence && <span className="text-xs text-muted">{pred.review_cadence}</span>}
                  <span className="text-xs text-muted">{new Date(pred.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
        {predictions.length === 0 && (
          <EmptyState icon={TrendingUp} title="No predictions" description="Create your first prediction to start building a probability-weighted view of the future." />
        )}
      </div>

      {/* Detail Modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title="Prediction Detail">
        {selected && (
          <div className="space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="flex items-center gap-2 flex-wrap">
              <div className={`h-3 w-3 rounded-full ${URGENCY_DOT[selected.urgency]}`} />
              <Badge variant={SCOPE_COLORS[selected.scope] as BadgeVariant}>{selected.scope}</Badge>
              <Badge variant={STATUS_COLORS[selected.status] as BadgeVariant}>{STATUS_LABELS[selected.status]}</Badge>
              <Badge variant={selected.urgency === "critical" ? "danger" : selected.urgency === "high" ? "warning" : "default"}>{selected.urgency}</Badge>
            </div>

            <div>
              <label className="text-xs text-muted">Question</label>
              <p className="text-sm mt-0.5 font-medium">{selected.question}</p>
            </div>

            <div className="flex gap-6">
              <div>
                <label className="text-xs text-muted">Time Horizon</label>
                <p className="text-sm mt-0.5">{selected.time_horizon}</p>
              </div>
              {selected.review_cadence && (
                <div>
                  <label className="text-xs text-muted">Review</label>
                  <p className="text-sm mt-0.5">{selected.review_cadence}</p>
                </div>
              )}
            </div>

            {selected.success_condition && (
              <div>
                <label className="text-xs text-muted">Success Condition</label>
                <p className="text-sm mt-0.5">{selected.success_condition}</p>
              </div>
            )}

            {selected.base_rate && (
              <div>
                <label className="text-xs text-muted">Base Rate</label>
                <p className="text-sm mt-0.5">{selected.base_rate}</p>
              </div>
            )}

            {(selected.bull_case || selected.base_case || selected.bear_case) && (
              <div className="space-y-2">
                <label className="text-xs text-muted">Scenarios</label>
                {selected.bull_case && (
                  <div className="rounded-md bg-emerald-500/10 border border-emerald-500/20 p-2.5">
                    <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider">Bull {selected.prob_bull != null ? `(${Math.round(selected.prob_bull * 100)}%)` : ""}</span>
                    <p className="text-xs mt-1">{selected.bull_case}</p>
                  </div>
                )}
                {selected.base_case && (
                  <div className="rounded-md bg-blue-500/10 border border-blue-500/20 p-2.5">
                    <span className="text-[10px] font-semibold text-blue-400 uppercase tracking-wider">Base {selected.prob_base != null ? `(${Math.round(selected.prob_base * 100)}%)` : ""}</span>
                    <p className="text-xs mt-1">{selected.base_case}</p>
                  </div>
                )}
                {selected.bear_case && (
                  <div className="rounded-md bg-red-500/10 border border-red-500/20 p-2.5">
                    <span className="text-[10px] font-semibold text-red-400 uppercase tracking-wider">Bear {selected.prob_bear != null ? `(${Math.round(selected.prob_bear * 100)}%)` : ""}</span>
                    <p className="text-xs mt-1">{selected.bear_case}</p>
                  </div>
                )}
              </div>
            )}

            <ProbBar bull={selected.prob_bull} base={selected.prob_base} bear={selected.prob_bear} />
            <TagList items={selected.key_drivers} label="Key Drivers" />
            <TagList items={selected.leading_signals} label="Leading Signals" />
            <TagList items={selected.confirmation_triggers} label="Confirmation Triggers" />
            <TagList items={selected.invalidation_triggers} label="Invalidation Triggers" />

            {selected.hidden_assumption && (
              <div>
                <label className="text-xs text-muted">Hidden Assumption</label>
                <p className="text-sm mt-0.5 italic">{selected.hidden_assumption}</p>
              </div>
            )}
            {selected.strongest_counterargument && (
              <div>
                <label className="text-xs text-muted">Strongest Counterargument</label>
                <p className="text-sm mt-0.5 italic">{selected.strongest_counterargument}</p>
              </div>
            )}
            {selected.decision_implication && (
              <div>
                <label className="text-xs text-muted">Decision Implication</label>
                <p className="text-sm mt-0.5">{selected.decision_implication}</p>
              </div>
            )}
            {selected.actual_outcome && (
              <div>
                <label className="text-xs text-muted">Actual Outcome</label>
                <p className="text-sm mt-0.5">{selected.actual_outcome}</p>
              </div>
            )}

            {selected.status === "active" && (
              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button onClick={() => updateStatus(selected.id, "resolved_correct")} className="flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-400 hover:bg-emerald-500/25">
                  <CheckCircle size={12} /> Correct
                </button>
                <button onClick={() => updateStatus(selected.id, "resolved_incorrect")} className="flex items-center gap-1.5 rounded-md bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/25">
                  <XCircle size={12} /> Incorrect
                </button>
                <button onClick={() => updateStatus(selected.id, "archived")} className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover">
                  <Archive size={12} /> Archive
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Create Modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="New Prediction">
        <div className="space-y-3 max-h-[70vh] overflow-y-auto">
          <div>
            <label className="text-xs text-muted">Question *</label>
            <textarea value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} placeholder="What exactly are we predicting?" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" rows={2} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted">Time Horizon *</label>
              <input value={form.time_horizon} onChange={(e) => setForm({ ...form, time_horizon: e.target.value })} placeholder="e.g. 12 months" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" />
            </div>
            <div>
              <label className="text-xs text-muted">Scope</label>
              <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value as Prediction["scope"] })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:outline-none">
                {SCOPES.filter((s) => s !== "all").map((s) => (<option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted">Urgency</label>
              <select value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value as Prediction["urgency"] })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:outline-none">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted">Review Cadence</label>
              <select value={form.review_cadence || ""} onChange={(e) => setForm({ ...form, review_cadence: (e.target.value || null) as Prediction["review_cadence"] })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:outline-none">
                <option value="">None</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs text-muted">Success Condition</label>
            <input value={form.success_condition || ""} onChange={(e) => setForm({ ...form, success_condition: e.target.value || null })} placeholder="What counts as correct?" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" />
          </div>

          <div>
            <label className="text-xs text-muted">Base Rate</label>
            <input value={form.base_rate || ""} onChange={(e) => setForm({ ...form, base_rate: e.target.value || null })} placeholder="What usually happens in similar cases?" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" />
          </div>

          <div className="border-t border-border pt-3">
            <label className="text-xs text-muted font-medium">Scenarios</label>
          </div>

          <div>
            <label className="text-xs text-emerald-400">Bull Case</label>
            <textarea value={form.bull_case || ""} onChange={(e) => setForm({ ...form, bull_case: e.target.value || null })} placeholder="Best-case scenario" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" rows={2} />
          </div>
          <div>
            <label className="text-xs text-blue-400">Base Case</label>
            <textarea value={form.base_case || ""} onChange={(e) => setForm({ ...form, base_case: e.target.value || null })} placeholder="Most likely path" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" rows={2} />
          </div>
          <div>
            <label className="text-xs text-red-400">Bear Case</label>
            <textarea value={form.bear_case || ""} onChange={(e) => setForm({ ...form, bear_case: e.target.value || null })} placeholder="Worst-case scenario" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" rows={2} />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-emerald-400">P(Bull)</label>
              <input type="number" min={0} max={1} step={0.05} value={form.prob_bull ?? ""} onChange={(e) => setForm({ ...form, prob_bull: e.target.value ? Number(e.target.value) : null })} placeholder="0.25" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" />
            </div>
            <div>
              <label className="text-xs text-blue-400">P(Base)</label>
              <input type="number" min={0} max={1} step={0.05} value={form.prob_base ?? ""} onChange={(e) => setForm({ ...form, prob_base: e.target.value ? Number(e.target.value) : null })} placeholder="0.50" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" />
            </div>
            <div>
              <label className="text-xs text-red-400">P(Bear)</label>
              <input type="number" min={0} max={1} step={0.05} value={form.prob_bear ?? ""} onChange={(e) => setForm({ ...form, prob_bear: e.target.value ? Number(e.target.value) : null })} placeholder="0.25" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" />
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <label className="text-xs text-muted font-medium">Drivers & Signals</label>
          </div>

          <div>
            <label className="text-xs text-muted">Key Drivers (one per line)</label>
            <textarea value={driversText} onChange={(e) => setDriversText(e.target.value)} placeholder={"Regulation maturity\nInstitutional demand\nInfrastructure readiness"} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" rows={3} />
          </div>

          <div>
            <label className="text-xs text-muted">Leading Signals (one per line)</label>
            <textarea value={signalsText} onChange={(e) => setSignalsText(e.target.value)} placeholder={"Pilot programs launched\nHiring patterns shift"} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" rows={2} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-emerald-400">Confirmation Triggers</label>
              <textarea value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="One per line" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" rows={2} />
            </div>
            <div>
              <label className="text-xs text-red-400">Invalidation Triggers</label>
              <textarea value={invalidText} onChange={(e) => setInvalidText(e.target.value)} placeholder="One per line" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" rows={2} />
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <label className="text-xs text-muted font-medium">Anti-Thesis</label>
          </div>

          <div>
            <label className="text-xs text-muted">Hidden Assumption</label>
            <input value={form.hidden_assumption || ""} onChange={(e) => setForm({ ...form, hidden_assumption: e.target.value || null })} placeholder="What assumption is carrying the whole thesis?" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" />
          </div>

          <div>
            <label className="text-xs text-muted">Strongest Counterargument</label>
            <input value={form.strongest_counterargument || ""} onChange={(e) => setForm({ ...form, strongest_counterargument: e.target.value || null })} placeholder="What would a smart skeptic say?" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" />
          </div>

          <div>
            <label className="text-xs text-muted">Decision Implication</label>
            <textarea value={form.decision_implication || ""} onChange={(e) => setForm({ ...form, decision_implication: e.target.value || null })} placeholder="What action should follow from this prediction?" className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted/50 focus:border-accent focus:outline-none" rows={2} />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button onClick={() => setShowCreate(false)} className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover">Cancel</button>
            <button onClick={handleCreate} className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent/80">Create Prediction</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

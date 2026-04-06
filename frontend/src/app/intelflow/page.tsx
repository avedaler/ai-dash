"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TrendingUp, Radio, Brain, Activity, BarChart3, LogOut } from "lucide-react";
import PredictionsPanel from "@/components/predictions/PredictionsPanel";
import ToastContainer from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { clearToken } from "@/lib/api";
import type { Signal, DashboardSummary } from "@/types";
import Badge from "@/components/ui/Badge";

type Tab = "predictions" | "signals" | "overview";

export default function IntelFlowApp() {
  const [tab, setTab] = useState<Tab>("predictions");
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [authed, setAuthed] = useState(false);
  const [email, setEmail] = useState("demo@aidash.com");
  const [password, setPassword] = useState("demo123");
  const [loginError, setLoginError] = useState("");
  const router = useRouter();

  // Check auth on mount
  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("aidash_token") : null;
    if (token) {
      setAuthed(true);
    }
  }, []);

  // Load data when authed
  useEffect(() => {
    if (!authed) return;
    api.get<DashboardSummary>("/api/dashboard/summary").then(setSummary).catch(() => setAuthed(false));
    api.get<{ items: Signal[] }>("/api/signals?per_page=10").then((r) => setSignals(r.items)).catch(() => {});
  }, [authed]);

  const handleLogin = async () => {
    try {
      const res = await api.post<{ access_token: string }>("/api/auth/login", { email, password });
      if (typeof window !== "undefined") {
        localStorage.setItem("aidash_token", res.access_token);
      }
      setAuthed(true);
      setLoginError("");
    } catch {
      setLoginError("Invalid credentials");
    }
  };

  const handleLogout = () => {
    clearToken();
    setAuthed(false);
  };

  const URGENCY_DOT: Record<string, string> = {
    critical: "bg-red-500",
    high: "bg-amber-500",
    medium: "bg-blue-500",
    low: "bg-zinc-500",
  };

  const TYPE_COLORS: Record<string, string> = {
    market: "info",
    competitor: "warning",
    internal: "default",
    news: "accent",
    risk: "danger",
    opportunity: "success",
  };

  if (!authed) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <ToastContainer />
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-white text-lg font-bold mb-3">
              IF
            </div>
            <h1 className="text-xl font-semibold">IntelFlow</h1>
            <p className="text-sm text-muted mt-1">Intelligence & Prediction Engine</p>
          </div>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted">Email</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm focus:border-accent focus:outline-none"
                onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              />
            </div>
            <div>
              <label className="text-xs text-muted">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm focus:border-accent focus:outline-none"
                onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              />
            </div>
            {loginError && <p className="text-xs text-red-400">{loginError}</p>}
            <button
              onClick={handleLogin}
              className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/80"
            >
              Sign in
            </button>
            <p className="text-xs text-muted text-center">Demo credentials are pre-filled</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <ToastContainer />

      {/* IntelFlow Sidebar */}
      <aside className="flex flex-col w-56 border-r border-border bg-surface">
        <div className="flex h-14 items-center gap-2 border-b border-border px-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white text-xs font-bold">
            IF
          </div>
          <div>
            <span className="text-sm font-semibold tracking-tight">IntelFlow</span>
            <p className="text-[10px] text-muted leading-none">Intelligence Engine</p>
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 p-2">
          {([
            { key: "overview" as Tab, label: "Overview", icon: Activity },
            { key: "predictions" as Tab, label: "Predictions", icon: TrendingUp },
            { key: "signals" as Tab, label: "Signals", icon: Radio },
          ]).map((item) => (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={`flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors ${
                tab === item.key
                  ? "bg-accent/15 text-accent font-medium"
                  : "text-muted hover:bg-surface-hover hover:text-foreground"
              }`}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="border-t border-border p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs text-muted">
            <div className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>Connected to AI DASH</span>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-muted hover:bg-surface-hover hover:text-foreground transition-colors"
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Topbar */}
        <header className="flex h-14 items-center justify-between border-b border-border bg-surface px-6">
          <h1 className="text-sm font-semibold">
            {tab === "overview" && "Overview"}
            {tab === "predictions" && "Prediction Engine"}
            {tab === "signals" && "Signal Feed"}
          </h1>
          <div className="flex items-center gap-4 text-xs text-muted">
            {summary && (
              <>
                <span>{summary.active_predictions} active predictions</span>
                <span>{summary.unread_signals} unread signals</span>
              </>
            )}
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-auto p-6">
          {tab === "overview" && (
            <div className="space-y-6">
              {/* Stats */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: "Active Predictions", value: summary?.active_predictions ?? 0, icon: TrendingUp },
                  { label: "Total Predictions", value: summary?.total_predictions ?? 0, icon: BarChart3 },
                  { label: "Unread Signals", value: summary?.unread_signals ?? 0, icon: Radio },
                  { label: "Total Signals", value: summary?.total_signals ?? 0, icon: Activity },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-lg border border-border bg-surface p-4">
                    <div className="flex items-center gap-2 text-muted mb-2">
                      <stat.icon size={14} />
                      <span className="text-xs">{stat.label}</span>
                    </div>
                    <p className="text-2xl font-semibold">{stat.value}</p>
                  </div>
                ))}
              </div>

              {/* Recent signals preview */}
              <div className="rounded-lg border border-border bg-surface p-4">
                <h3 className="text-sm font-medium text-muted mb-3">Recent Signals</h3>
                <div className="space-y-2">
                  {signals.slice(0, 5).map((s) => (
                    <div key={s.id} className="flex items-start gap-2 rounded-md p-2 hover:bg-surface-hover transition-colors">
                      <div className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${URGENCY_DOT[s.urgency]}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{s.title}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <Badge variant={TYPE_COLORS[s.type] as "info" | "warning" | "default" | "accent" | "danger" | "success"}>{s.type}</Badge>
                          <span className="text-xs text-muted">{s.source}</span>
                        </div>
                      </div>
                      <span className="text-xs text-muted shrink-0">{new Date(s.created_at).toLocaleDateString()}</span>
                    </div>
                  ))}
                  {signals.length === 0 && <p className="text-sm text-muted">No signals yet</p>}
                </div>
              </div>
            </div>
          )}

          {tab === "predictions" && <PredictionsPanel />}

          {tab === "signals" && (
            <div className="space-y-2">
              {signals.map((s) => (
                <div key={s.id} className={`rounded-lg border border-border bg-surface p-4 ${s.read ? "opacity-60" : ""}`}>
                  <div className="flex items-start gap-3">
                    <div className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${URGENCY_DOT[s.urgency]}`} />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-medium">{s.title}</h3>
                      <p className="text-xs text-muted mt-1 line-clamp-2">{s.summary}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant={TYPE_COLORS[s.type] as "info" | "warning" | "default" | "accent" | "danger" | "success"}>{s.type}</Badge>
                        <Badge variant={s.urgency === "critical" ? "danger" : s.urgency === "high" ? "warning" : "default"}>{s.urgency}</Badge>
                        <span className="text-xs text-muted ml-auto">{s.source}</span>
                        <span className="text-xs text-muted">{new Date(s.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {signals.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Radio size={24} className="text-muted mb-4" />
                  <h3 className="text-sm font-medium mb-1">No signals</h3>
                  <p className="text-sm text-muted max-w-xs">Signals will appear here once monitoring is active.</p>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

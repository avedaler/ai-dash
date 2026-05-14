"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  Send,
  Lightbulb,
  Scale,
  FolderKanban,
  CalendarCheck,
  Archive,
  Loader2,
  CheckCircle,
  AlertTriangle,
  Bot,
  Zap,
  ChevronDown,
  Paperclip,
  X,
  FileText,
  Trash2,
  Check,
  Plus,
  PanelRightOpen,
  PanelRightClose,
  Sparkles,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import type { CaptureItem } from "@/types";
import { useToast } from "@/components/ui/Toast";
import { vault } from "@/lib/vault-client";
import { useVaultSync } from "@/hooks/useVaultSync";
import { useTelegramSync, type TelegramMessage } from "@/hooks/useTelegramSync";

interface Attachment {
  name: string;
  path: string;
  type: string;
  size: number;
  localUrl?: string;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  model?: string;
  attachments?: Attachment[];
  action?: { action: string; data: Record<string, unknown>; result?: string | null } | null;
  error?: string;
}

interface ModelEntry {
  id: string;
  name: string;
  provider: "openai" | "anthropic";
}

const TYPE_OPTIONS: CaptureItem["type"][] = ["thought", "idea", "task", "note"];

const ACTION_ICONS: Record<string, React.ElementType> = {
  save_idea: Lightbulb,
  save_decision: Scale,
  update_project: FolderKanban,
  add_review: CalendarCheck,
  archive: Archive,
  save_capture: Zap,
  create_project: FolderKanban,
  save_review: CalendarCheck,
};

const ACTION_LABELS: Record<string, string> = {
  save_idea: "Idea saved",
  save_decision: "Decision logged",
  save_capture: "Captured",
  create_project: "Project created",
  save_review: "Review saved",
};

const QUICK_PROMPTS = [
  "What should I focus on this week?",
  "Turn my last capture into a structured idea",
  "Help me draft a decision about...",
  "Generate my weekly review",
  "Summarize my active projects",
];

function parseRawThoughts(raw: string): CaptureItem[] {
  const sections = raw.split(/\n## \[/).filter(Boolean);
  const items: CaptureItem[] = [];
  for (const section of sections) {
    const match = section.match(/^([A-Z]+)\]\s*(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2})\s*\n+([\s\S]*?)$/);
    if (!match) continue;
    const type = match[1].toLowerCase() as CaptureItem["type"];
    const date = match[2];
    const content = match[3].trim();
    if (!content) continue;
    items.push({
      id: crypto.randomUUID(),
      content,
      type: TYPE_OPTIONS.includes(type) ? type : "note",
      created_at: new Date(date).toISOString(),
      processed: false,
    });
  }
  return items.reverse();
}

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [aiReady, setAiReady] = useState(false);
  const [models, setModels] = useState<ModelEntry[]>([]);
  const [currentModel, setCurrentModel] = useState("");
  const [modelOpen, setModelOpen] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);

  // Captures panel
  const [panelOpen, setPanelOpen] = useState(false);
  const [captures, setCaptures] = useState<CaptureItem[]>([]);
  const [capturesLoading, setCapturesLoading] = useState(true);
  const [vaultReady, setVaultReady] = useState(false);
  const [tgActive, setTgActive] = useState(false);
  const [quickInput, setQuickInput] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [expandedCapture, setExpandedCapture] = useState<string | null>(null);

  const modelRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  // Telegram sync
  const onTelegramMessages = useCallback((msgs: TelegramMessage[]) => {
    const newItems: CaptureItem[] = msgs.map((m) => ({
      id: crypto.randomUUID(),
      content: m.attachment ? `${m.text}\n\n![attachment](${m.attachment})` : m.text,
      type: (m.type as CaptureItem["type"]) || "note",
      created_at: m.date,
      processed: false,
    }));
    setCaptures((prev) => [...newItems, ...prev]);
    toast.add("success", `${msgs.length} message${msgs.length > 1 ? "s" : ""} from Telegram`);
    if (!panelOpen) setPanelOpen(true);
  }, [toast, panelOpen]);

  const telegram = useTelegramSync(onTelegramMessages);

  // Load AI config + models
  useEffect(() => {
    fetch("/api/ai/config")
      .then((r) => r.json())
      .then((c) => {
        setAiReady(c.hasOpenai || c.hasAnthropic);
        setCurrentModel(c.model || "");
      })
      .catch(() => {});

    fetch("/api/ai/models")
      .then((r) => r.json())
      .then((data) => {
        setModels(data.models || []);
        if (data.current) setCurrentModel(data.current);
      })
      .catch(() => {});

    fetch("/api/telegram/config")
      .then((r) => r.json())
      .then((c) => {
        if (c.hasToken && c.enabled) {
          setTgActive(true);
          telegram.start();
        }
      })
      .catch(() => {});
    return () => telegram.stop();
  }, []);

  // Load captures from vault
  const loadCaptures = async () => {
    setCapturesLoading(true);
    try {
      await vault.getConfig();
      setVaultReady(true);
      const doc = await vault.read("01_Inbox/Raw_Thoughts.md");
      setCaptures(parseRawThoughts(doc.raw));
    } catch { /* vault not configured */ }
    finally { setCapturesLoading(false); }
  };

  useVaultSync(loadCaptures);
  useEffect(() => { loadCaptures(); }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (modelRef.current && !modelRef.current.contains(e.target as Node)) setModelOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const switchModel = async (modelId: string) => {
    setCurrentModel(modelId);
    setModelOpen(false);
    try {
      await fetch("/api/ai/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: modelId }),
      });
    } catch { /* silent */ }
  };

  const modelDisplayName = (id: string) => models.find((m) => m.id === id)?.name || id || "Select model";
  const shortModelName = (id: string) => {
    const name = modelDisplayName(id);
    return name.length > 24 ? name.slice(0, 22) + "…" : name;
  };

  const removeAttachment = (index: number) => setAttachments((prev) => prev.filter((_, i) => i !== index));

  const sendMessage = async () => {
    if ((!input.trim() && attachments.length === 0) || sending) return;

    let uploaded: Attachment[] = [];
    if (attachments.length > 0) {
      try {
        const form = new FormData();
        for (const f of attachments) form.append("files", f);
        const res = await fetch("/api/vault/upload", { method: "POST", body: form });
        const data = await res.json();
        uploaded = (data.files || []).map((f: Attachment, i: number) => ({
          ...f,
          localUrl: URL.createObjectURL(attachments[i]),
        }));
      } catch { /* upload failed */ }
    }

    let displayContext = "";
    let aiContext = "";
    if (uploaded.length > 0) {
      const displayParts: string[] = [];
      const aiParts: string[] = [];
      for (const f of uploaded) {
        if (f.name.toLowerCase().endsWith(".pdf")) {
          try {
            const res = await fetch("/api/vault/extract-pdf", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ filePath: f.path }),
            });
            const data = await res.json();
            if (data.text) {
              displayParts.push(`[PDF: ${f.name} — ${data.pages} pages extracted]`);
              aiParts.push(`\n\n--- PDF: ${f.name} (${data.pages} pages) ---\n${data.text}`);
              continue;
            }
          } catch { /* fallback */ }
        }
        displayParts.push(`[Attached: ${f.name}]`);
        aiParts.push(`[Attached: ${f.name}]`);
      }
      displayContext = "\n\n" + displayParts.join("\n");
      aiContext = aiParts.join("\n");
    }

    const userMsg: ChatMsg = {
      id: crypto.randomUUID(),
      role: "user",
      content: input.trim() + displayContext,
      attachments: uploaded.length > 0 ? uploaded : undefined,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setAttachments([]);
    setSending(true);

    try {
      const aiContent = input.trim() + aiContext;
      const history = [...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: "user" as const, content: aiContent }];

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessages((prev) => [...prev, {
          id: crypto.randomUUID(), role: "assistant", content: "", error: data.error || "Request failed",
        }]);
        return;
      }

      const aiMsg: ChatMsg = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: data.content,
        model: currentModel,
        action: data.action || null,
      };
      setMessages((prev) => [...prev, aiMsg]);

      if (data.action?.result) {
        toast.add("success", data.action.result);
        loadCaptures();
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Network error";
      setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "assistant", content: "", error: msg }]);
    } finally {
      setSending(false);
    }
  };

  // Capture actions
  const markProcessed = (id: string) => {
    setCaptures((prev) => prev.map((c) => c.id === id ? { ...c, processed: true } : c));
    toast.add("info", "Marked as processed");
  };

  const deleteCapture = async (id: string) => {
    const item = captures.find((c) => c.id === id);
    setCaptures((prev) => prev.filter((c) => c.id !== id));
    if (vaultReady && item) {
      try {
        const doc = await vault.read("01_Inbox/Raw_Thoughts.md");
        const escapedContent = item.content.split("\n")[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = new RegExp(`\\n## \\[[A-Z]+\\] \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}\\n\\n${escapedContent}[\\s\\S]*?(?=\\n## \\[|$)`);
        const updated = doc.raw.replace(pattern, "");
        if (updated !== doc.raw) await vault.write("01_Inbox/Raw_Thoughts.md", updated);
      } catch { /* silent */ }
    }
    toast.add("info", "Deleted");
  };

  const sendCaptureToChat = (c: CaptureItem) => {
    setInput(c.content);
    markProcessed(c.id);
  };

  const quickCapture = async () => {
    if (!quickInput.trim() || analyzing) return;
    const text = quickInput.trim();
    setQuickInput("");
    setAnalyzing(true);
    try {
      const res = await fetch("/api/capture/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      const item: CaptureItem = {
        id: crypto.randomUUID(),
        content: data.content || text,
        type: (data.type as CaptureItem["type"]) || "thought",
        created_at: new Date().toISOString(),
        processed: false,
      };
      setCaptures((prev) => [item, ...prev]);
      const actionMsg = data.actionResult ? ` → ${data.actionResult}` : "";
      toast.add("success", `Smart captured as ${data.type || "thought"}${actionMsg}`);
    } catch {
      const item: CaptureItem = {
        id: crypto.randomUUID(),
        content: text,
        type: "thought",
        created_at: new Date().toISOString(),
        processed: false,
      };
      setCaptures((prev) => [item, ...prev]);
      toast.add("info", "Captured (analysis unavailable)");
    } finally {
      setAnalyzing(false);
    }
  };

  const analyzeCapture = async (c: CaptureItem) => {
    setAnalyzing(true);
    try {
      const res = await fetch("/api/capture/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: c.content }),
      });
      const data = await res.json();
      if (data.actionResult) {
        toast.add("success", `${data.actionResult}`);
        markProcessed(c.id);
        loadCaptures();
      } else if (data.type && data.type !== c.type) {
        setCaptures((prev) => prev.map((x) => x.id === c.id ? { ...x, type: data.type } : x));
        toast.add("info", `Classified as ${data.type}`);
      } else {
        toast.add("info", `Analyzed: ${data.type} (no action needed)`);
      }
    } catch {
      toast.add("error", "Analysis failed");
    } finally {
      setAnalyzing(false);
    }
  };

  const unprocessed = captures.filter((c) => !c.processed);
  const processed = captures.filter((c) => c.processed);

  const openaiModels = models.filter((m) => m.provider === "openai");
  const anthropicModels = models.filter((m) => m.provider === "anthropic");

  return (
    <div className="flex h-[calc(100vh-7.5rem)]">
      {/* Main Chat */}
      <div className="flex flex-col flex-1 min-w-0">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h1 className="text-xl font-semibold">AI Chat</h1>
            <p className="text-sm text-muted mt-1">
              {aiReady ? "Chat, capture & auto-route to your vault" : "Configure API keys in Settings to enable AI"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {tgActive && (
              <div className="flex items-center gap-1.5 text-xs text-blue-400">
                <Send size={10} />
                <span>TG</span>
              </div>
            )}

            {/* Model selector */}
            <div ref={modelRef} className="relative">
              <button
                onClick={() => setModelOpen(!modelOpen)}
                className="flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-muted hover:text-foreground hover:border-accent/50 transition-colors"
              >
                <Bot size={12} />
                <span className="max-w-[140px] truncate">{shortModelName(currentModel)}</span>
                <ChevronDown size={10} className={`transition-transform ${modelOpen ? "rotate-180" : ""}`} />
              </button>
              {modelOpen && models.length > 0 && (
                <div className="absolute right-0 top-full mt-1 z-50 w-64 max-h-80 overflow-auto rounded-lg border border-border bg-surface shadow-lg">
                  {openaiModels.length > 0 && (
                    <>
                      <div className="px-3 py-1.5 text-[10px] text-muted uppercase tracking-wider font-medium sticky top-0 bg-surface border-b border-border">OpenAI</div>
                      {openaiModels.map((m) => (
                        <button key={m.id} onClick={() => switchModel(m.id)}
                          className={`w-full text-left px-3 py-1.5 text-xs hover:bg-accent/10 transition-colors flex items-center justify-between ${currentModel === m.id ? "text-accent bg-accent/5" : "text-foreground"}`}>
                          <span className="truncate">{m.name}</span>
                          {currentModel === m.id && <span className="text-[9px] text-accent shrink-0 ml-2">active</span>}
                        </button>
                      ))}
                    </>
                  )}
                  {anthropicModels.length > 0 && (
                    <>
                      <div className="px-3 py-1.5 text-[10px] text-muted uppercase tracking-wider font-medium sticky top-0 bg-surface border-b border-border">Anthropic</div>
                      {anthropicModels.map((m) => (
                        <button key={m.id} onClick={() => switchModel(m.id)}
                          className={`w-full text-left px-3 py-1.5 text-xs hover:bg-accent/10 transition-colors flex items-center justify-between ${currentModel === m.id ? "text-accent bg-accent/5" : "text-foreground"}`}>
                          <span className="truncate">{m.name}</span>
                          {currentModel === m.id && <span className="text-[9px] text-accent shrink-0 ml-2">active</span>}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>

            {aiReady && (
              <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                <Bot size={12} />
                AI Ready
              </div>
            )}

            <button
              onClick={() => setPanelOpen(!panelOpen)}
              className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                panelOpen ? "border-accent/30 bg-accent/10 text-accent" : "border-border text-muted hover:text-foreground hover:bg-surface-hover"
              }`}
              title="Toggle captures panel"
            >
              {panelOpen ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
              {unprocessed.length > 0 && (
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${panelOpen ? "bg-accent/20 text-accent" : "bg-amber-400/20 text-amber-400"}`}>
                  {unprocessed.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Chat messages */}
        <div className="flex-1 overflow-auto space-y-4 mb-4">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-accent/15 mb-4">
                <Bot size={28} className="text-accent" />
              </div>
              <h3 className="text-sm font-medium mb-1">Mind OS Assistant</h3>
              <p className="text-xs text-muted max-w-sm mb-6">
                Send anything — I&apos;ll analyze it, save to your vault, create projects, log decisions, or just chat.
              </p>
              <div className="flex flex-wrap justify-center gap-2 max-w-lg">
                {QUICK_PROMPTS.map((p) => (
                  <button key={p} onClick={() => setInput(p)}
                    className="rounded-md border border-border px-3 py-1.5 text-xs text-muted hover:bg-surface-hover hover:text-foreground transition-colors">
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-2xl rounded-lg px-4 py-3 ${
                msg.role === "user" ? "bg-accent/15 text-foreground" : "border border-border bg-surface"
              }`}>
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {msg.attachments.map((att, i) => (
                      <a key={i} href={`/api/vault/file?path=${encodeURIComponent(att.path)}`}
                        target="_blank" rel="noopener noreferrer"
                        className="block rounded-md border border-border overflow-hidden hover:border-accent/50 transition-colors">
                        {att.type.startsWith("image/") ? (
                          <img src={att.localUrl || `/api/vault/file?path=${encodeURIComponent(att.path)}`}
                            alt={att.name} className="h-20 max-w-[160px] object-cover" />
                        ) : (
                          <div className="h-14 px-3 flex items-center gap-2 bg-background">
                            <FileText size={14} className="text-muted shrink-0" />
                            <span className="text-[10px] text-muted truncate max-w-[120px]">{att.name}</span>
                          </div>
                        )}
                      </a>
                    ))}
                  </div>
                )}

                {msg.error ? (
                  <div className="flex items-start gap-2 text-red-400">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    <p className="text-sm">{msg.error}</p>
                  </div>
                ) : (
                  <div className="text-sm whitespace-pre-wrap">{msg.content}</div>
                )}

                {msg.action && (
                  <div className="mt-3 pt-3 border-t border-border">
                    <div className="flex items-center gap-2">
                      {(() => {
                        const Icon = ACTION_ICONS[msg.action.action] || CheckCircle;
                        return <Icon size={12} className="text-emerald-400" />;
                      })()}
                      <span className="text-xs text-emerald-400">
                        {msg.action.result || ACTION_LABELS[msg.action.action] || "Action completed"}
                      </span>
                    </div>
                  </div>
                )}

                {msg.role === "assistant" && msg.model && !msg.error && (
                  <div className="mt-2 text-[10px] text-muted">{msg.model}</div>
                )}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="rounded-lg border border-border bg-surface px-4 py-3">
                <Loader2 size={16} className="animate-spin text-muted" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="border-t border-border pt-4 space-y-2">
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((file, i) => (
                <div key={i} className="relative group rounded-md border border-border bg-background overflow-hidden">
                  {file.type.startsWith("image/") ? (
                    <img src={URL.createObjectURL(file)} alt={file.name} className="h-14 w-14 object-cover" />
                  ) : (
                    <div className="h-14 w-14 flex flex-col items-center justify-center p-1">
                      <FileText size={14} className="text-muted mb-0.5" />
                      <span className="text-[7px] text-muted truncate w-full text-center">{file.name}</span>
                    </div>
                  )}
                  <button onClick={() => removeAttachment(i)}
                    className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <X size={8} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <button onClick={() => fileRef.current?.click()} disabled={!aiReady}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted hover:bg-surface-hover hover:text-foreground disabled:opacity-40 transition-colors shrink-0"
              title="Attach files">
              <Paperclip size={16} />
            </button>
            <input ref={fileRef} type="file" multiple
              accept="image/*,.pdf,.doc,.docx,.txt,.md,.csv,.json,.mp3,.wav,.mp4,.webm"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  setAttachments((prev) => [...prev, ...Array.from(e.target.files!)]);
                  e.target.value = "";
                }
              }}
            />
            <input type="text" value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              placeholder={aiReady ? "Ask anything, capture a thought..." : "Configure API keys in Settings first"}
              disabled={!aiReady}
              className="flex-1 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm text-foreground placeholder:text-muted outline-none focus:border-accent disabled:opacity-50 transition-colors"
            />
            <button onClick={sendMessage}
              disabled={(!input.trim() && attachments.length === 0) || sending || !aiReady}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-white hover:bg-accent-hover disabled:opacity-40 transition-colors shrink-0">
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
        </div>
      </div>

      {/* Captures Panel */}
      {panelOpen && (
        <div className="w-80 shrink-0 border-l border-border ml-4 pl-4 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium flex items-center gap-1.5">
              <Zap size={14} className="text-amber-400" />
              Inbox
              {unprocessed.length > 0 && (
                <span className="text-[10px] bg-amber-400/20 text-amber-400 rounded-full px-1.5 py-0.5">{unprocessed.length}</span>
              )}
            </h3>
            <button onClick={() => setPanelOpen(false)} className="text-muted hover:text-foreground transition-colors">
              <X size={14} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 mb-3">
            <input
              type="text"
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") quickCapture(); }}
              placeholder="Quick capture..."
              className="flex-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-accent transition-colors"
            />
            <button
              onClick={quickCapture}
              disabled={!quickInput.trim() || analyzing}
              className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-white hover:bg-accent-hover disabled:opacity-40 transition-colors shrink-0"
              title="Smart capture"
            >
              {analyzing ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            </button>
          </div>

          <div className="flex-1 overflow-auto space-y-2">
            {capturesLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 size={16} className="animate-spin text-muted" />
              </div>
            ) : (
              <>
                {unprocessed.map((c) => {
                  const isExpanded = expandedCapture === c.id;
                  return (
                    <div key={c.id}
                      onClick={() => setExpandedCapture(isExpanded ? null : c.id)}
                      className={`rounded-md border bg-surface p-2.5 cursor-pointer transition-all ${
                        isExpanded ? "border-accent/40" : "border-border hover:border-border/80"
                      }`}>
                      <p className={`text-xs leading-relaxed ${isExpanded ? "" : "line-clamp-3"}`}>{c.content}</p>
                      <div className="flex items-center gap-1.5 mt-2">
                        <Badge variant="default">{c.type}</Badge>
                        <span className="text-[10px] text-muted">
                          {new Date(c.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      {isExpanded && (
                        <div className="flex items-center gap-1 mt-2.5 pt-2.5 border-t border-border" onClick={(e) => e.stopPropagation()}>
                          <button onClick={() => analyzeCapture(c)}
                            disabled={analyzing}
                            className="flex items-center gap-1 rounded-md bg-amber-400/10 px-2 py-1 text-[10px] font-medium text-amber-400 hover:bg-amber-400/20 disabled:opacity-40 transition-colors">
                            <Sparkles size={10} />
                            Analyze
                          </button>
                          <button onClick={() => sendCaptureToChat(c)}
                            className="flex items-center gap-1 rounded-md bg-accent/10 px-2 py-1 text-[10px] font-medium text-accent hover:bg-accent/20 transition-colors">
                            <Send size={10} />
                            To Chat
                          </button>
                          <button onClick={() => markProcessed(c.id)}
                            className="flex items-center gap-1 rounded-md bg-emerald-400/10 px-2 py-1 text-[10px] font-medium text-emerald-400 hover:bg-emerald-400/20 transition-colors">
                            <Check size={10} />
                            Done
                          </button>
                          <button onClick={() => deleteCapture(c.id)}
                            className="flex items-center gap-1 rounded-md bg-red-400/10 px-2 py-1 text-[10px] font-medium text-red-400 hover:bg-red-400/20 transition-colors ml-auto">
                            <Trash2 size={10} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {processed.length > 0 && (
                  <div className="pt-3 border-t border-border mt-3">
                    <p className="text-[10px] text-muted uppercase tracking-wider font-medium mb-2">Processed ({processed.length})</p>
                    {processed.slice(0, 5).map((c) => (
                      <div key={c.id} className="rounded-md border border-border bg-surface/50 p-2 mb-1.5 opacity-50 group">
                        <p className="text-[11px] leading-relaxed line-clamp-2">{c.content}</p>
                        <div className="flex items-center justify-between mt-1">
                          <Badge variant="default">{c.type}</Badge>
                          <button onClick={() => deleteCapture(c.id)}
                            className="flex h-5 w-5 items-center justify-center rounded text-muted hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100">
                            <Trash2 size={9} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {captures.length === 0 && (
                  <p className="text-xs text-muted text-center py-8">
                    {vaultReady ? "No captures yet" : "Set up vault in Settings"}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import {
  Settings,
  FolderOpen,
  Brain,
  Key,
  Check,
  Loader2,
  Globe,
  ChevronRight,
  RefreshCw,
  Folder,
  Star,
  Send,
} from "lucide-react";
import { vault } from "@/lib/vault-client";
import { useToast } from "@/components/ui/Toast";

interface AIConfigState {
  openaiKey: string;
  openaiBaseUrl: string;
  anthropicKey: string;
  model: string;
  hasOpenai: boolean;
  hasAnthropic: boolean;
}

interface ModelEntry {
  id: string;
  name: string;
  provider: "openai" | "anthropic";
}

interface FolderEntry {
  name: string;
  path: string;
  isVault: boolean;
}

export default function SettingsPage() {
  const [vaultPath, setVaultPath] = useState("");
  const [vaultSaving, setVaultSaving] = useState(false);
  const [vaultLoaded, setVaultLoaded] = useState(false);
  const [browsePath, setBrowsePath] = useState("");
  const [folders, setFolders] = useState<FolderEntry[]>([]);
  const [detectedVaults, setDetectedVaults] = useState<FolderEntry[]>([]);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [browseLoading, setBrowseLoading] = useState(false);

  const [aiConfig, setAiConfig] = useState<AIConfigState | null>(null);
  const [openaiKey, setOpenaiKey] = useState("");
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState("https://api.openai.com/v1");
  const [anthropicKey, setAnthropicKey] = useState("");
  const [selectedModel, setSelectedModel] = useState("");
  const [models, setModels] = useState<ModelEntry[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [customModel, setCustomModel] = useState("");
  const [useCustomModel, setUseCustomModel] = useState(false);
  const [aiSaving, setAiSaving] = useState(false);

  const [tgToken, setTgToken] = useState("");
  const [tgEnabled, setTgEnabled] = useState(false);
  const [tgHasToken, setTgHasToken] = useState(false);
  const [tgMasked, setTgMasked] = useState("");
  const [tgChatId, setTgChatId] = useState("");
  const [tgSaving, setTgSaving] = useState(false);
  const [tgTesting, setTgTesting] = useState(false);

  const toast = useToast();

  useEffect(() => {
    vault
      .getConfig()
      .then((c) => {
        setVaultPath(c.vaultPath);
        setVaultLoaded(true);
      })
      .catch(() => setVaultLoaded(true));

    fetch("/api/ai/config")
      .then((r) => r.json())
      .then((c: AIConfigState) => {
        setAiConfig(c);
        setOpenaiBaseUrl(c.openaiBaseUrl || "https://api.openai.com/v1");
        setSelectedModel(c.model || "gpt-4o");
      })
      .catch(() => {});

    fetch("/api/telegram/config")
      .then((r) => r.json())
      .then((c) => {
        setTgHasToken(c.hasToken);
        setTgMasked(c.botToken || "");
        setTgChatId(c.chatId || "");
        setTgEnabled(c.enabled);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (aiConfig) fetchModels();
  }, [aiConfig]);

  const fetchModels = async () => {
    setModelsLoading(true);
    try {
      const res = await fetch("/api/ai/models");
      const data = await res.json();
      const fetched: ModelEntry[] = data.models || [];
      setModels(fetched);
      if (fetched.length > 0 && data.current) {
        const found = fetched.find((m: ModelEntry) => m.id === data.current);
        if (found) {
          setSelectedModel(data.current);
          setUseCustomModel(false);
        } else {
          setCustomModel(data.current);
          setUseCustomModel(true);
        }
      }
    } catch {
      // fallback — no models loaded
    } finally {
      setModelsLoading(false);
    }
  };

  const browseFolders = async (dirPath?: string) => {
    setBrowseLoading(true);
    try {
      const qs = dirPath ? `?path=${encodeURIComponent(dirPath)}` : "";
      const res = await fetch(`/api/vault/browse${qs}`);
      const data = await res.json();
      setBrowsePath(data.current || "");
      setFolders(data.folders || []);
      setDetectedVaults(data.vaults || []);
      setBrowseOpen(true);
    } catch {
      toast.add("error", "Failed to browse folders");
    } finally {
      setBrowseLoading(false);
    }
  };

  const selectFolder = (folderPath: string) => {
    setVaultPath(folderPath);
    setBrowseOpen(false);
  };

  const navigateUp = () => {
    const parent = browsePath.split("/").slice(0, -1).join("/") || "/";
    browseFolders(parent);
  };

  const saveVault = async () => {
    if (!vaultPath.trim()) return;
    setVaultSaving(true);
    try {
      const result = await vault.setConfig(vaultPath.trim());
      const msg =
        result.created.length > 0
          ? `Vault initialized — created ${result.created.length} folders`
          : "Vault path saved";
      toast.add("success", msg);
    } catch (e: unknown) {
      toast.add("error", e instanceof Error ? e.message : "Failed to save vault config");
    } finally {
      setVaultSaving(false);
    }
  };

  const saveAIConfig = async () => {
    setAiSaving(true);
    try {
      const effectiveModel = useCustomModel ? customModel : selectedModel;
      const body: Record<string, string> = { model: effectiveModel, openaiBaseUrl };
      if (openaiKey && !openaiKey.includes("...")) body.openaiKey = openaiKey;
      if (anthropicKey && !anthropicKey.includes("...")) body.anthropicKey = anthropicKey;

      const res = await fetch("/api/ai/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setAiConfig(data);
      setOpenaiKey("");
      setAnthropicKey("");
      toast.add("success", "AI settings saved");
      fetchModels();
    } catch (e: unknown) {
      toast.add("error", e instanceof Error ? e.message : "Failed to save AI config");
    } finally {
      setAiSaving(false);
    }
  };

  const saveTelegram = async () => {
    setTgSaving(true);
    try {
      const body: Record<string, unknown> = { enabled: tgEnabled };
      if (tgToken && !tgToken.includes("...")) body.botToken = tgToken;

      const res = await fetch("/api/telegram/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setTgHasToken(data.hasToken);
      setTgMasked(data.botToken || "");
      setTgChatId(data.chatId || "");
      setTgEnabled(data.enabled);
      setTgToken("");
      toast.add("success", "Telegram settings saved");
    } catch (e: unknown) {
      toast.add("error", e instanceof Error ? e.message : "Failed to save Telegram config");
    } finally {
      setTgSaving(false);
    }
  };

  const testTelegram = async () => {
    setTgTesting(true);
    try {
      const pollRes = await fetch("/api/telegram/poll", { method: "POST" });
      const pollData = await pollRes.json();
      if (!pollRes.ok) throw new Error(pollData.error);

      if (pollData.processed > 0) {
        toast.add("success", `Received ${pollData.processed} message(s) from Telegram`);
      } else {
        toast.add("info", "Connected — no new messages");
      }

      const configRes = await fetch("/api/telegram/config");
      const configData = await configRes.json();
      setTgChatId(configData.chatId || "");
    } catch (e: unknown) {
      toast.add("error", e instanceof Error ? e.message : "Telegram poll failed");
    } finally {
      setTgTesting(false);
    }
  };

  const openaiModels = models.filter((m) => m.provider === "openai");
  const anthropicModels = models.filter((m) => m.provider === "anthropic");

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold">Settings</h1>
        <p className="text-sm text-muted mt-1">Configure your Mind OS</p>
      </div>

      {/* Vault */}
      <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <FolderOpen size={16} className="text-accent" />
          <h3 className="text-sm font-medium">Vault</h3>
        </div>
        <div>
          <label className="text-xs text-muted block mb-1">Vault Path</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={vaultPath}
              onChange={(e) => setVaultPath(e.target.value)}
              placeholder={vaultLoaded ? "~/mind-os-vault" : "Loading..."}
              className="flex-1 rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent font-mono"
            />
            <button
              onClick={() => browseFolders()}
              disabled={browseLoading}
              className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover hover:text-foreground transition-colors"
            >
              {browseLoading ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Folder size={12} />
              )}
              Browse
            </button>
            <button
              onClick={saveVault}
              disabled={vaultSaving || !vaultPath.trim()}
              className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-40 transition-colors"
            >
              {vaultSaving ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Check size={12} />
              )}
              Save & Init
            </button>
          </div>
          <p className="text-[10px] text-muted mt-1">
            Absolute path to your Markdown vault. Compatible with Obsidian.
          </p>
        </div>

        {browseOpen && (
          <div className="rounded-md border border-border bg-background p-3 space-y-2">
            {detectedVaults.length > 0 && (
              <div className="space-y-1 mb-3">
                <p className="text-[10px] text-muted uppercase tracking-wider font-medium">
                  Detected Obsidian Vaults
                </p>
                {detectedVaults.map((v) => (
                  <button
                    key={v.path}
                    onClick={() => selectFolder(v.path)}
                    className="flex items-center gap-2 w-full rounded-md px-2 py-1.5 text-xs hover:bg-accent/15 transition-colors text-left"
                  >
                    <Star size={12} className="text-amber-400 shrink-0" />
                    <span className="font-medium">{v.name}</span>
                    <span className="text-muted font-mono truncate ml-auto text-[10px]">
                      {v.path}
                    </span>
                  </button>
                ))}
                <div className="border-t border-border my-2" />
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-muted">
              <button
                onClick={navigateUp}
                className="hover:text-foreground transition-colors px-1"
              >
                ..
              </button>
              <span className="font-mono truncate">{browsePath}</span>
            </div>

            <div className="max-h-48 overflow-auto space-y-0.5">
              {folders.map((f) => (
                <div key={f.path} className="flex items-center gap-1">
                  <button
                    onClick={() => selectFolder(f.path)}
                    className={`flex items-center gap-2 flex-1 rounded-md px-2 py-1 text-xs hover:bg-accent/15 transition-colors text-left ${
                      f.isVault ? "text-amber-400" : "text-foreground"
                    }`}
                  >
                    {f.isVault ? (
                      <Star size={11} className="shrink-0" />
                    ) : (
                      <Folder size={11} className="text-muted shrink-0" />
                    )}
                    <span className={f.isVault ? "font-medium" : ""}>
                      {f.name}
                    </span>
                    {f.isVault && (
                      <span className="text-[9px] text-amber-400/70 ml-1">
                        vault
                      </span>
                    )}
                  </button>
                  <button
                    onClick={() => browseFolders(f.path)}
                    className="p-1 text-muted hover:text-foreground transition-colors"
                  >
                    <ChevronRight size={12} />
                  </button>
                </div>
              ))}
              {folders.length === 0 && (
                <p className="text-xs text-muted py-2 text-center">
                  No subfolders
                </p>
              )}
            </div>

            <button
              onClick={() => setBrowseOpen(false)}
              className="text-[10px] text-muted hover:text-foreground transition-colors"
            >
              Close browser
            </button>
          </div>
        )}
      </div>

      {/* AI Model */}
      <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Brain size={16} className="text-accent" />
          <h3 className="text-sm font-medium">AI Model</h3>
          <button
            onClick={fetchModels}
            disabled={modelsLoading}
            className="ml-auto flex items-center gap-1 text-[10px] text-muted hover:text-foreground transition-colors"
          >
            <RefreshCw
              size={10}
              className={modelsLoading ? "animate-spin" : ""}
            />
            Refresh models
          </button>
        </div>
        <div>
          <label className="text-xs text-muted block mb-1">Default Model</label>
          {models.length > 0 ? (
            <select
              value={useCustomModel ? "custom" : selectedModel}
              onChange={(e) => {
                if (e.target.value === "custom") {
                  setUseCustomModel(true);
                } else {
                  setUseCustomModel(false);
                  setSelectedModel(e.target.value);
                }
              }}
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent"
            >
              {openaiModels.length > 0 && (
                <optgroup label="OpenAI">
                  {openaiModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {anthropicModels.length > 0 && (
                <optgroup label="Anthropic">
                  {anthropicModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Other">
                <option value="custom">Custom model ID...</option>
              </optgroup>
            </select>
          ) : (
            <div className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm text-muted">
              {modelsLoading ? (
                <>
                  <Loader2 size={12} className="animate-spin" />
                  Loading available models...
                </>
              ) : (
                "Add an API key below to see available models"
              )}
            </div>
          )}
        </div>
        {useCustomModel && (
          <div>
            <label className="text-xs text-muted block mb-1">
              Custom Model ID
            </label>
            <input
              type="text"
              value={customModel}
              onChange={(e) => setCustomModel(e.target.value)}
              placeholder="e.g. chatgpt-5.5, deepseek-chat, llama-3"
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent font-mono placeholder:text-muted"
            />
            <p className="text-[10px] text-muted mt-1">
              Enter the exact model ID from your provider
            </p>
          </div>
        )}
      </div>

      {/* API Keys */}
      <div className="rounded-lg border border-border bg-surface p-4 space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <Key size={16} className="text-accent" />
          <h3 className="text-sm font-medium">API Keys</h3>
          <span className="text-[10px] text-muted ml-auto">
            Stored locally, never sent to browser
          </span>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs text-muted">OpenAI API Key</label>
            {aiConfig?.hasOpenai && (
              <span className="text-[10px] text-emerald-400">
                Configured: {aiConfig.openaiKey}
              </span>
            )}
          </div>
          <input
            type="password"
            value={openaiKey}
            onChange={(e) => setOpenaiKey(e.target.value)}
            placeholder={aiConfig?.hasOpenai ? "Enter new key to replace" : "sk-..."}
            className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent font-mono placeholder:text-muted"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs text-muted">OpenAI Base URL</label>
          </div>
          <div className="flex items-center gap-2">
            <Globe size={14} className="text-muted shrink-0" />
            <input
              type="text"
              value={openaiBaseUrl}
              onChange={(e) => setOpenaiBaseUrl(e.target.value)}
              placeholder="https://api.openai.com/v1"
              className="flex-1 rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent font-mono placeholder:text-muted"
            />
          </div>
          <p className="text-[10px] text-muted mt-1">
            Change for OpenAI-compatible providers (e.g. OpenRouter, local LLMs)
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs text-muted">Anthropic API Key</label>
            {aiConfig?.hasAnthropic && (
              <span className="text-[10px] text-emerald-400">
                Configured: {aiConfig.anthropicKey}
              </span>
            )}
          </div>
          <input
            type="password"
            value={anthropicKey}
            onChange={(e) => setAnthropicKey(e.target.value)}
            placeholder={
              aiConfig?.hasAnthropic ? "Enter new key to replace" : "sk-ant-..."
            }
            className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent font-mono placeholder:text-muted"
          />
        </div>

        <button
          onClick={saveAIConfig}
          disabled={aiSaving}
          className="flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-40 transition-colors"
        >
          {aiSaving ? (
            <Loader2 size={12} className="animate-spin" />
          ) : (
            <Check size={12} />
          )}
          Save AI Settings
        </button>
      </div>

      {/* Telegram */}
      <div className="rounded-lg border border-border bg-surface p-4 space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <Send size={16} className="text-accent" />
          <h3 className="text-sm font-medium">Telegram Bot</h3>
          {tgHasToken && tgEnabled && (
            <span className="ml-auto text-[10px] text-emerald-400 flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 inline-block" />
              Active
            </span>
          )}
        </div>

        <p className="text-[10px] text-muted -mt-2">
          Send messages from Telegram to capture thoughts on the go.
          Create a bot via @BotFather and paste the token below.
        </p>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs text-muted">Bot Token</label>
            {tgHasToken && (
              <span className="text-[10px] text-emerald-400">
                Configured: {tgMasked}
              </span>
            )}
          </div>
          <input
            type="password"
            value={tgToken}
            onChange={(e) => setTgToken(e.target.value)}
            placeholder={tgHasToken ? "Enter new token to replace" : "123456:ABC-DEF..."}
            className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent font-mono placeholder:text-muted"
          />
        </div>

        {tgChatId && (
          <div className="text-xs text-muted">
            Chat ID: <span className="font-mono text-foreground">{tgChatId}</span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={tgEnabled}
              onChange={(e) => setTgEnabled(e.target.checked)}
              className="rounded border-border accent-accent"
            />
            Enable polling
          </label>

          <div className="flex items-center gap-2">
            {tgHasToken && tgEnabled && (
              <button
                onClick={testTelegram}
                disabled={tgTesting}
                className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover hover:text-foreground transition-colors disabled:opacity-40"
              >
                {tgTesting ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <RefreshCw size={12} />
                )}
                Test Poll
              </button>
            )}
            <button
              onClick={saveTelegram}
              disabled={tgSaving}
              className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-40 transition-colors"
            >
              {tgSaving ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Check size={12} />
              )}
              Save
            </button>
          </div>
        </div>

        {!tgChatId && tgHasToken && tgEnabled && (
          <p className="text-[10px] text-amber-400">
            Send /start to your bot in Telegram to link your chat, then click Test Poll.
          </p>
        )}
      </div>

      {/* About */}
      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="flex items-center gap-2 mb-1">
          <Settings size={16} className="text-accent" />
          <h3 className="text-sm font-medium">About</h3>
        </div>
        <p className="text-xs text-muted">
          Daler Mind OS v0.3.0 — Local-first AI operating system with Markdown
          vault
        </p>
        <p className="text-xs text-muted mt-1">
          Vault is Obsidian-compatible. Open the same folder in Obsidian anytime.
        </p>
      </div>
    </div>
  );
}

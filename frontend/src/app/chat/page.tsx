"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Send, Bot, User, Plus, CheckSquare, Brain, Copy, History } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { Agent, ChatMessage } from "@/types";

function genId() {
  return crypto.randomUUID();
}

export default function ChatPage() {
  const searchParams = useSearchParams();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState(genId);
  const [sending, setSending] = useState(false);
  const [showMentions, setShowMentions] = useState(false);
  const [mentionFilter, setMentionFilter] = useState("");
  const [conversations, setConversations] = useState<string[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const toast = useToast();

  useEffect(() => {
    api.get<Agent[]>("/api/agents").then(setAgents);
  }, []);

  // Handle ?agent= query param to pre-fill @mention
  useEffect(() => {
    const agentSlug = searchParams.get("agent");
    if (agentSlug && !input) {
      setInput(`@${agentSlug} `);
      inputRef.current?.focus();
    }
  }, [searchParams]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleInput = (value: string) => {
    setInput(value);
    const lastAt = value.lastIndexOf("@");
    if (lastAt !== -1 && lastAt === value.length - 1 - (value.length - 1 - lastAt)) {
      const afterAt = value.slice(lastAt + 1);
      if (!afterAt.includes(" ")) {
        setShowMentions(true);
        setMentionFilter(afterAt.toLowerCase());
        return;
      }
    }
    setShowMentions(false);
  };

  const insertMention = (slug: string) => {
    const lastAt = input.lastIndexOf("@");
    const newInput = input.slice(0, lastAt) + `@${slug} `;
    setInput(newInput);
    setShowMentions(false);
    inputRef.current?.focus();
  };

  const filteredAgents = agents.filter(
    (a) =>
      a.slug.toLowerCase().includes(mentionFilter) ||
      a.name.toLowerCase().includes(mentionFilter)
  );

  const sendMessage = async () => {
    if (!input.trim() || sending) return;
    setSending(true);

    const userMsg: ChatMessage = {
      id: genId(),
      conversation_id: conversationId,
      role: "user",
      agent_id: null,
      content: input.trim(),
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    try {
      const response = await api.post<ChatMessage[]>(
        "/api/chat/messages",
        {
          conversation_id: conversationId,
          content: userMsg.content,
        }
      );
      const agentMsg = response.find((m) => m.role === "agent");
      if (agentMsg) {
        setMessages((prev) => [...prev, agentMsg]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: genId(),
          conversation_id: conversationId,
          role: "system" as const,
          agent_id: null,
          content: "Failed to get a response. Please try again.",
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const agentName = (agentId: string | null) => {
    if (!agentId) return "System";
    const a = agents.find((ag) => ag.id === agentId);
    return a?.name || "Agent";
  };

  const saveAsTask = async (msg: ChatMessage) => {
    try {
      await api.post("/api/tasks", {
        title: msg.content.slice(0, 100),
        description: msg.content,
        status: "pending",
        priority: "medium",
      });
      toast.add("success", "Saved as task");
    } catch {
      toast.add("error", "Failed to save task");
    }
  };

  const saveAsMemory = async (msg: ChatMessage) => {
    try {
      await api.post("/api/memory", {
        type: msg.role === "agent" ? "insight" : "note",
        title: msg.content.slice(0, 100),
        content: msg.content,
        tags: ["chat"],
      });
      toast.add("success", "Saved to memory");
    } catch {
      toast.add("error", "Failed to save to memory");
    }
  };

  const copyMessage = (content: string) => {
    navigator.clipboard.writeText(content);
    toast.add("info", "Copied to clipboard");
  };

  const newChat = () => {
    // Save current conversation to history if it has messages
    if (messages.length > 0) {
      setConversations((prev) => [conversationId, ...prev.filter((c) => c !== conversationId)]);
    }
    setConversationId(genId());
    setMessages([]);
    setInput("");
    inputRef.current?.focus();
  };

  const loadConversation = async (convId: string) => {
    try {
      const msgs = await api.get<ChatMessage[]>(`/api/chat/messages?conversation_id=${convId}`);
      setMessages(msgs);
      setConversationId(convId);
      setShowHistory(false);
    } catch {
      toast.add("error", "Failed to load conversation");
    }
  };

  return (
    <div className="flex h-full flex-col -m-6">
      {/* Chat header */}
      <div className="flex items-center justify-between border-b border-border px-6 py-3">
        <div>
          <h1 className="text-sm font-semibold">Unified Chat</h1>
          <p className="text-xs text-muted">
            Use @agent to direct messages — e.g. @asita, @thinklog, @intelflow
          </p>
        </div>
        <div className="flex items-center gap-2">
          {conversations.length > 0 && (
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="flex h-7 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs text-muted hover:bg-surface-hover hover:text-foreground"
            >
              <History size={14} />
              History
            </button>
          )}
          <button
            onClick={newChat}
            className="flex h-7 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs text-muted hover:bg-surface-hover hover:text-foreground"
          >
            <Plus size={14} />
            New Chat
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* History sidebar */}
        {showHistory && conversations.length > 0 && (
          <div className="w-56 border-r border-border overflow-auto p-3 space-y-1">
            <p className="text-[10px] font-semibold uppercase text-muted mb-2 tracking-wider">Recent Chats</p>
            {conversations.map((convId) => (
              <button
                key={convId}
                onClick={() => loadConversation(convId)}
                className={`w-full text-left rounded-md px-2.5 py-2 text-xs truncate transition-colors ${
                  convId === conversationId
                    ? "bg-accent/15 text-accent"
                    : "text-muted hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                {convId.slice(0, 8)}...
              </button>
            ))}
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-auto px-6 py-4 space-y-4">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15 mb-4">
                <Bot size={24} className="text-accent" />
              </div>
              <h3 className="text-sm font-medium mb-1">Start a conversation</h3>
              <p className="text-xs text-muted max-w-xs">
                Type a message or use @agent to talk to a specific assistant.
                Try @asita, @thinklog, or @intelflow.
              </p>
              {/* Quick agent buttons */}
              <div className="flex gap-2 mt-4">
                {agents.slice(0, 3).map((a) => (
                  <button
                    key={a.id}
                    onClick={() => { setInput(`@${a.slug} `); inputRef.current?.focus(); }}
                    className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs text-muted hover:bg-surface-hover hover:text-foreground transition-colors"
                  >
                    <Bot size={12} className="text-accent" />
                    @{a.slug}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`group flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.role !== "user" && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/15">
                  <Bot size={14} className="text-accent" />
                </div>
              )}
              <div className="max-w-[70%]">
                <div
                  className={`rounded-lg px-3.5 py-2.5 text-sm ${
                    msg.role === "user"
                      ? "bg-accent text-white"
                      : "bg-surface border border-border"
                  }`}
                >
                  {msg.role !== "user" && (
                    <p className="text-xs text-muted mb-1 font-medium">
                      {agentName(msg.agent_id)}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
                {/* Message actions */}
                <div className="flex items-center gap-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => copyMessage(msg.content)}
                    className="flex h-5 items-center gap-0.5 rounded px-1.5 text-[10px] text-muted hover:bg-surface-hover hover:text-foreground"
                    title="Copy"
                  >
                    <Copy size={10} />
                  </button>
                  <button
                    onClick={() => saveAsTask(msg)}
                    className="flex h-5 items-center gap-0.5 rounded px-1.5 text-[10px] text-muted hover:bg-surface-hover hover:text-foreground"
                    title="Save as task"
                  >
                    <CheckSquare size={10} /> Task
                  </button>
                  <button
                    onClick={() => saveAsMemory(msg)}
                    className="flex h-5 items-center gap-0.5 rounded px-1.5 text-[10px] text-muted hover:bg-surface-hover hover:text-foreground"
                    title="Save to memory"
                  >
                    <Brain size={10} /> Memory
                  </button>
                </div>
              </div>
              {msg.role === "user" && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-700">
                  <User size={14} className="text-zinc-300" />
                </div>
              )}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Input */}
      <div className="relative border-t border-border px-6 py-3">
        {showMentions && filteredAgents.length > 0 && (
          <div className="absolute bottom-full left-6 mb-1 w-56 rounded-lg border border-border bg-surface shadow-lg overflow-hidden">
            {filteredAgents.map((a) => (
              <button
                key={a.id}
                onClick={() => insertMention(a.slug)}
                className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-surface-hover text-left"
              >
                <Bot size={14} className="text-accent" />
                <span className="font-medium">@{a.slug}</span>
                <span className="text-xs text-muted ml-auto">{a.role}</span>
              </button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => handleInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message your agents... (@ to mention)"
            rows={1}
            className="flex-1 resize-none rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent"
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || sending}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-white hover:bg-accent-hover disabled:opacity-40 transition-colors"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

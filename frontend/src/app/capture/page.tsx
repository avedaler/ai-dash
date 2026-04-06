"use client";

import { useRef, useState } from "react";
import {
  FileText,
  Mic,
  Upload,
  Send,
  Square,
  Loader2,
  CheckCircle,
  Brain,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { MemoryItem } from "@/types";

type Tab = "text" | "audio" | "file";

export default function CapturePage() {
  const [tab, setTab] = useState<Tab>("text");
  const [textContent, setTextContent] = useState("");
  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<MemoryItem | null>(null);

  // Audio state
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // File state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toast = useToast();

  const resetResult = () => setResult(null);

  // ── Text Capture ────────────────────────────────────────────────────

  const captureText = async () => {
    if (!textContent.trim()) return;
    setProcessing(true);
    resetResult();
    try {
      const formData = new FormData();
      formData.append("content", textContent);
      if (title.trim()) formData.append("title", title);
      if (tags.trim()) formData.append("tags", tags);

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/capture/text`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("aidash_token")}`,
          },
          body: formData,
        }
      );
      if (!res.ok) throw new Error("Capture failed");
      const memory: MemoryItem = await res.json();
      setResult(memory);
      setTextContent("");
      setTitle("");
      setTags("");
      toast.add("success", "Captured and processed through memory pipeline");
    } catch {
      toast.add("error", "Failed to capture text");
    } finally {
      setProcessing(false);
    }
  };

  // ── Audio Capture ───────────────────────────────────────────────────

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setAudioBlob(blob);
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorder.start();
      setRecording(true);
    } catch {
      toast.add("error", "Microphone access denied");
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const captureAudio = async () => {
    if (!audioBlob) return;
    setProcessing(true);
    resetResult();
    try {
      const formData = new FormData();
      formData.append("file", audioBlob, "recording.webm");
      if (title.trim()) formData.append("title", title);
      if (tags.trim()) formData.append("tags", tags);

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/capture/audio`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("aidash_token")}`,
          },
          body: formData,
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Capture failed");
      }
      const memory: MemoryItem = await res.json();
      setResult(memory);
      setAudioBlob(null);
      setTitle("");
      setTags("");
      toast.add("success", "Audio transcribed and captured");
    } catch (e: any) {
      toast.add("error", e.message || "Failed to capture audio");
    } finally {
      setProcessing(false);
    }
  };

  // ── File Capture ────────────────────────────────────────────────────

  const captureFile = async () => {
    if (!selectedFile) return;
    setProcessing(true);
    resetResult();
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (title.trim()) formData.append("title", title);
      if (tags.trim()) formData.append("tags", tags);

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/capture/file`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("aidash_token")}`,
          },
          body: formData,
        }
      );
      if (!res.ok) throw new Error("Capture failed");
      const memory: MemoryItem = await res.json();
      setResult(memory);
      setSelectedFile(null);
      setTitle("");
      setTags("");
      toast.add("success", "File processed and captured");
    } catch {
      toast.add("error", "Failed to capture file");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Capture"
        description="Capture text, voice notes, or files into the memory system"
      />

      {/* Tab bar */}
      <div className="flex items-center gap-1 mb-6 border-b border-border">
        {([
          { key: "text", icon: FileText, label: "Text" },
          { key: "audio", icon: Mic, label: "Voice" },
          { key: "file", icon: Upload, label: "File" },
        ] as const).map(({ key, icon: Icon, label }) => (
          <button
            key={key}
            onClick={() => { setTab(key); resetResult(); }}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === key
                ? "border-accent text-accent"
                : "border-transparent text-muted hover:text-foreground"
            }`}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      {/* Shared fields */}
      <div className="max-w-2xl space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Title (optional)</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Auto-generated if left blank"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Tags (comma-separated)</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="e.g. meeting, product, q2"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </div>
        </div>

        {/* Text input */}
        {tab === "text" && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs text-muted">Content</label>
              <textarea
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                placeholder="Type or paste anything — thoughts, notes, meeting minutes, decisions..."
                rows={8}
                className="w-full resize-none rounded-md border border-border bg-background px-3 py-2.5 text-sm placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent"
                autoFocus
              />
            </div>
            <button
              onClick={captureText}
              disabled={!textContent.trim() || processing}
              className="flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-40 transition-colors"
            >
              {processing ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              {processing ? "Processing..." : "Capture & Process"}
            </button>
          </div>
        )}

        {/* Audio input */}
        {tab === "audio" && (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-4 rounded-lg border border-border bg-surface p-8">
              {!audioBlob ? (
                <>
                  <button
                    onClick={recording ? stopRecording : startRecording}
                    className={`flex h-16 w-16 items-center justify-center rounded-full transition-colors ${
                      recording
                        ? "bg-red-500 hover:bg-red-600 animate-pulse"
                        : "bg-accent hover:bg-accent-hover"
                    }`}
                  >
                    {recording ? (
                      <Square size={24} className="text-white" />
                    ) : (
                      <Mic size={24} className="text-white" />
                    )}
                  </button>
                  <p className="text-sm text-muted">
                    {recording ? "Recording... Click to stop" : "Click to start recording"}
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15">
                      <CheckCircle size={20} className="text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Recording ready</p>
                      <p className="text-xs text-muted">
                        {(audioBlob.size / 1024).toFixed(0)} KB
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setAudioBlob(null)}
                      className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover"
                    >
                      Discard
                    </button>
                    <button
                      onClick={captureAudio}
                      disabled={processing}
                      className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-40"
                    >
                      {processing ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                      {processing ? "Transcribing..." : "Transcribe & Capture"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* File input */}
        {tab === "file" && (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.csv,.json,.log,.xml,.html,.py,.js,.ts"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-surface p-8 text-sm text-muted hover:border-accent/30 hover:bg-surface-hover transition-colors"
            >
              <Upload size={18} />
              {selectedFile ? selectedFile.name : "Click to select a text file"}
            </button>
            {selectedFile && (
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted">
                  {selectedFile.name} — {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
                <button
                  onClick={captureFile}
                  disabled={processing}
                  className="flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-40"
                >
                  {processing ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  {processing ? "Processing..." : "Capture & Process"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Pipeline Result */}
        {result && (
          <div className="mt-6 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Brain size={16} className="text-emerald-400" />
              <h3 className="text-sm font-medium text-emerald-400">Memory Captured</h3>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex gap-2">
                <span className="text-muted w-16 shrink-0">Type:</span>
                <span className="capitalize">{result.type}</span>
              </div>
              <div className="flex gap-2">
                <span className="text-muted w-16 shrink-0">Title:</span>
                <span>{result.title}</span>
              </div>
              {result.summary && (
                <div className="flex gap-2">
                  <span className="text-muted w-16 shrink-0">Summary:</span>
                  <span className="text-muted">{result.summary}</span>
                </div>
              )}
              {result.tags && result.tags.length > 0 && (
                <div className="flex gap-2">
                  <span className="text-muted w-16 shrink-0">Tags:</span>
                  <div className="flex flex-wrap gap-1">
                    {result.tags.map((tag: string) => (
                      <span key={tag} className="rounded-md border border-border px-1.5 py-0.5 text-[10px] text-muted">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

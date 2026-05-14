"use client";

import { useEffect, useState } from "react";
import {
  FolderOpen,
  FileText,
  ChevronRight,
  ChevronDown,
  ArrowLeft,
  Loader2,
  Search,
  BookOpen,
} from "lucide-react";
import { vault } from "@/lib/vault-client";
import { useVaultSync } from "@/hooks/useVaultSync";

interface VaultEntry {
  name: string;
  path: string;
  isDir: boolean;
}

interface TreeNode extends VaultEntry {
  children?: TreeNode[];
  expanded?: boolean;
  loading?: boolean;
}

export default function VaultPage() {
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [vaultReady, setVaultReady] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{
    path: string;
    name: string;
    frontmatter: Record<string, string>;
    body: string;
  } | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const loadRoot = async () => {
    setLoading(true);
    try {
      await vault.getConfig();
      setVaultReady(true);
      const { entries } = await vault.list(".");
      const sorted = sortEntries(entries);
      setTree(sorted.map((e) => ({ ...e, children: undefined, expanded: false })));
    } catch {
      // vault not configured
    } finally {
      setLoading(false);
    }
  };

  useVaultSync(loadRoot);
  useEffect(() => { loadRoot(); }, []);

  const sortEntries = (entries: VaultEntry[]): VaultEntry[] => {
    return [...entries].sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  };

  const toggleFolder = async (path: string) => {
    const toggle = async (nodes: TreeNode[]): Promise<TreeNode[]> => {
      const result: TreeNode[] = [];
      for (const node of nodes) {
        if (node.path === path && node.isDir) {
          if (node.expanded) {
            result.push({ ...node, expanded: false });
          } else if (node.children) {
            result.push({ ...node, expanded: true });
          } else {
            result.push({ ...node, loading: true });
            try {
              const { entries } = await vault.list(node.path);
              const sorted = sortEntries(entries);
              const children = sorted.map((e) => ({
                ...e,
                children: undefined,
                expanded: false,
              }));
              result[result.length - 1] = {
                ...node,
                expanded: true,
                loading: false,
                children,
              };
            } catch {
              result[result.length - 1] = { ...node, loading: false };
            }
          }
        } else if (node.children) {
          result.push({ ...node, children: await toggle(node.children) });
        } else {
          result.push(node);
        }
      }
      return result;
    };
    setTree(await toggle(tree));
  };

  const openFile = async (path: string, name: string) => {
    setFileLoading(true);
    setSelectedFile(null);
    try {
      const doc = await vault.read(path);
      setSelectedFile({
        path,
        name,
        frontmatter: doc.frontmatter,
        body: doc.body,
      });
    } catch {
      setSelectedFile({
        path,
        name,
        frontmatter: {},
        body: "(Could not read file)",
      });
    } finally {
      setFileLoading(false);
    }
  };

  const filterTree = (nodes: TreeNode[], query: string): TreeNode[] => {
    if (!query) return nodes;
    const q = query.toLowerCase();
    const filter = (ns: TreeNode[]): TreeNode[] => {
      const result: TreeNode[] = [];
      for (const n of ns) {
        if (n.name.toLowerCase().includes(q)) {
          result.push(n);
        } else if (n.children) {
          const filtered = filter(n.children);
          if (filtered.length > 0) {
            result.push({ ...n, children: filtered, expanded: true });
          }
        }
      }
      return result;
    };
    return filter(nodes);
  };

  const displayTree = filterTree(tree, searchQuery);

  return (
    <div className="flex h-[calc(100vh-7.5rem)] gap-4">
      {/* File tree */}
      <div className="w-72 shrink-0 flex flex-col rounded-lg border border-border bg-surface overflow-hidden">
        <div className="p-3 border-b border-border">
          <div className="flex items-center gap-2 mb-2">
            <BookOpen size={16} className="text-accent" />
            <h2 className="text-sm font-medium">Vault Explorer</h2>
          </div>
          <div className="relative">
            <Search
              size={12}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search files..."
              className="w-full rounded-md border border-border bg-background pl-7 pr-3 py-1.5 text-xs outline-none focus:border-accent placeholder:text-muted"
            />
          </div>
        </div>

        <div className="flex-1 overflow-auto p-2">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={16} className="animate-spin text-muted" />
            </div>
          ) : !vaultReady ? (
            <p className="text-xs text-muted text-center py-8">
              Set up vault in Settings
            </p>
          ) : (
            <TreeView
              nodes={displayTree}
              onToggle={toggleFolder}
              onSelect={openFile}
              selectedPath={selectedFile?.path || null}
              depth={0}
            />
          )}
        </div>
      </div>

      {/* File preview */}
      <div className="flex-1 rounded-lg border border-border bg-surface overflow-hidden flex flex-col">
        {fileLoading ? (
          <div className="flex items-center justify-center flex-1">
            <Loader2 size={20} className="animate-spin text-muted" />
          </div>
        ) : selectedFile ? (
          <>
            <div className="p-4 border-b border-border">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedFile(null)}
                  className="text-muted hover:text-foreground transition-colors"
                >
                  <ArrowLeft size={14} />
                </button>
                <FileText size={14} className="text-accent" />
                <h2 className="text-sm font-medium">{selectedFile.name}</h2>
              </div>
              <p className="text-[10px] text-muted mt-1 font-mono">
                {selectedFile.path}
              </p>

              {Object.keys(selectedFile.frontmatter).length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {Object.entries(selectedFile.frontmatter).map(([k, v]) => (
                    <span
                      key={k}
                      className="rounded-md bg-surface-hover px-2 py-0.5 text-[10px] text-muted"
                    >
                      <span className="text-foreground">{k}:</span> {v}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex-1 overflow-auto p-4">
              <div className="prose prose-sm prose-invert max-w-none">
                <pre className="whitespace-pre-wrap text-sm text-foreground font-sans leading-relaxed">
                  {selectedFile.body}
                </pre>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-accent/15 mb-4">
              <BookOpen size={28} className="text-accent" />
            </div>
            <h3 className="text-sm font-medium mb-1">Vault Explorer</h3>
            <p className="text-xs text-muted max-w-sm">
              Browse all files and folders in your Obsidian vault.
              Click any file to preview its contents.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function TreeView({
  nodes,
  onToggle,
  onSelect,
  selectedPath,
  depth,
}: {
  nodes: TreeNode[];
  onToggle: (path: string) => void;
  onSelect: (path: string, name: string) => void;
  selectedPath: string | null;
  depth: number;
}) {
  return (
    <div className="space-y-0.5">
      {nodes.map((node) => (
        <div key={node.path}>
          <button
            onClick={() =>
              node.isDir ? onToggle(node.path) : onSelect(node.path, node.name)
            }
            className={`flex items-center gap-1.5 w-full rounded-md px-2 py-1 text-xs transition-colors text-left ${
              selectedPath === node.path
                ? "bg-accent/15 text-accent"
                : "text-foreground hover:bg-surface-hover"
            }`}
            style={{ paddingLeft: `${depth * 12 + 8}px` }}
          >
            {node.isDir ? (
              node.loading ? (
                <Loader2 size={11} className="animate-spin text-muted shrink-0" />
              ) : node.expanded ? (
                <ChevronDown size={11} className="text-muted shrink-0" />
              ) : (
                <ChevronRight size={11} className="text-muted shrink-0" />
              )
            ) : (
              <span className="w-[11px] shrink-0" />
            )}
            {node.isDir ? (
              <FolderOpen size={13} className="text-amber-400 shrink-0" />
            ) : (
              <FileText size={13} className="text-muted shrink-0" />
            )}
            <span className="truncate">{node.name}</span>
          </button>

          {node.isDir && node.expanded && node.children && (
            <TreeView
              nodes={node.children}
              onToggle={onToggle}
              onSelect={onSelect}
              selectedPath={selectedPath}
              depth={depth + 1}
            />
          )}
        </div>
      ))}
      {nodes.length === 0 && (
        <p className="text-[10px] text-muted py-2 text-center">Empty</p>
      )}
    </div>
  );
}

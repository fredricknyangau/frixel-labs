"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { Alert, Button, Field, Select, StatusPill } from "@/components/ui";
import { apiFetch, apiSend } from "@/lib/client-api";

export interface ContentFileEntry {
  path: string;
  category: "course" | "lesson" | "guide" | "path" | "root";
  course_slug: string | null;
  size_bytes: number;
  updated_at: string;
}

export interface ContentFileListResponse {
  writable: boolean;
  root_hint: string;
  files: ContentFileEntry[];
}

function starterLessonTemplate(slug: string, title: string): string {
  return `---
slug: ${slug}
title: ${title}
estimated_minutes: 20
outcomes:
  - Explain the core concept of ${title}
prerequisites_text: []
requires: []
review_status: draft
summary: |
  - Key takeaway 1
  - Key takeaway 2
next_step: |
  Continue to the next lesson.
---

## Overview {#overview}

Write your lesson content here.

:::tip
Add callouts using \`:::tip\`, \`:::warning\`, \`:::definition\`, or \`:::example\`.
:::
`;
}

export function ContentEditor({
  initial,
  initialFile,
  canWrite,
}: {
  initial: ContentFileListResponse;
  initialFile: { path: string; content: string; updated_at: string } | null;
  canWrite: boolean;
}) {
  const toast = useToast();
  const [files, setFiles] = useState<ContentFileEntry[]>(initial.files);
  const [filter, setFilter] = useState("");
  const [selectedPath, setSelectedPath] = useState<string | null>(initialFile?.path ?? initial.files[0]?.path ?? null);
  const [content, setContent] = useState(initialFile?.content ?? "");
  const [savedContent, setSavedContent] = useState(initialFile?.content ?? "");
  const [loadingFile, setLoadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  // New lesson modal state
  const [newOpen, setNewOpen] = useState(false);
  const courseSlugs = useMemo(
    () => Array.from(new Set(files.map((f) => f.course_slug).filter((s): s is string => !!s))),
    [files],
  );
  const [newCourse, setNewCourse] = useState(courseSlugs[0] ?? "build-with-ai-ship-it-properly");
  const [newSlug, setNewSlug] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newError, setNewError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const dirty = content !== savedContent;

  const loadFile = useCallback(async (filePath: string) => {
    setLoadingFile(true);
    setError(null);
    const res = await apiFetch<{ path: string; content: string; updated_at: string }>(
      `/admin/academy/content/file?path=${encodeURIComponent(filePath)}`,
    );
    setLoadingFile(false);
    if (!res.ok) {
      setError(res.message ?? "Could not load file.");
      return;
    }
    setSelectedPath(res.data.path);
    setContent(res.data.content);
    setSavedContent(res.data.content);
  }, []);

  const handleSave = useCallback(async () => {
    if (!selectedPath || !canWrite || saving) return;
    const note = reason.trim() || `Update ${selectedPath}`;
    setSaving(true);
    setError(null);
    const res = await apiSend<{ path: string; updated_at: string }>("PUT", "/admin/academy/content/file", {
      path: selectedPath,
      content,
      reason: note,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.message ?? "Validation failed. Changes were rolled back.");
      return;
    }
    setSavedContent(content);
    setReason("");
    toast("Saved and validated.", "ok");
  }, [selectedPath, canWrite, saving, reason, content, toast]);

  // Ctrl/⌘+S shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirty && canWrite) void handleSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dirty, canWrite, handleSave]);

  async function handlePublish() {
    if (!canWrite || publishing) return;
    setPublishing(true);
    setError(null);
    const res = await apiSend<{ summary: Record<string, unknown> }>("POST", "/admin/academy/content/publish");
    setPublishing(false);
    if (!res.ok) {
      setError(res.message ?? "Publish failed.");
      return;
    }
    toast("Content published to database.", "ok");
  }

  async function handleCreateLesson(e: React.FormEvent) {
    e.preventDefault();
    const slug = newSlug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
    const title = newTitle.trim();
    if (!slug) return setNewError("Enter a valid lesson slug (lowercase letters, numbers, hyphens).");
    if (!title) return setNewError("Enter a lesson title.");
    const relPath = `courses/${newCourse}/lessons/${slug}.md`;
    const body = starterLessonTemplate(slug, title);
    setCreating(true);
    setNewError(null);
    const res = await apiSend<{ path: string; updated_at: string }>("POST", "/admin/academy/content/file", {
      path: relPath,
      content: body,
      reason: `Create lesson ${slug}`,
    });
    setCreating(false);
    if (!res.ok) {
      setNewError(res.message ?? "Could not create lesson.");
      return;
    }
    const listRes = await apiFetch<ContentFileListResponse>("/admin/academy/content/files");
    if (listRes.ok) setFiles(listRes.data.files);
    setNewOpen(false);
    setNewSlug("");
    setNewTitle("");
    toast(`Created ${relPath}. Remember to add "${slug}" to course.yaml.`, "ok");
    await loadFile(relPath);
  }

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return files;
    return files.filter((f) => f.path.toLowerCase().includes(q));
  }, [files, filter]);

  return (
    <div className="space-y-4">
      {!initial.writable ? (
        <Alert tone="info">
          Read-only mode: <span className="font-mono">{initial.root_hint}</span> is not writable in this environment. Edit content in Git and merge to <span className="font-mono">main</span> to publish.
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4 items-start">
        {/* Left: File Tree */}
        <aside className="rounded-[var(--radius-card)] border border-border-card bg-surface-0 p-3 space-y-3 lg:sticky lg:top-[72px]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-text-meta">
              Files ({filtered.length})
            </span>
            {canWrite ? (
              <Button variant="secondary" onClick={() => { setNewError(null); setNewOpen(true); }}>
                + New lesson
              </Button>
            ) : null}
          </div>
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter files…"
            aria-label="Filter content files"
            className="block min-h-9 w-full rounded-md border border-border bg-surface-1 px-3 text-xs text-text-primary placeholder:text-text-placeholder transition-colors hover:border-neutral-4 focus-visible:border-accent"
          />
          <ul className="m-0 p-0 list-none max-h-[60vh] overflow-y-auto space-y-0.5">
            {filtered.map((f) => {
              const active = f.path === selectedPath;
              const short = f.path.split("/").slice(-1)[0] ?? f.path;
              return (
                <li key={f.path}>
                  <button
                    type="button"
                    onClick={() => {
                      if (dirty && !window.confirm("Discard unsaved changes?")) return;
                      void loadFile(f.path);
                    }}
                    className={`w-full text-left rounded-md px-2.5 py-2 text-xs transition-colors cursor-pointer flex flex-col gap-0.5 ${
                      active
                        ? "bg-surface-1 text-accent font-medium"
                        : "text-text-secondary hover:bg-surface-1 hover:text-text-primary"
                    }`}
                  >
                    <span className="truncate font-mono">{short}</span>
                    <span className="truncate text-[10.5px] text-text-meta">{f.path}</span>
                  </button>
                </li>
              );
            })}
            {filtered.length === 0 ? <li className="px-2 py-4 text-xs text-text-meta">No files match.</li> : null}
          </ul>
        </aside>

        {/* Right: Editor Pane */}
        <section className="rounded-[var(--radius-card)] border border-border-card bg-surface-0 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-3">
            <div className="min-w-0 flex items-center gap-2">
              <span className="truncate font-mono text-xs text-text-primary">{selectedPath ?? "Select a file"}</span>
              {dirty ? <StatusPill variant="warn" showDot={false}>Unsaved</StatusPill> : <StatusPill variant="ok" showDot={false}>Saved</StatusPill>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canWrite ? (
                <>
                  <Button variant="secondary" onClick={handlePublish} disabled={publishing || dirty}>
                    {publishing ? "Publishing…" : "Publish to DB"}
                  </Button>
                  <Button onClick={handleSave} disabled={!dirty || saving || !selectedPath}>
                    {saving ? "Validating…" : "Save & Validate"}
                  </Button>
                </>
              ) : null}
            </div>
          </div>

          {error ? <Alert>{error}</Alert> : null}

          {canWrite ? (
            <Field
              id="content-save-reason"
              label="Edit note (recorded in the audit log; optional — defaults to file path)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Fix typo in quiz explanation"
            />
          ) : null}

          <textarea
            aria-label="Markdown content editor"
            value={loadingFile ? "Loading…" : content}
            onChange={(e) => setContent(e.target.value)}
            readOnly={!canWrite || loadingFile}
            spellCheck={false}
            rows={26}
            className="block w-full rounded-lg border border-border bg-canvas p-4 font-mono text-[13px] leading-relaxed text-text-primary focus-visible:border-accent focus-visible:outline-none resize-y"
          />

          <p className="m-0 text-xs text-text-meta">
            Saves write directly to <span className="font-mono">content/academy/</span> and run the full Zod validator (rolling back automatically if invalid). Use <span className="font-mono">Ctrl/⌘+S</span> to save, then click <strong>Publish to DB</strong> to preview live in Academy.
          </p>
        </section>
      </div>

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Create a new lesson">
        <form onSubmit={handleCreateLesson} className="space-y-4">
          <Select id="new-lesson-course" label="Course" value={newCourse} onChange={(e) => setNewCourse(e.target.value)}>
            {courseSlugs.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Field id="new-lesson-title" label="Lesson title" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Prompt evaluation in practice" />
          <Field
            id="new-lesson-slug"
            label="Lesson slug"
            required
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            placeholder="prompt-evaluation-in-practice"
            hint={`Creates courses/${newCourse}/lessons/${newSlug || "<slug>"}.md`}
          />
          {newError ? <Alert>{newError}</Alert> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setNewOpen(false)} disabled={creating}>Cancel</Button>
            <Button type="submit" disabled={creating}>{creating ? "Creating…" : "Create lesson"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

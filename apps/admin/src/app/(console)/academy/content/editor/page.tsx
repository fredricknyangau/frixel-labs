import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { failureView } from "@/lib/page-errors";
import type { Me } from "@/lib/types";
import { ContentEditor, type ContentFileListResponse } from "./content-editor";

export const metadata: Metadata = { title: "Content editor" };

export default async function ContentEditorPage() {
  const [filesRes, me] = await Promise.all([
    apiGet<ContentFileListResponse>("/admin/academy/content/files"),
    apiGet<Me>("/admin/me"),
  ]);

  if (!filesRes.ok) return failureView(filesRes, "content files");
  const firstPath = filesRes.data.files[0]?.path;
  const firstFileRes = firstPath
    ? await apiGet<{ path: string; content: string; updated_at: string }>(`/admin/academy/content/file?path=${encodeURIComponent(firstPath)}`)
    : null;
  const initialFile = firstFileRes && firstFileRes.ok ? firstFileRes.data : null;
  const canWrite = me.ok && me.data.permissions.includes("academy.access:write") && filesRes.data.writable;

  return (
    <div className="flex flex-col gap-4 max-w-6xl w-full mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <p className="m-0 text-xs text-text-meta">
            <Link href="/academy/content" className="hover:text-text-primary underline underline-offset-4">Content</Link> / Editor
          </p>
          <h1 className="m-0 text-2xl font-semibold tracking-tight">Markdown editor</h1>
        </div>
      </div>
      <ContentEditor initial={filesRes.data} initialFile={initialFile} canWrite={canWrite} />
    </div>
  );
}

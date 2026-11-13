import type { Metadata } from "next";
import Link from "next/link";
import { Alert, StatusChip } from "@/components/ui";
import { apiGet } from "@/lib/api";
import type { ProductRow } from "@/lib/types";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage() {
  const res = await apiGet<{ items: ProductRow[] }>("/admin/products");
  if (!res.ok) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
        <Alert>{res.status === 403 ? "You do not have access to the product registry." : "The registry could not be loaded."}</Alert>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
      <p className="text-text-secondary">What Frixel runs today, with a live health check for each product that has one. The list is a config file in the API; a product appears here only when it exists.</p>
      <div role="region" aria-label="Products and their health" tabIndex={0} className="overflow-x-auto rounded border border-border">
        <table className="w-full min-w-[720px] text-left text-sm">
          <caption className="sr-only">Products and their health</caption>
          <thead className="bg-surface-1 text-text-secondary">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Product</th>
              <th scope="col" className="px-3 py-2 font-medium">Stage</th>
              <th scope="col" className="px-3 py-2 font-medium">Health</th>
              <th scope="col" className="px-3 py-2 font-medium">Detail</th>
            </tr>
          </thead>
          <tbody>
            {res.data.items.map((p) => (
              <tr key={p.id} className="border-t border-border align-top">
                <td className="px-3 py-2"><div className="font-medium">{p.name}</div>{p.publicUrl ? <a className="break-all text-info underline" href={p.publicUrl} target="_blank" rel="noreferrer noopener">{p.publicUrl.replace("https://", "")}</a> : null}<div className="max-w-md text-text-secondary">{p.summary}</div></td>
                <td className="px-3 py-2"><StatusChip status={p.stage} /></td>
                <td className="px-3 py-2"><StatusChip status={p.healthResult.state} /></td>
                <td className="px-3 py-2 font-mono text-xs text-text-secondary">
                  {p.healthResult.latencyMs !== null ? `${p.healthResult.latencyMs} ms` : ""}
                  {p.healthResult.reason ? `${p.healthResult.latencyMs !== null ? ", " : ""}${p.healthResult.reason}` : ""}
                  {p.healthResult.state === "not_configured" && !p.healthResult.reason ? "no health URL configured" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-text-secondary">Checked {res.data.items[0]?.checkedAt.slice(0, 19).replace("T", " ")} UTC. <Link className="text-info underline" href="/products">Check again</Link></p>
      <p className="text-sm text-text-secondary">Leads are not part of this release: the website contact page opens an email draft and stores nothing, so there is no data to show.</p>
    </div>
  );
}

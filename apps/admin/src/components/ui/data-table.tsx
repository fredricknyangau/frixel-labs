"use client";

import type { ReactNode } from "react";
import { EmptyState } from "./empty-state";

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  width?: string;
  className?: string;
  num?: boolean;
  render?: (row: T, index: number) => ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  keyExtractor: (row: T, index: number) => string;
  renderRow?: (row: T, index: number, isSelected: boolean) => ReactNode;
  selectable?: boolean;
  selectedKeys?: string[];
  onSelectionChange?: (keys: string[]) => void;
  batchActions?: ReactNode;
  toolbar?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyPill?: { label: string; variant?: "warn" | "ok" | "bad" | "mute" | "info" | "lime" };
  emptyAction?: ReactNode;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  loading?: boolean;
  className?: string;
  caption?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  renderRow,
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
  batchActions,
  toolbar,
  emptyTitle = "Queue clear",
  emptyDescription = "No items waiting or found in this view.",
  emptyPill = { label: "Done", variant: "ok" },
  emptyAction,
  hasActiveFilters = false,
  onClearFilters,
  loading = false,
  className = "",
  caption,
}: DataTableProps<T>) {
  const allKeys = data.map((item, idx) => keyExtractor(item, idx));
  const allSelected =
    data.length > 0 && selectedKeys.length === data.length && data.length > 0;
  const isPartiallySelected =
    selectedKeys.length > 0 && selectedKeys.length < data.length;

  const handleSelectAll = () => {
    if (!onSelectionChange) return;
    if (allSelected) {
      onSelectionChange([]);
    } else {
      onSelectionChange(allKeys);
    }
  };

  const handleRowSelect = (key: string) => {
    if (!onSelectionChange) return;
    if (selectedKeys.includes(key)) {
      onSelectionChange(selectedKeys.filter((k) => k !== key));
    } else {
      onSelectionChange([...selectedKeys, key]);
    }
  };

  return (
    <div className={`flex flex-col gap-3 w-full ${className}`}>
      {/* Toolbar & Filter Actions (Max 5 items) */}
      {toolbar ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {toolbar}
        </div>
      ) : null}

      {/* Floating / Sticky Batch Bar */}
      {selectable && selectedKeys.length > 0 ? (
        <div className="flex items-center justify-between px-4 py-2.5 bg-surface-1 border border-border-card rounded-md text-xs animate-in fade-in duration-150">
          <div className="flex items-center gap-3">
            <span className="font-mono font-medium text-text-primary">
              {selectedKeys.length} selected
            </span>
            <button
              type="button"
              onClick={() => onSelectionChange?.([])}
              className="text-text-secondary hover:text-text-primary transition-colors underline"
            >
              Deselect
            </button>
          </div>
          {batchActions ? (
            <div className="flex items-center gap-2">{batchActions}</div>
          ) : null}
        </div>
      ) : null}

      {/* Table Container with Horizontal Scroll */}
      <div
        // A horizontally scrollable region must be keyboard reachable (WCAG 2.1.1; axe scrollable-region-focusable).
        tabIndex={0}
        role="region"
        aria-label={caption ?? "Table"}
        className="card overflow-x-auto bg-surface-0 border border-border-card rounded-[var(--radius-card)] focus-visible:outline-2 focus-visible:outline-accent"
      >
        {loading ? (
          <div className="p-8 text-center text-sm text-text-secondary flex items-center justify-center gap-2">
            <span className="inline-block w-4 h-4 rounded-full border-2 border-accent border-t-transparent animate-spin" />
            <span>Loading table data…</span>
          </div>
        ) : data.length === 0 ? (
          hasActiveFilters ? (
            <div className="p-8 text-center flex flex-col items-center justify-center gap-2">
              <p className="m-0 text-sm font-medium text-text-primary">
                No results matching current filters
              </p>
              <p className="m-0 text-xs text-text-secondary">
                Try broadening your search or resetting applied filters.
              </p>
              {onClearFilters ? (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="mt-2 min-h-[30px] px-3 rounded-md bg-surface-1 border border-border text-xs font-medium text-text-primary hover:bg-surface-2 transition-colors"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            <EmptyState
              statusPill={emptyPill}
              title={emptyTitle}
              description={emptyDescription}
              action={emptyAction}
              className="border-0 bg-transparent p-8"
            />
          )
        ) : (
          <table className="tbl w-full min-w-[760px] border-collapse text-left text-sm">
            {caption ? (
              <caption className="sr-only">{caption}</caption>
            ) : null}
            <thead>
              <tr className="border-b border-border-card bg-surface-0 sticky top-0 z-10">
                {selectable ? (
                  <th scope="col" className="w-10 px-3.5 h-[34px] align-middle">
                    <input
                      type="checkbox"
                      aria-label="Select all rows"
                      checked={allSelected}
                      ref={(input) => {
                        if (input) input.indeterminate = isPartiallySelected;
                      }}
                      onChange={handleSelectAll}
                      className="w-4 h-4 rounded border-border bg-surface-0 accent-accent focus-visible:outline-2 focus-visible:outline-accent cursor-pointer"
                    />
                  </th>
                ) : null}
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    style={{ width: col.width }}
                    className={`h-[34px] px-3.5 text-[11px] font-mono tracking-[0.06em] uppercase text-text-meta font-medium whitespace-nowrap align-middle ${
                      col.num ? "text-right" : "text-left"
                    } ${col.className ?? ""}`}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {data.map((row, index) => {
                const key = keyExtractor(row, index);
                const isSelected = selectedKeys.includes(key);

                if (renderRow) {
                  return renderRow(row, index, isSelected);
                }

                return (
                  <tr
                    key={key}
                    className={`transition-colors hover:bg-surface-1/60 ${
                      isSelected ? "bg-surface-1/50" : ""
                    }`}
                  >
                    {selectable ? (
                      <td className="w-10 px-3.5 py-2.5 align-middle">
                        <input
                          type="checkbox"
                          aria-label={`Select row ${index + 1}`}
                          checked={isSelected}
                          onChange={() => handleRowSelect(key)}
                          className="w-4 h-4 rounded border-border bg-surface-0 accent-accent focus-visible:outline-2 focus-visible:outline-accent cursor-pointer"
                        />
                      </td>
                    ) : null}
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-3.5 py-2.5 align-middle text-[13.5px] text-text-secondary ${
                          col.num ? "text-right font-mono" : ""
                        } ${col.className ?? ""}`}
                      >
                        {col.render
                          ? col.render(row, index)
                          : ((row as Record<string, unknown>)[col.key] as ReactNode)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}


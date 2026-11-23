import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { cell, cx, humanize } from "../lib/format";
import { Button, Empty, Input } from "./ui";

export interface Column<T> {
  key: string;
  label?: string;
  render?: (row: T) => ReactNode;
  className?: string;
}

/** Simple client-side table: search across all cells, 25 rows per page, long text truncated with a tooltip. */
export function DataTable<T extends object>({
  rows,
  columns,
  empty = "No rows yet.",
  pageSize = 25,
  searchable = true,
  rowKey,
  caption,
}: {
  rows: T[];
  columns?: Column<T>[];
  empty?: ReactNode;
  pageSize?: number;
  searchable?: boolean;
  rowKey?: (row: T, i: number) => string;
  caption?: string;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const cols = useMemo<Column<T>[]>(
    () => columns ?? (rows[0] ? Object.keys(rows[0]).map((key) => ({ key })) : []),
    [columns, rows],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => Object.values(r).some((v) => cell(v).toLowerCase().includes(q)));
  }, [rows, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages - 1);
  const visible = filtered.slice(current * pageSize, current * pageSize + pageSize);

  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="flex flex-col gap-3">
      {searchable && rows.length > 5 && (
        <div className="relative max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-faint" aria-hidden />
          <Input
            aria-label="Filter rows"
            placeholder="Filter…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            className="pl-8"
          />
        </div>
      )}
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full border-collapse text-left text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="bg-subtle text-xs uppercase tracking-wide text-muted">
            <tr>
              {cols.map((c) => (
                <th key={c.key} scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                  {c.label ?? humanize(c.key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r, i) => (
              <tr key={rowKey ? rowKey(r, i) : i} className="border-t border-border align-top hover:bg-subtle/60">
                {cols.map((c) => {
                  const raw = (r as Record<string, unknown>)[c.key];
                  const text = cell(raw);
                  return (
                    <td key={c.key} className={cx("max-w-[28rem] px-3 py-2", c.className)}>
                      {c.render ? c.render(r) : <span className="line-clamp-3 break-words" title={text.length > 80 ? text : undefined}>{text}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-xs text-muted">
        <span>
          {filtered.length} row{filtered.length === 1 ? "" : "s"}
          {query && ` (filtered from ${rows.length})`}
        </span>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" aria-label="Previous page" disabled={current === 0} onClick={() => setPage(current - 1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <span>
              Page {current + 1} / {pages}
            </span>
            <Button size="sm" variant="ghost" aria-label="Next page" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

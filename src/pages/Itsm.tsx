import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../api/client";
import type { Json } from "../api/types";
import { DataTable } from "../components/DataTable";
import { RouteBadge } from "../components/RunDetails";
import { Badge, ErrorNotice, Field, PageHeader, Select, Spinner, Stat, Tabs } from "../components/ui";
import { cell, num, pct } from "../lib/format";

function TableTab({ table }: { table: "tickets" | "comments" | "notifications" | "automation_runs" }) {
  const q = useQuery({ queryKey: ["itsm", table], queryFn: () => api.itsm(table), refetchInterval: 15_000 });
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorNotice error={q.error} />;
  const columns =
    table === "tickets"
      ? [
          { key: "ticket_id", label: "Ticket" },
          { key: "store_id", label: "Store" },
          { key: "subject" },
          { key: "category" },
          { key: "priority" },
          { key: "status" },
          { key: "route", render: (r: Json) => <RouteBadge route={r.route as string} /> },
          { key: "assigned_queue", label: "Queue" },
          { key: "confidence", render: (r: Json) => num(r.confidence as number) },
          { key: "updated_at", label: "Updated" },
        ]
      : table === "comments"
        ? [
            { key: "ticket_id", label: "Ticket" },
            { key: "ts", label: "Time" },
            { key: "visibility", render: (r: Json) => <Badge tone={r.visibility === "public" ? "info" : "neutral"}>{cell(r.visibility)}</Badge> },
            { key: "author" },
            { key: "body", render: (r: Json) => <span className="block max-h-40 overflow-y-auto whitespace-pre-wrap text-xs">{cell(r.body)}</span> },
          ]
        : undefined;
  return <DataTable rows={q.data ?? []} columns={columns} empty="Nothing written yet. Run a ticket or chat message first." />;
}

function AuditRuns() {
  const q = useQuery({ queryKey: ["audit-runs"], queryFn: api.auditRuns, refetchInterval: 15_000 });
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorNotice error={q.error} />;
  const s = q.data!.summary;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Runs" value={s.runs} />
        <Stat label="Median latency" value={s.median_latency_s === null ? "—" : `${s.median_latency_s} s`} />
        <Stat label="Fallback used" value={pct(s.fallback_rate)} />
        <Stat label="LLM cost (USD)" value={s.cost_usd.toFixed(4)} hint="0 until prices are set in settings.yaml" />
      </div>
      <DataTable rows={q.data!.runs} />
    </div>
  );
}

function AuditEvents() {
  const runs = useQuery({ queryKey: ["audit-runs"], queryFn: api.auditRuns });
  const [runId, setRunId] = useState("");
  const q = useQuery({ queryKey: ["audit-events", runId], queryFn: () => api.auditEvents(runId || undefined) });
  return (
    <div className="flex flex-col gap-4">
      <Field label="Run" className="max-w-md">
        {(id) => (
          <Select id={id} value={runId} onChange={(e) => setRunId(e.target.value)}>
            <option value="">Latest 500 events</option>
            {(runs.data?.runs ?? []).map((r) => (
              <option key={String(r.run_id)} value={String(r.run_id)}>
                {String(r.run_id)} · {String(r.ticket_id)} · {cell(r.route)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {q.isLoading ? <Spinner /> : <DataTable rows={q.data ?? []} />}
      <ErrorNotice error={q.error} />
      <p className="text-xs text-muted">Payloads are PII-masked (phone numbers, names, e-mails).</p>
    </div>
  );
}

export default function ItsmPage() {
  return (
    <>
      <PageHeader
        title="ITSM & audit"
        description="What the agent wrote to the simulated ITSM (ticket updates, work notes, replies to the store), who was notified, which automations ran, and the full audit trail of every run."
      />
      <Tabs
        tabs={[
          { id: "tickets", label: "Tickets", content: <TableTab table="tickets" /> },
          { id: "comments", label: "Comments", content: <TableTab table="comments" /> },
          { id: "notifications", label: "Notifications", content: <TableTab table="notifications" /> },
          { id: "automation", label: "Automation runs", content: <TableTab table="automation_runs" /> },
          { id: "runs", label: "Runs (audit)", content: <AuditRuns /> },
          { id: "events", label: "Events (audit)", content: <AuditEvents /> },
        ]}
      />
    </>
  );
}

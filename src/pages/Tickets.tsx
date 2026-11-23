import { useMutation, useQuery } from "@tanstack/react-query";
import { Download, Play, Upload } from "lucide-react";
import { useMemo, useState, type ChangeEvent } from "react";
import { api } from "../api/client";
import type { HitlMode, Json, RunOutcome } from "../api/types";
import { ApprovalControls, ProposalView } from "../components/ApprovalPanel";
import { DataTable } from "../components/DataTable";
import { RouteBadge, RunDetails } from "../components/RunDetails";
import { Badge, Button, Card, ErrorNotice, Field, JsonBlock, Notice, PageHeader, Segmented, Select, Spinner, Tabs, Textarea } from "../components/ui";
import { cell, num, routeLabel } from "../lib/format";
import { usePrefs } from "../lib/prefs";

const SAMPLE = {
  ticket_id: "INC-90001",
  store_id: "SW-0019",
  priority: "P3",
  category: "Printers",
  subject: "Receipt printer offline",
  description: "Receipt printer PRN-0019-P2 shows offline since 12:10.",
  asset_id: "PRN-0019-P2",
  system_version: "EpsonTM-T88VI v1.12",
};

async function readJsonFiles(files: FileList | null): Promise<Json[]> {
  const out: Json[] = [];
  for (const f of Array.from(files ?? [])) {
    const data: unknown = JSON.parse(await f.text());
    if (Array.isArray(data)) out.push(...(data as Json[]));
    else if (data && typeof data === "object") out.push(data as Json);
    else throw new Error(`${f.name}: expected a ticket object or an array of tickets`);
  }
  return out;
}

function DatasetPicker({ id, setId }: { id: string; setId: (id: string) => void }) {
  const [category, setCategory] = useState("Printers");
  const [kind, setKind] = useState<"all" | "labeled" | "chaos">("all");
  const list = useQuery({ queryKey: ["dataset", category, kind], queryFn: () => api.datasetTickets(category || undefined, kind) });
  const detail = useQuery({ queryKey: ["dataset-ticket", id], queryFn: () => api.datasetTicket(id), enabled: Boolean(id) });
  const tickets = list.data?.tickets ?? [];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Category">
          {(fid) => (
            <Select id={fid} value={category} onChange={(e) => { setCategory(e.target.value); setId(""); }}>
              <option value="">All</option>
              {(list.data?.categories ?? [category]).filter(Boolean).map((c) => <option key={c}>{c}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Type">
          {(fid) => (
            <Select id={fid} value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); setId(""); }}>
              <option value="all">All</option>
              <option value="labeled">Labeled</option>
              <option value="chaos">Chaos (unlabeled)</option>
            </Select>
          )}
        </Field>
        <Field label={`Ticket (${tickets.length})`}>
          {(fid) => (
            <Select id={fid} value={id} onChange={(e) => setId(e.target.value)}>
              <option value="">Choose a ticket…</option>
              {tickets.map((t) => (
                <option key={t.ticket_id} value={t.ticket_id}>
                  {t.ticket_id} · {t.subject?.slice(0, 60)}{t.chaos_type ? ` · [${t.chaos_type}]` : ""}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <ErrorNotice error={list.error ?? detail.error} />
      {detail.data && id && (
        <details className="rounded-md border border-border">
          <summary className="cursor-pointer px-3 py-2 text-xs text-muted">Ticket JSON (resolution notes and status are withheld from the agent)</summary>
          <div className="border-t border-border p-3"><JsonBlock value={detail.data.ticket} maxHeight="18rem" /></div>
        </details>
      )}
    </div>
  );
}

function GroundTruth({ out }: { out: RunOutcome }) {
  const tid = String(out.state.ticket?.ticket_id ?? "");
  const q = useQuery({ queryKey: ["dataset-ticket", tid], queryFn: () => api.datasetTicket(tid), enabled: tid.startsWith("INC-") });
  const label = q.data?.label;
  if (!label) return null;
  const ok = out.proposed_route === label.correct_routing;
  return (
    <Card title="Ground-truth label (not visible to the agent)">
      <p className="mb-3 text-sm">
        <Badge tone={ok ? "ok" : "bad"}>{ok ? "match" : "mismatch"}</Badge>{" "}
        expected <strong>{routeLabel(label.correct_routing)}</strong>, agent proposed <strong>{routeLabel(out.proposed_route)}</strong>
      </p>
      <dl className="grid gap-2 text-sm sm:grid-cols-[max-content_1fr] sm:gap-x-6">
        {Object.entries(label).filter(([k]) => k !== "correct_routing").map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k.replace(/_/g, " ")}</dt>
            <dd className="break-words">{cell(v)}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function SingleTicket() {
  const { provider } = usePrefs();
  const [source, setSource] = useState<"dataset" | "paste" | "upload">("dataset");
  const [datasetId, setDatasetId] = useState("");
  const picked = useQuery({ queryKey: ["dataset-ticket", datasetId], queryFn: () => api.datasetTicket(datasetId), enabled: Boolean(datasetId) }).data?.ticket ?? null;
  const [text, setText] = useState(JSON.stringify(SAMPLE, null, 2));
  const [uploaded, setUploaded] = useState<Json | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [mode, setMode] = useState<HitlMode>("interactive");
  const [out, setOut] = useState<RunOutcome | null>(null);

  const pasted = useMemo<{ ticket: Json | null; error: string | null }>(() => {
    try {
      const v: unknown = JSON.parse(text);
      return v && typeof v === "object" && !Array.isArray(v) ? { ticket: v as Json, error: null } : { ticket: null, error: "Expected one ticket object" };
    } catch (e) {
      return { ticket: null, error: (e as Error).message };
    }
  }, [text]);
  const ticket = source === "dataset" ? (datasetId ? picked : null) : source === "paste" ? pasted.ticket : uploaded;

  const run = useMutation({
    mutationFn: () => api.runTicket(ticket!, mode, provider ?? undefined),
    onSuccess: setOut,
  });

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    try {
      const all = await readJsonFiles(e.target.files);
      setUploaded(all[0] ?? null);
      if (all.length > 1) setFileError(`File has ${all.length} tickets — using the first. Use the Batch tab for many.`);
    } catch (err) {
      setUploaded(null);
      setFileError((err as Error).message);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <div className="flex flex-col gap-4">
          <Segmented
            label="Ticket source"
            value={source}
            onChange={setSource}
            options={[
              { value: "dataset", label: "Dataset ticket" },
              { value: "paste", label: "Paste JSON" },
              { value: "upload", label: "Upload JSON" },
            ]}
          />
          {source === "dataset" && <DatasetPicker id={datasetId} setId={setDatasetId} />}
          {source === "paste" && (
            <Field label="Ticket JSON" hint={pasted.error ? <span className="text-bad">Invalid JSON: {pasted.error}</span> : "Needs at least a subject or description; other fields are optional."}>
              {(id) => <Textarea id={id} rows={12} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />}
            </Field>
          )}
          {source === "upload" && (
            <Field label="Ticket JSON file">
              {(id) => <input id={id} type="file" accept="application/json,.json" onChange={onFile} className="text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm" />}
            </Field>
          )}
          {source === "upload" && fileError && <Notice tone="warn">{fileError}</Notice>}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted">Human-in-the-loop</span>
              <Segmented
                label="Human-in-the-loop"
                value={mode}
                onChange={setMode}
                options={[
                  { value: "interactive", label: "Ask me" },
                  { value: "auto_approve", label: "Auto-approve" },
                  { value: "auto_reject", label: "Auto-reject" },
                ]}
              />
            </div>
            <Button variant="primary" onClick={() => run.mutate()} disabled={!ticket} loading={run.isPending}>
              <Play className="size-4" aria-hidden /> Run agent
            </Button>
          </div>
        </div>
      </Card>
      {run.isPending && <Spinner label="Agent working…" />}
      <ErrorNotice error={run.error} title="The run failed" />
      {out && !run.isPending && (
        <>
          {out.status === "awaiting_approval" && out.interrupt && (
            <Card title="Approval needed">
              <div className="flex flex-col gap-4">
                <ProposalView reasons={out.interrupt.reasons} proposal={out.interrupt.proposal} />
                <ApprovalControls threadId={out.thread_id} onResolved={setOut} />
              </div>
            </Card>
          )}
          <Card title="Result">
            <RunDetails out={out} />
          </Card>
          <GroundTruth out={out} />
        </>
      )}
    </div>
  );
}

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (!rows.length) return "";
  const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

function Batch() {
  const { provider } = usePrefs();
  const [tickets, setTickets] = useState<Json[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [mode, setMode] = useState<"auto_reject" | "auto_approve">("auto_reject");
  const [jobId, setJobId] = useState<string | null>(null);

  const start = useMutation({
    mutationFn: () => api.startBatch(tickets, mode, provider ?? undefined),
    onSuccess: (r) => setJobId(r.job_id),
  });
  const job = useQuery({
    queryKey: ["batch", jobId],
    queryFn: () => api.batch(jobId!),
    enabled: Boolean(jobId),
    refetchInterval: (q) => (q.state.data?.status === "running" || !q.state.data ? 1500 : false),
  });
  const data = job.data;
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of data?.rows ?? []) c[routeLabel(r.route ?? "error")] = (c[routeLabel(r.route ?? "error")] ?? 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [data]);

  const download = () => {
    const blob = new Blob([toCsv(data?.rows ?? [])], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: "resolveiq_batch_results.csv" });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">
            Upload one or more ticket JSON files (one ticket per file, or a JSON array). Missing fields are fine: the agent asks for clarification when it cannot act. Up to 200 tickets per batch.
          </p>
          <Field label="Ticket JSON files">
            {(id) => (
              <input
                id={id}
                type="file"
                multiple
                accept="application/json,.json"
                onChange={async (e) => {
                  setFileError(null);
                  try {
                    setTickets(await readJsonFiles(e.target.files));
                  } catch (err) {
                    setTickets([]);
                    setFileError((err as Error).message);
                  }
                }}
                className="text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm"
              />
            )}
          </Field>
          {fileError && <Notice tone="bad">{fileError}</Notice>}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted">Approvals during the batch</span>
              <Segmented
                label="Approvals during the batch"
                value={mode}
                onChange={setMode}
                options={[
                  { value: "auto_reject", label: "Auto-reject (safe)" },
                  { value: "auto_approve", label: "Auto-approve" },
                ]}
              />
            </div>
            <Button variant="primary" onClick={() => start.mutate()} disabled={!tickets.length || tickets.length > 200 || data?.status === "running"} loading={start.isPending}>
              <Upload className="size-4" aria-hidden /> Run {tickets.length || ""} ticket{tickets.length === 1 ? "" : "s"}
            </Button>
          </div>
        </div>
      </Card>
      <ErrorNotice error={start.error ?? job.error} title="Batch problem" />
      {data && (
        <Card
          title={`Batch ${data.id}`}
          actions={
            <Button size="sm" onClick={download} disabled={!data.rows.length}>
              <Download className="size-3.5" aria-hidden /> CSV
            </Button>
          }
        >
          <div className="flex flex-col gap-4">
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>{data.status === "running" ? "Running…" : data.status}</span>
                <span className="tabular-nums">{data.done} / {data.total}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-valuemin={0} aria-valuemax={data.total} aria-valuenow={data.done}>
                <div className="h-full bg-strong transition-all" style={{ width: `${(100 * data.done) / Math.max(1, data.total)}%` }} />
              </div>
            </div>
            {data.error && <Notice tone="bad">{data.error}</Notice>}
            {counts.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {counts.map(([k, v]) => <Badge key={k}>{k}: {v}</Badge>)}
              </div>
            )}
            <DataTable
              rows={data.rows}
              columns={[
                { key: "ticket_id", label: "Ticket" },
                { key: "route", render: (r) => (r.error ? <Badge tone="bad">error</Badge> : <RouteBadge route={r.route} />) },
                { key: "confidence", render: (r) => num(r.confidence ?? null) },
                { key: "category" },
                { key: "priority" },
                { key: "rules" },
                { key: "guardrails_failed", label: "Guardrails failed" },
                { key: "reply", render: (r) => <span className="line-clamp-3">{r.error ?? r.reply ?? "—"}</span> },
              ]}
              empty="Waiting for the first result…"
            />
          </div>
        </Card>
      )}
    </div>
  );
}

export default function TicketsPage() {
  return (
    <>
      <PageHeader
        title="Ticket console"
        description="Run a dataset ticket, pasted JSON or an uploaded file and inspect every step, guardrail and citation — or batch-run unseen tickets such as the panel's test cases."
      />
      <Tabs tabs={[
        { id: "single", label: "Single ticket", content: <SingleTicket /> },
        { id: "batch", label: "Batch", content: <Batch /> },
      ]} />
    </>
  );
}

import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useStatus } from "../api/hooks";
import { DataTable } from "../components/DataTable";
import { Badge, Card, ErrorNotice, Notice, PageHeader, Spinner, Stat } from "../components/ui";

const FLOW: Array<[string, string]> = [
  ["Input guard", "schema · injection scan · label-leakage strip · PII masking"],
  ["Triage", "category, symptoms, error codes, chaos signals (fast LLM)"],
  ["Store memory", "past tickets and durable facts for this store"],
  ["Enrichment", "asset, store, SLA, known bugs, similar tickets (platform data)"],
  ["Retrieval", "hybrid search over runbooks, FAQ, SOP"],
  ["Decision router", "SOP rules first, then LLM routing with confidence"],
  ["Resolve / escalate / clarify / redirect", "grounded steps or an SOP-complete L2 package"],
  ["Output guard", "grounding · policy · automation allowlist · confidence gate"],
  ["Human approval", "automations, P1 paging, low confidence, injection flags"],
  ["Act & reply", "ITSM write-back, notifications, reply to the requester"],
];

export function DashboardPage() {
  const { data, isLoading, error } = useStatus();
  return (
    <>
      <PageHeader
        title="ResolveIQ"
        description="Agentic L1 IT-support copilot for ServeWell stores. It triages incidents, grounds answers in the runbooks, guides the store or hands a complete package to L2 — with guardrails, human approval and a full audit trail."
      />
      {isLoading && <Spinner label="Connecting to the ResolveIQ API…" />}
      <ErrorNotice error={error} title="API unreachable" />
      {data && (
        <div className="flex flex-col gap-6">
          {!data.llm.some((r) => r.ready) && (
            <Notice tone="warn" title="No LLM provider is ready">
              Every ticket takes the safe default (L2 escalation). Add keys to the backend .env, or pick the mock provider in the header to try the full flow offline.
            </Notice>
          )}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Pending approvals" value={data.pending_approvals} tone={data.pending_approvals ? "warn" : "neutral"} hint={<Link to="/approvals" className="underline">Open queue</Link>} />
            <Stat label="Dataset tickets" value={data.dataset.tickets} hint={`${data.dataset.labeled} labeled`} />
            <Stat label="Knowledge base" value={`${data.kb.chunks ?? 0}`} hint={`chunks from ${data.kb.documents ?? 0} documents`} />
            <Stat label="Stores / assets" value={`${data.dataset.stores} / ${data.dataset.assets}`} hint={`${data.pilot.length} categories in scope`} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="How a ticket flows">
              <ol className="flex flex-col gap-2 text-sm">
                {FLOW.map(([name, desc], i) => (
                  <li key={name} className="flex gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full border border-border text-xs tabular-nums">{i + 1}</span>
                    <span>
                      <span className="font-medium">{name}</span>
                      <span className="text-muted"> — {desc}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </Card>
            <div className="flex flex-col gap-6">
              <Card title="LLM providers">
                <DataTable
                  rows={data.llm}
                  searchable={false}
                  columns={[
                    { key: "role" },
                    { key: "provider" },
                    { key: "ready", render: (r) => <Badge tone={r.ready ? "ok" : "warn"}>{r.ready ? "ready" : "not ready"}</Badge> },
                    { key: "reasoning_model", label: "Reasoning" },
                    { key: "fast_model", label: "Fast" },
                  ]}
                />
              </Card>
              <Card title="Platform">
                <ul className="flex flex-col gap-1.5 text-sm text-muted">
                  <li>Tracing: <span className="text-fg">{data.tracing ? "Langfuse (PII masked)" : "off"}</span></li>
                  <li>Vector store: <span className="text-fg">{data.kb.built === false ? "not ingested — run uv run main.py ingest" : `Qdrant ${data.storage.qdrant} · ${data.storage.collection}`}{data.kb.up_to_date === false ? " (out of date — run ingest)" : ""}</span></li>
                  <li>Structured data: <span className="text-fg break-all">DuckDB {data.storage.duckdb}</span></li>
                  <li>Evals: <span className="text-fg">{data.evals.provider}{data.evals.models ? ` · ${data.evals.models.reasoning} / ${data.evals.models.fast}` : ""}</span></li>
                  <li>Store memory: <span className="text-fg">{data.memory.enabled ? `on for ${data.memory.sources.join(", ")} · ${data.memory.ttl_days} days` : "off"}</span></li>
                </ul>
                <div className="mt-4 flex flex-wrap gap-2 text-sm">
                  {[
                    ["/chat", "Open chat"],
                    ["/tickets", "Run a ticket"],
                    ["/evals", "See evals"],
                  ].map(([to, label]) => (
                    <Link key={to} to={to} className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 hover:bg-subtle">
                      {label} <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

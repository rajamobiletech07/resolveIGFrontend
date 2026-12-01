import { ExternalLink, Pause, Pin } from "lucide-react";
import type { ReactNode } from "react";
import type { AgentState, RunOutcome } from "../api/types";
import { cell, num, routeLabel, routeTone } from "../lib/format";
import { DataTable } from "./DataTable";
import { Badge, Empty, JsonBlock, Notice, Tabs } from "./ui";

export function RouteBadge({ route }: { route: string | null | undefined }) {
  return <Badge tone={routeTone(route)}>{routeLabel(route)}</Badge>;
}

/** One line of agent text with **bold** markers rendered (no HTML injection). */
function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
        part.startsWith("**") && part.endsWith("**") ? <strong key={j} className="text-fg">{part.slice(2, -2)}</strong> : <span key={j}>{part}</span>,
      )}
    </>
  );
}

/** Renders the agent's plain-text replies: keeps line breaks, supports **bold**. No HTML injection. */
export function RichText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className}>
      {text.split("\n").map((line, i) => (
        <p key={i} className={line.trim() ? "min-h-[1.25rem] whitespace-pre-wrap break-words" : "h-2"}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
            part.startsWith("**") && part.endsWith("**") ? <strong key={j}>{part.slice(2, -2)}</strong> : <span key={j}>{part}</span>,
          )}
        </p>
      ))}
    </div>
  );
}

function KV({ items }: { items: Array<[string, ReactNode]> }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[max-content_1fr]">
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RunSummary({ out }: { out: RunOutcome }) {
  const s = out.state;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <RouteBadge route={out.route} />
      <span className="text-muted">
        confidence <span className="font-medium tabular-nums text-fg">{num(out.confidence)}</span>
      </span>
      <span className="text-muted">
        priority <span className="font-medium text-fg">{out.priority_original ?? "—"} → {out.priority ?? "—"}</span>
      </span>
      <span className="text-muted">
        category <span className="font-medium text-fg">{out.category ?? "—"}</span>
      </span>
      <span className="text-muted">
        decided by <span className="font-medium text-fg">{out.decided_by ?? "—"}</span>
      </span>
      {s.ticket?.ticket_id && <span className="font-mono text-xs text-faint">{String(s.ticket.ticket_id)}</span>}
      {out.trace_url && (
        <a href={out.trace_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs underline underline-offset-2 hover:no-underline">
          Langfuse trace <ExternalLink className="size-3" aria-hidden />
        </a>
      )}
    </div>
  );
}

function Plan({ s }: { s: AgentState }) {
  const g = s.guidance;
  const e = s.escalation;
  const c = s.clarification;
  if (!g && !e && !c && !s.redirect) return <Empty>No plan for this route.</Empty>;
  return (
    <div className="flex flex-col gap-6">
      {g && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Guidance</h3>
          {g.diagnosis && <p className="mb-3 text-sm text-muted">Likely cause: {g.diagnosis}</p>}
          <ol className="flex flex-col gap-2">
            {(g.steps ?? []).map((st) => (
              <li key={st.step} className="rounded-md border border-border p-3 text-sm">
                <p>
                  <span className="mr-2 font-semibold tabular-nums">{st.step}.</span>
                  {st.instruction}
                </p>
                {st.expected_result && <p className="mt-1 text-xs text-muted">Expected: {st.expected_result}</p>}
                <p className="mt-1 font-mono text-[11px] text-faint">{st.citation}</p>
              </li>
            ))}
          </ol>
          {g.automation_id && <p className="mt-3 text-sm">Proposed automation: <code className="font-mono">{g.automation_id}</code></p>}
          {g.verification && <p className="mt-2 text-sm text-muted">Verify: {g.verification}</p>}
          {g.if_not_resolved && <p className="mt-1 text-sm text-muted">If not resolved: {g.if_not_resolved}</p>}
        </div>
      )}
      {e && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Escalation package (SOP)</h3>
          <KV
            items={Object.entries(e).map(([k, v]) => [
              k.replace(/_/g, " "),
              Array.isArray(v) ? (v.length ? <ul className="list-disc pl-4">{v.map((x, i) => <li key={i}>{cell(x)}</li>)}</ul> : "—") : cell(v),
            ])}
          />
        </div>
      )}
      {c && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Clarifying questions</h3>
          {c.reason && <p className="mb-2 text-sm text-muted">{c.reason}</p>}
          <ol className="list-decimal pl-5 text-sm">{(c.questions ?? []).map((q, i) => <li key={i}>{q}</li>)}</ol>
        </div>
      )}
      {s.redirect && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Redirect</h3>
          <KV items={Object.entries(s.redirect).map(([k, v]) => [k.replace(/_/g, " "), cell(v)])} />
        </div>
      )}
    </div>
  );
}

function Memory({ s }: { s: AgentState }) {
  const m = s.memory;
  if (!m?.enabled) return <Empty>Memory not used for this run — {m?.reason ?? "not available"}.</Empty>;
  return (
    <div className="flex flex-col gap-4">
      {m.repeat_issue && (
        <Notice tone="warn" title="Repeat issue">
          Same problem as {m.repeat_issue.ticket_id} {m.repeat_issue.age_days} days ago after a guided fix.
        </Notice>
      )}
      <h3 className="text-sm font-semibold">Store {m.store_id} — facts recalled</h3>
      <DataTable rows={m.facts ?? []} columns={[{ key: "text" }, { key: "kind" }, { key: "relevance" }, { key: "source_ticket" }]} empty="No facts recalled." searchable={false} />
      <h3 className="text-sm font-semibold">Past tickets recalled</h3>
      <DataTable rows={m.episodes ?? []} columns={[{ key: "ticket_id" }, { key: "date" }, { key: "route" }, { key: "summary" }, { key: "relevance" }]} empty="No past tickets recalled." searchable={false} />
      {s.memory_update && <p className="text-sm text-muted">Saved by this run: episode ✓ · facts: {(s.memory_update.facts_saved ?? []).join("; ") || "none"}</p>}
    </div>
  );
}

export function RunDetails({ out, showReply = true }: { out: RunOutcome; showReply?: boolean }) {
  const s = out.state;
  const cited = new Set((s.guidance?.steps ?? []).map((x) => x.citation));
  const enr = s.enrichment ?? {};
  const tabs = [
    ...(showReply
      ? [{
          id: "reply",
          label: "Reply",
          content: s.requester_message ? (
            <RichText text={s.requester_message} className="text-sm leading-relaxed" />
          ) : (
            <Empty>The reply is sent after the human decision.</Empty>
          ),
        }]
      : []),
    { id: "plan", label: "Plan", content: <Plan s={s} /> },
    {
      id: "trace",
      label: "Agent trace",
      content: (
        <ol className="flex flex-col gap-2 text-sm">
          {(s.trace ?? []).map((t, i) => (
            <li key={i} className="flex gap-3">
              <span className="w-6 shrink-0 text-right tabular-nums text-faint">{i + 1}.</span>
              <span>
                <span className="font-medium">{t.node}</span> <span className="text-muted">— <Inline text={t.summary} /></span>
              </span>
            </li>
          ))}
        </ol>
      ),
    },
    {
      id: "guardrails",
      label: `Guardrails${(s.guardrails ?? []).some((g) => !g.passed) ? " ⚠" : ""}`,
      content: (
        <DataTable
          rows={s.guardrails ?? []}
          searchable={false}
          columns={[
            { key: "stage" },
            { key: "name" },
            { key: "passed", render: (g) => <Badge tone={g.passed ? "ok" : "bad"}>{g.passed ? "passed" : "failed"}</Badge> },
            { key: "detail" },
            { key: "action" },
          ]}
        />
      ),
    },
    {
      id: "knowledge",
      label: "Knowledge",
      content: (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted">Query: {s.retrieval_query || "—"}</p>
          {(s.retrieved ?? []).length === 0 && <Empty>No knowledge retrieved.</Empty>}
          {(s.retrieved ?? []).map((ch) => (
            <details key={ch.chunk_id} className="rounded-md border border-border">
              <summary className="flex cursor-pointer flex-wrap items-center gap-2 px-3 py-2 text-sm">
                {cited.has(ch.chunk_id) && <Badge tone="ok"><Pin className="size-3" aria-hidden />cited</Badge>}
                <span className="font-mono text-xs">{ch.chunk_id}</span>
                <span className="text-xs text-faint">cosine {num(ch.dense_score)}</span>
              </summary>
              <pre className="max-h-80 overflow-auto whitespace-pre-wrap border-t border-border px-3 py-2 font-sans text-xs text-muted">{ch.text.slice(0, 3000)}</pre>
            </details>
          ))}
        </div>
      ),
    },
    {
      id: "context",
      label: "Context & SLA",
      content: (
        <JsonBlock
          value={Object.fromEntries(
            ["store", "asset", "asset_found", "asset_matches_category", "known_bug", "warranty_active", "priority_reasons", "sla", "recurring_count_30d", "similar_tickets", "related_tickets", "flags"].map((k) => [k, enr[k] ?? null]),
          )}
        />
      ),
    },
    {
      id: "itsm",
      label: "Work note",
      content: (
        <div className="flex flex-col gap-3">
          <pre className="overflow-auto whitespace-pre-wrap rounded-md border border-border bg-subtle p-3 font-mono text-xs">{s.work_note || "—"}</pre>
          <h3 className="text-sm font-semibold">Actions</h3>
          <DataTable rows={s.actions ?? []} searchable={false} empty="No actions yet (waiting for approval or nothing to do)." />
        </div>
      ),
    },
    {
      id: "llm",
      label: "LLM calls",
      content: (
        <div className="flex flex-col gap-3">
          <DataTable rows={s.llm_calls ?? []} searchable={false} empty="No LLM calls (rules decided)." />
          {(s.errors ?? []).length > 0 && <Notice tone="bad" title="Errors">{(s.errors ?? []).join(" · ")}</Notice>}
        </div>
      ),
    },
    { id: "memory", label: "Store memory", content: <Memory s={s} /> },
    { id: "raw", label: "Raw state", content: <JsonBlock value={s} /> },
  ];
  return (
    <div className="flex flex-col gap-4">
      <RunSummary out={out} />
      {out.status === "awaiting_approval" && out.interrupt && (
        <Notice tone="warn" title={<span className="inline-flex items-center gap-2"><Pause className="size-4" aria-hidden />Waiting for human approval</span>}>
          Reasons: {out.interrupt.reasons.join(", ")}
        </Notice>
      )}
      <Tabs tabs={tabs} />
    </div>
  );
}

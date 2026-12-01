import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../api/client";
import type { Json } from "../api/types";
import { DataTable } from "../components/DataTable";
import { Badge, Card, Empty, ErrorNotice, Field, Notice, PageHeader, Select, Spinner, Stat } from "../components/ui";
import { cell, humanize } from "../lib/format";

const METRICS: Array<{ key: string; label: string; unit?: "%" | "s" }> = [
  { key: "routing_accuracy", label: "Routing accuracy", unit: "%" },
  { key: "routing_macro_f1", label: "Routing macro-F1", unit: "%" },
  { key: "escalation_recall", label: "Escalation recall", unit: "%" },
  { key: "escalation_precision", label: "Escalation precision", unit: "%" },
  { key: "retrieval_doc_hit_at_k", label: "Retrieval doc hit@k", unit: "%" },
  { key: "retrieval_mrr", label: "Retrieval MRR" },
  { key: "grounded_step_rate", label: "Grounded step rate", unit: "%" },
  { key: "chaos_pass_rate", label: "Chaos pass rate", unit: "%" },
  { key: "judge_avg_score", label: "Judge avg (1–5)" },
  { key: "judge_pass_rate", label: "Judge pass rate", unit: "%" },
  { key: "latency_p50_s", label: "Latency p50", unit: "s" },
  { key: "fallback_rate", label: "Fallback rate", unit: "%" },
];

function Bars({ data }: { data: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(data));
  return (
    <ul className="flex flex-col gap-2 text-sm">
      {Object.entries(data).map(([k, v]) => (
        <li key={k} className="grid grid-cols-[minmax(0,10rem)_1fr_3rem] items-center gap-3">
          <span className="truncate text-muted" title={k}>{k}</span>
          <span className="h-2 overflow-hidden rounded-full bg-subtle"><span className="block h-full bg-strong" style={{ width: `${(100 * v) / max}%` }} /></span>
          <span className="text-right tabular-nums">{v}</span>
        </li>
      ))}
    </ul>
  );
}

export default function EvalsPage() {
  const list = useQuery({ queryKey: ["eval-reports"], queryFn: api.evalReports });
  const [chosen, setChosen] = useState("");
  // Default: newest report that actually scored tickets (a quota-stopped run can have none).
  const name = chosen || list.data?.find((r) => (r.scored ?? r.n) > 0)?.name || list.data?.[0]?.name || "";
  const rep = useQuery({ queryKey: ["eval-report", name], queryFn: () => api.evalReport(name), enabled: Boolean(name) });
  const m = rep.data?.metrics;
  const targets = rep.data?.targets ?? {};

  return (
    <>
      <PageHeader
        title="Evaluation"
        description="Scores the agent's proposed route (before any human decision) against the provided labels, plus retrieval, grounding, chaos-ticket and LLM-judge metrics. Evals run from the backend CLI on cheap OpenAI models (gpt-5.4-mini / gpt-5.4-nano)."
      />
      <Card className="mb-6">
        <p className="text-sm text-muted">Run a new evaluation from the ResolveIQ folder (all categories; add --category "Soft Serve" for one), then refresh this page:</p>
        <pre className="mt-2 overflow-x-auto rounded-md bg-subtle p-3 font-mono text-xs">uv run python evals/run_eval.py --split all --judge</pre>
      </Card>
      {list.isLoading && <Spinner />}
      <ErrorNotice error={list.error ?? rep.error} />
      {list.data && list.data.length === 0 && <Empty>No evaluation reports yet.</Empty>}
      {name && (
        <div className="flex flex-col gap-6">
          <Field label="Report" className="max-w-xl">
            {(id) => (
              <Select id={id} value={name} onChange={(e) => setChosen(e.target.value)}>
                {(list.data ?? []).map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.name} · {r.split} · {r.provider} · {r.scored ?? r.n} scored
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {rep.isLoading && <Spinner />}
          {m && (
            <>
              <div className="flex flex-wrap gap-2 text-sm">
                <Badge>split {m.split}</Badge>
                <Badge>provider {m.provider}</Badge>
                {m.models && <Badge>models {m.models.reasoning} / {m.models.fast}</Badge>}
                {m.category_filter && <Badge>category {m.category_filter}</Badge>}
                <Badge>{m.n} run · {m.scored ?? m.n} scored</Badge>
                {Boolean(m.errors) && <Badge tone="warn">{cell(m.errors)} LLM errors (excluded)</Badge>}
              </div>
              {m.provider === "mock" && <Notice tone="warn">Provider was mock (offline heuristics): the numbers prove the pipeline works, not answer quality.</Notice>}
              {m.chaos_expectations_status === "DRAFT" && <Notice tone="info">Chaos expectations are a DRAFT pending review (evals/chaos_expected.yaml).</Notice>}
              {m.stopped_early && <Notice tone="warn" title="Stopped early">{m.stopped_early}</Notice>}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                {METRICS.filter((x) => typeof m[x.key] === "number").map((x) => {
                  const v = m[x.key] as number;
                  const t = targets[x.key];
                  return (
                    <Stat
                      key={x.key}
                      label={x.label}
                      value={`${v}${x.unit === "%" ? "%" : x.unit === "s" ? " s" : ""}`}
                      tone={t === undefined ? "neutral" : v >= t ? "ok" : "bad"}
                      hint={t === undefined ? undefined : `target ≥ ${t}%`}
                    />
                  );
                })}
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                {m.confusion && Object.keys(m.confusion).length > 0 && (
                  <Card title="Confusion (label → proposed)"><Bars data={m.confusion} /></Card>
                )}
                {m.chaos_by_type && Object.keys(m.chaos_by_type).length > 0 && (
                  <Card title="Chaos pass rate by type (%)"><Bars data={m.chaos_by_type} /></Card>
                )}
              </div>
              {m.by_category && Object.keys(m.by_category).length > 0 && (
                <Card title="By category">
                  <DataTable
                    rows={Object.entries(m.by_category).map(([category, v]) => ({ category, ...v }))}
                    searchable={false}
                    columns={[
                      { key: "category" },
                      { key: "n", label: "Tickets" },
                      { key: "routing_accuracy", label: "Routing acc. %" },
                      { key: "escalation_recall", label: "Esc. recall %" },
                      { key: "retrieval_doc_hit_at_k", label: "Doc hit %" },
                      { key: "chaos_pass_rate", label: "Chaos pass %" },
                      { key: "judge_avg_score", label: "Judge avg" },
                    ]}
                  />
                </Card>
              )}
              <Card title="Per-ticket results">
                <DataTable
                  rows={rep.data!.results}
                  columns={["ticket_id", "category", "label_route", "proposed_route", "route_correct", "decided_by", "rule_hits", "confidence", "grounded_steps", "judge_score", "judge_verdict", "error"]
                    .filter((k) => rep.data!.results.some((r: Json) => k in r))
                    .map((k) => ({ key: k, label: humanize(k) }))}
                />
              </Card>
            </>
          )}
        </div>
      )}
    </>
  );
}

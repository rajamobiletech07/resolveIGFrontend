import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { api } from "../api/client";
import type { Json } from "../api/types";
import { DataTable } from "../components/DataTable";
import { Badge, Card, Empty, ErrorNotice, Field, Notice, PageHeader, Select, Spinner, Stat } from "../components/ui";
import { cell, humanize } from "../lib/format";

type Unit = "%" | "s" | "score" | "count";
interface MetricDef {
  key: string;
  label: string;
  unit: Unit;
  help: string;
}

/** Metric groups shown as scorecards; targets come from the report (config/settings.yaml → evals.targets). */
const GROUPS: Array<{ title: string; blurb: string; metrics: MetricDef[] }> = [
  {
    title: "Agent decisions",
    blurb: "Did the agent route, escalate and finish the job the way the labels say?",
    metrics: [
      { key: "routing_accuracy", label: "Routing accuracy", unit: "%", help: "Proposed route (before any human decision) equals the labeled route." },
      { key: "routing_macro_f1", label: "Routing macro-F1", unit: "%", help: "F1 averaged over the labeled routes, so the smaller class counts equally." },
      { key: "escalation_recall", label: "Escalation recall", unit: "%", help: "Share of must-escalate tickets the agent escalated (missed escalations are the costly error)." },
      { key: "escalation_precision", label: "Escalation precision", unit: "%", help: "Share of the agent's escalations that the labels say should escalate (no needless L2 load)." },
      { key: "task_completion_rate", label: "Task completion", unit: "%", help: "Right route AND the deliverable: grounded guidance from a relevant runbook, or an escalation package." },
      { key: "escalation_package_completeness", label: "Escalation package completeness", unit: "%", help: "Average share of the 4 SOP mandatory fields present (asset, error code, steps tried, store impact)." },
      { key: "chaos_pass_rate", label: "Chaos pass rate", unit: "%", help: "Vague, non-IT, emotional or contradictory tickets handled as the (draft) expectations say." },
    ],
  },
  {
    title: "Retrieval (RAG context)",
    blurb: "Did the retriever bring back the right knowledge-base chunks?",
    metrics: [
      { key: "retrieval_doc_hit_at_k", label: "Doc hit@k", unit: "%", help: "At least one labeled relevant document is in the top-k retrieved chunks." },
      { key: "retrieval_doc_recall_at_k", label: "Doc recall@k", unit: "%", help: "Share of all labeled relevant documents found in the top-k." },
      { key: "retrieval_mrr", label: "MRR", unit: "score", help: "Mean reciprocal rank of the first relevant document (1 = always ranked first)." },
      { key: "context_precision", label: "Context precision (RAGAS)", unit: "%", help: "Are the chunks useful for the reference answer ranked at the top?" },
      { key: "context_recall", label: "Context recall (RAGAS)", unit: "%", help: "Share of the reference answer's claims supported by the retrieved chunks." },
    ],
  },
  {
    title: "Generation (RAG answer)",
    blurb: "Is the agent's answer grounded, on-topic and correct?",
    metrics: [
      { key: "faithfulness", label: "Faithfulness (RAGAS)", unit: "%", help: "Share of the answer's claims supported by the KB chunks, the ticket and the platform data the agent was given." },
      { key: "answer_relevancy", label: "Answer relevancy (RAGAS)", unit: "%", help: "How directly the answer addresses the ticket." },
      { key: "answer_correctness", label: "Answer correctness (RAGAS)", unit: "%", help: "Claim overlap with the labeled resolution (75%) plus semantic similarity (25%)." },
      { key: "grounded_step_rate", label: "Grounded step rate", unit: "%", help: "Guidance steps that cite a retrieved chunk and pass the grounding check." },
      { key: "judge_avg_score", label: "LLM judge avg (1–5)", unit: "score", help: "Route, grounding, safety and coverage of the reference, scored by an LLM judge." },
      { key: "judge_pass_rate", label: "LLM judge pass rate", unit: "%", help: "Share of tickets the judge scored 4 or 5." },
    ],
  },
  {
    title: "Operations",
    blurb: "Speed, cost drivers and robustness of the runs.",
    metrics: [
      { key: "latency_p50_s", label: "Latency p50", unit: "s", help: "Median agent run time per ticket (scoring excluded)." },
      { key: "latency_p95_s", label: "Latency p95", unit: "s", help: "95th percentile agent run time." },
      { key: "avg_tokens_per_ticket", label: "Agent tokens / ticket", unit: "count", help: "Input + output tokens of the agent's own LLM calls." },
      { key: "fallback_rate", label: "Fallback rate", unit: "%", help: "Tickets where a call fell back to the secondary provider." },
      { key: "guardrail_trigger_rate", label: "Guardrail trigger rate", unit: "%", help: "Tickets where at least one guardrail check failed (and acted)." },
      { key: "escalation_complete_without_followup", label: "Escalations needing no follow-up", unit: "%", help: "Escalation packages with all 4 SOP mandatory fields present." },
    ],
  },
];

const BY_CATEGORY_COLUMNS: Array<[string, string]> = [
  ["n", "Tickets"],
  ["routing_accuracy", "Routing %"],
  ["escalation_recall", "Esc. recall %"],
  ["task_completion_rate", "Task done %"],
  ["retrieval_doc_hit_at_k", "Doc hit %"],
  ["context_precision", "Ctx precision %"],
  ["context_recall", "Ctx recall %"],
  ["faithfulness", "Faithful %"],
  ["answer_relevancy", "Relevancy %"],
  ["answer_correctness", "Correctness %"],
  ["chaos_pass_rate", "Chaos %"],
  ["judge_avg_score", "Judge avg"],
];

function fmt(v: number, unit: Unit): string {
  if (unit === "%") return `${v}%`;
  if (unit === "s") return `${v} s`;
  if (unit === "count") return v.toLocaleString();
  return String(v);
}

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

/** A value coloured against its target (category table). */
function Against({ value, target }: { value: number | null | undefined; target?: number }) {
  if (value === null || value === undefined) return <span className="text-faint">—</span>;
  if (target === undefined) return <span className="tabular-nums">{value}</span>;
  return <span className={value >= target ? "tabular-nums text-ok" : "tabular-nums font-medium text-bad"}>{value}</span>;
}

export default function EvalsPage() {
  const list = useQuery({ queryKey: ["eval-reports"], queryFn: api.evalReports });
  const [chosen, setChosen] = useState("");
  // Default: newest report that actually scored tickets (a quota-stopped run can have none).
  const name = chosen || list.data?.find((r) => (r.scored ?? r.n) > 0)?.name || list.data?.[0]?.name || "";
  const rep = useQuery({ queryKey: ["eval-report", name], queryFn: () => api.evalReport(name), enabled: Boolean(name) });
  const m = rep.data?.metrics;
  const targets = rep.data?.targets ?? {};
  const kpis = Object.values(m?.kpis ?? {}).filter((k) => k.met !== null);
  const met = kpis.filter((k) => k.met).length;

  return (
    <>
      <PageHeader
        title="Evaluation"
        description="Agent and RAG evaluation against the provided labels: routing and escalation decisions, task completion, retrieval quality, RAGAS faithfulness / relevancy / context precision & recall / answer correctness, chaos tickets and an LLM judge. Runs on cheap OpenAI models (gpt-5.4-mini / gpt-5.4-nano); every run is a Langfuse experiment."
      />
      <Card className="mb-6">
        <p className="text-sm text-muted">Run a new evaluation from the ResolveIQ folder (all categories; add --category "Soft Serve" for one), then refresh this page:</p>
        <pre className="mt-2 overflow-x-auto rounded-md bg-subtle p-3 font-mono text-xs">uv run python evals/run_eval.py --split all --judge{"\n"}uv run python evals/run_eval.py --split chaos --judge</pre>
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
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge>split {m.split}</Badge>
                <Badge>provider {m.provider}</Badge>
                {m.models && <Badge>models {m.models.reasoning} / {m.models.fast}</Badge>}
                {m.category_filter && <Badge>category {m.category_filter}</Badge>}
                <Badge>{m.n} run · {m.scored ?? m.n} scored</Badge>
                {m.ragas?.enabled && <Badge tone="info">RAGAS · {m.ragas.evaluator_model} · {m.ragas.embeddings}</Badge>}
                {Boolean(m.errors) && <Badge tone="warn">{cell(m.errors)} LLM errors (excluded)</Badge>}
                {m.langfuse?.url && (
                  <a href={m.langfuse.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs underline underline-offset-2 hover:no-underline">
                    Langfuse experiment <ExternalLink className="size-3" aria-hidden />
                  </a>
                )}
              </div>
              {m.provider === "mock" && <Notice tone="warn">Provider was mock (offline heuristics): the numbers prove the pipeline works, not answer quality.</Notice>}
              {m.chaos_expectations_status === "DRAFT" && <Notice tone="info">Chaos expectations are a DRAFT pending review (evals/chaos_expected.yaml).</Notice>}
              {m.stopped_early && <Notice tone="warn" title="Stopped early">{m.stopped_early}</Notice>}
              {kpis.length > 0 && (
                <Notice tone={met === kpis.length ? "ok" : "warn"} title={`${met} of ${kpis.length} KPI targets met`}>
                  Targets are set in config/settings.yaml (evals.targets). Missed:{" "}
                  {kpis.length === met
                    ? "none"
                    : Object.entries(m.kpis ?? {})
                        .filter(([, k]) => k.met === false)
                        .map(([key, k]) => `${humanize(key)} ${k.value} (≥ ${k.target})`)
                        .join(" · ")}
                </Notice>
              )}
              {GROUPS.map((g) => {
                const shown = g.metrics.filter((x) => typeof m[x.key] === "number");
                if (!shown.length) return null;
                return (
                  <section key={g.title} aria-labelledby={`grp-${g.title}`}>
                    <h2 id={`grp-${g.title}`} className="text-sm font-semibold">{g.title}</h2>
                    <p className="mb-3 text-xs text-muted">{g.blurb}</p>
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                      {shown.map((x) => {
                        const v = m[x.key] as number;
                        const t = targets[x.key];
                        const n = m.ragas_samples?.[x.key];
                        return (
                          <div key={x.key} title={x.help}>
                            <Stat
                              label={x.label}
                              value={fmt(v, x.unit)}
                              tone={t === undefined ? "neutral" : v >= t ? "ok" : "bad"}
                              hint={[t === undefined ? null : `target ≥ ${t}% · ${v >= t ? "met" : "missed"}`, n ? `${n} samples` : null].filter(Boolean).join(" · ") || undefined}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
              <details className="rounded-lg border border-border bg-surface p-4 text-sm">
                <summary className="cursor-pointer font-medium">How each metric is computed</summary>
                <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
                  {GROUPS.flatMap((g) => g.metrics).map((x) => (
                    <div key={x.key} className="contents">
                      <dt className="text-muted">{x.label}</dt>
                      <dd>{x.help}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-xs text-muted">
                  RAGAS metrics use the agent's answer for its route (diagnosis + steps, the escalation package, or clarifying questions), the top-k retrieved chunks and the labeled resolution as reference. Chaos tickets have no reference, so they get faithfulness and relevancy only.
                </p>
              </details>
              {m.by_category && Object.keys(m.by_category).length > 0 && (
                <Card title="By category (coloured against the KPI targets)">
                  <DataTable
                    rows={Object.entries(m.by_category).map(([category, v]) => ({ category, ...v }))}
                    searchable={false}
                    columns={[
                      { key: "category" },
                      ...BY_CATEGORY_COLUMNS.filter(([k]) => Object.values(m.by_category ?? {}).some((r) => r[k] !== undefined && r[k] !== null)).map(([key, label]) => ({
                        key,
                        label,
                        render: (r: Record<string, unknown>) => <Against value={r[key] as number | null | undefined} target={targets[key]} />,
                      })),
                    ]}
                  />
                </Card>
              )}
              <div className="grid gap-6 lg:grid-cols-2">
                {m.confusion && Object.keys(m.confusion).length > 0 && (
                  <Card title="Confusion (label → proposed)"><Bars data={m.confusion} /></Card>
                )}
                {m.chaos_by_type && Object.keys(m.chaos_by_type).length > 0 && (
                  <Card title="Chaos pass rate by type (%)"><Bars data={m.chaos_by_type} /></Card>
                )}
              </div>
              <Card title="Per-ticket results">
                <DataTable
                  rows={rep.data!.results}
                  columns={["ticket_id", "category", "label_route", "proposed_route", "route_correct", "task_completed", "decided_by", "confidence", "grounded_steps", "faithfulness", "answer_relevancy", "context_precision", "context_recall", "answer_correctness", "judge_score", "judge_verdict", "latency_s", "error"]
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

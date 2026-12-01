// Shapes returned by the ResolveIQ FastAPI backend (src/resolveiq/api/app.py).

export type Provider = "openai" | "groq" | "mock";
export type Route = "l1_guided" | "l1_self_service" | "l2_escalation" | "needs_clarification" | "non_it";
export type HitlMode = "interactive" | "auto_approve" | "auto_reject";
export type Json = Record<string, unknown>;

export interface LlmStatusRow {
  role: "primary" | "fallback";
  provider: string;
  ready: boolean;
  detail: string;
  reasoning_model: string | null;
  fast_model: string | null;
}

export interface PlatformStatus {
  version: string;
  provider: Provider;
  providers: Provider[];
  llm: LlmStatusRow[];
  tracing: boolean;
  kb: { built?: boolean; documents?: number; chunks?: number; mode?: string; up_to_date?: boolean; collection?: string; qdrant_url?: string | null };
  dataset: { tickets: number; labeled: number; stores: number; assets: number };
  pilot: string[];
  storage: { duckdb: string; qdrant: string; collection: string; sqlite: Record<string, string> };
  evals: { provider: string; models: { reasoning: string; fast: string } | null };
  memory: { enabled: boolean; sources: string[]; ttl_days: number; repeat_issue_window_days: number };
  pending_approvals: number;
}

export interface TestMessage {
  id: string;
  feature: string;
  message: string;
  expect: string;
}

export interface GuidanceStep {
  step: number;
  instruction: string;
  citation: string;
  expected_result?: string;
}

export interface Guardrail {
  stage?: string;
  name: string;
  passed: boolean;
  detail?: string;
  action?: string;
}

export interface RetrievedChunk {
  chunk_id: string;
  doc_path: string;
  doc_type?: string;
  title?: string;
  section?: string;
  text: string;
  score?: number;
  dense_score?: number;
}

export interface TraceStep {
  node: string;
  summary: string;
  data?: unknown;
}

export interface LlmCall {
  task?: string;
  provider: string;
  model?: string;
  fallback_used: boolean;
  latency_ms?: number;
  tokens_in?: number;
  tokens_out?: number;
  [k: string]: unknown;
}

export interface MemoryFact {
  key?: string;
  text: string;
  kind?: string;
  confidence?: number;
  relevance?: number;
  source_ticket?: string;
  date?: string;
}

export interface MemoryEpisode {
  key?: string;
  ticket_id: string;
  date?: string;
  category?: string;
  route?: string;
  summary?: string;
  relevance?: number;
  hitl?: unknown;
  automation_run?: unknown;
}

export interface AgentState {
  ticket?: Json & { ticket_id?: string; subject?: string; store_id?: string };
  triage?: Json & { category?: string; subcategory?: string };
  enrichment?: Json & { priority_original?: string; priority_final?: string; flags?: string[] };
  routing?: Json & { decided_by?: string; rule_hits?: string[]; in_pilot_scope?: boolean };
  retrieval_query?: string;
  retrieved?: RetrievedChunk[];
  guidance?: { diagnosis?: string; steps?: GuidanceStep[]; automation_id?: string | null; verification?: string; if_not_resolved?: string } | null;
  escalation?: (Json & { priority?: string; executive_summary?: string; notify?: string[] }) | null;
  clarification?: { questions?: string[]; reason?: string } | null;
  redirect?: Json | null;
  guardrails?: Guardrail[];
  trace?: TraceStep[];
  llm_calls?: LlmCall[];
  errors?: string[];
  actions?: Json[];
  work_note?: string;
  requester_message?: string;
  memory?: {
    enabled?: boolean;
    reason?: string;
    store_id?: string;
    facts?: MemoryFact[];
    episodes?: MemoryEpisode[];
    repeat_issue?: { ticket_id: string; age_days: number } | null;
  };
  memory_update?: { facts_saved?: string[] } | null;
  session_id?: string;
  status?: string;
  [k: string]: unknown;
}

export interface ApprovalProposal {
  route?: Route;
  priority?: string;
  confidence?: number;
  automation?: string | null;
  steps?: string[];
  escalation_summary?: string | null;
}

export interface RunOutcome {
  thread_id: string;
  status: "completed" | "awaiting_approval";
  route: Route | null;
  proposed_route: Route | null;
  confidence: number | null;
  priority_original: string | null;
  priority: string | null;
  category: string | null;
  decided_by: string | null;
  requester_message: string | null;
  interrupt: { thread_id: string; ticket_id: string; reasons: string[]; proposal: ApprovalProposal } | null;
  decision: { approved: boolean; reviewer: string; note: string } | null;
  trace_id: string | null;
  trace_url: string | null;
  state: AgentState;
}

export interface ChatResponse extends RunOutcome {
  pending_text: string | null;
}

export interface DatasetTicketRow {
  ticket_id: string;
  subject: string;
  category: string;
  priority: string;
  store_id: string;
  labeled: boolean;
  chaos_type: string | null;
}

export interface DatasetTicket {
  ticket: Json;
  label: {
    correct_routing: Route;
    relevant_kb_docs: unknown;
    should_escalate: boolean;
    escalation_reason: string | null;
    correct_resolution_summary: string | null;
    evaluator_notes: string | null;
  } | null;
}

export interface Approval {
  thread_id: string;
  run_id: string;
  ticket_id: string;
  created_at: string;
  reasons: string[];
  proposal: ApprovalProposal;
  status: "pending" | "approved" | "rejected";
  decided_at: string | null;
  reviewer: string | null;
  note: string | null;
}

export interface BatchJob {
  id: string;
  total: number;
  done: number;
  provider: Provider;
  hitl_mode: HitlMode;
  status: "running" | "completed" | "failed";
  error: string | null;
  started_at: string;
  rows: Array<{
    ticket_id: string | null;
    thread_id?: string;
    route: Route | null;
    confidence?: number | null;
    category?: string | null;
    priority?: string | null;
    rules?: string;
    guardrails_failed?: string;
    reply?: string | null;
    trace_url?: string | null;
    error?: string;
  }>;
}

export interface AuditRuns {
  summary: { runs: number; median_latency_s: number | null; fallback_rate: number | null; cost_usd: number };
  runs: Json[];
}

export interface EvalReportSummary {
  name: string;
  split: string;
  provider: string;
  n: number;
  scored?: number;
  routing_accuracy?: number;
  stopped_early?: string | null;
}

export interface EvalReport {
  name: string;
  metrics: Json & {
    split: string;
    provider: string;
    n: number;
    scored?: number;
    errors?: number;
    confusion?: Record<string, number>;
    chaos_by_type?: Record<string, number>;
    chaos_expectations_status?: string;
    stopped_early?: string;
    category_filter?: string | null;
    models?: { reasoning: string; fast: string } | null;
    by_category?: Record<string, Record<string, number | null>>;
    kpis?: Record<string, { value: number; target: number | null; met: boolean | null }>;
    ragas?: { enabled: boolean; evaluator_model: string | null; embeddings: string | null };
    langfuse?: { dataset?: string; run_name?: string; experiment_id?: string; url?: string | null; session?: string | null };
    ragas_samples?: Record<string, number>;
  };
  targets: Record<string, number>;
  results: Json[];
}

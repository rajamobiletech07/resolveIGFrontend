import type {
  Approval,
  AuditRuns,
  BatchJob,
  ChatResponse,
  DatasetTicket,
  DatasetTicketRow,
  EvalReport,
  EvalReportSummary,
  HitlMode,
  Json,
  MemoryEpisode,
  MemoryFact,
  PlatformStatus,
  Provider,
  RunOutcome,
  TestMessage,
} from "./types";

const BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
// Agent runs call LLMs (triage, routing, guidance) — allow for slow providers and 429 waits.
const RUN_TIMEOUT_MS = 180_000;
const READ_TIMEOUT_MS = 30_000;

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function detailOf(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "detail" in body) {
    const d = (body as { detail: unknown }).detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d)) {
      return d
        .map((e) => (e && typeof e === "object" && "msg" in e ? String((e as { msg: unknown }).msg) : String(e)))
        .join("; ");
    }
  }
  return fallback;
}

async function request<T>(method: string, path: string, body?: unknown, timeoutMs = READ_TIMEOUT_MS): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(0, `The request took longer than ${Math.round(timeoutMs / 1000)} s and was stopped.`);
    }
    throw new ApiError(0, "Cannot reach the ResolveIQ API. Is the backend running (uv run main.py api)?");
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = text ? JSON.parse(text) : undefined;
  } catch {
    parsed = undefined; // non-JSON error page (e.g. proxy 502)
  }
  if (!res.ok) throw new ApiError(res.status, detailOf(parsed, `${res.status} ${res.statusText}`));
  return parsed as T;
}

const q = (params: Record<string, string | number | undefined | null>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") s.set(k, String(v));
  const out = s.toString();
  return out ? `?${out}` : "";
};
const seg = encodeURIComponent;

export const api = {
  health: () => request<{ ok: boolean; version: string }>("GET", "/api/health"),
  status: (provider?: Provider) => request<PlatformStatus>("GET", `/api/status${q({ provider })}`),
  testMessages: () => request<TestMessage[]>("GET", "/api/test-messages"),

  chat: (body: {
    message: string;
    session_id?: string;
    previous_text?: string | null;
    store_id?: string;
    asset_id?: string;
    requester?: string;
    provider?: Provider;
  }) => request<ChatResponse>("POST", "/api/chat", body, RUN_TIMEOUT_MS),
  runTicket: (ticket: Json, hitl_mode: HitlMode, provider?: Provider) =>
    request<RunOutcome>("POST", "/api/tickets/run", { ticket, hitl_mode, provider }, RUN_TIMEOUT_MS),
  getRun: (threadId: string, provider?: Provider) =>
    request<RunOutcome>("GET", `/api/runs/${seg(threadId)}${q({ provider })}`),
  resume: (threadId: string, body: { approved: boolean; reviewer: string; note?: string; session_id?: string; provider?: Provider }) =>
    request<RunOutcome>("POST", `/api/runs/${seg(threadId)}/resume`, body, RUN_TIMEOUT_MS),

  startBatch: (tickets: Json[], hitl_mode: "auto_approve" | "auto_reject", provider?: Provider) =>
    request<{ job_id: string; total: number }>("POST", "/api/batch", { tickets, hitl_mode, provider }),
  batch: (jobId: string) => request<BatchJob>("GET", `/api/batch/${seg(jobId)}`),

  datasetTickets: (category?: string, kind: "all" | "labeled" | "chaos" = "all") =>
    request<{ categories: string[]; tickets: DatasetTicketRow[] }>("GET", `/api/dataset/tickets${q({ category, kind })}`),
  datasetTicket: (id: string) => request<DatasetTicket>("GET", `/api/dataset/tickets/${seg(id)}`),

  approvals: (status: "pending" | "all" = "pending") => request<Approval[]>("GET", `/api/approvals${q({ status })}`),
  itsm: (table: "tickets" | "comments" | "notifications" | "automation_runs") =>
    request<Json[]>("GET", `/api/itsm/${table}`),
  auditRuns: () => request<AuditRuns>("GET", "/api/audit/runs"),
  auditEvents: (runId?: string) => request<Json[]>("GET", `/api/audit/events${q({ run_id: runId })}`),

  memoryStores: () => request<string[]>("GET", "/api/memory/stores"),
  memory: (storeId: string) =>
    request<{ store_id: string; facts: MemoryFact[]; episodes: MemoryEpisode[] }>("GET", `/api/memory/${seg(storeId)}`),
  deleteMemory: (storeId: string, kind: "facts" | "episodes", key: string) =>
    request<void>("DELETE", `/api/memory/${seg(storeId)}/${kind}/${seg(key)}`),
  forgetStore: (storeId: string) => request<{ deleted: number }>("DELETE", `/api/memory/${seg(storeId)}`),

  evalReports: () => request<EvalReportSummary[]>("GET", "/api/evals/reports"),
  evalReport: (name: string) => request<EvalReport>("GET", `/api/evals/reports/${seg(name)}`),
};

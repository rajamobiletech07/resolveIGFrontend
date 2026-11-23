import type { PlatformStatus, RunOutcome } from "../api/types";

export const status: PlatformStatus = {
  version: "0.1.0",
  provider: "mock",
  providers: ["openai", "groq", "mock"],
  llm: [{ role: "primary", provider: "mock", ready: true, detail: "offline", reasoning_model: "mock-reasoning", fast_model: "mock-fast" }],
  tracing: false,
  kb: { documents: 48, chunks: 676, mode: "embedded", up_to_date: true },
  dataset: { tickets: 256, labeled: 220, stores: 20, assets: 120 },
  pilot: ["POS", "Printers", "Wi-Fi / Network", "Soft Serve", "Online Orders", "Kiosks"],
  storage: { duckdb: "runtime/platform.duckdb", qdrant: "http://localhost:6333", collection: "servewell_kb", sqlite: {} },
  evals: { provider: "openai", models: { reasoning: "gpt-5.4-mini", fast: "gpt-5.4-nano" } },
  memory: { enabled: true, sources: ["chat"], ttl_days: 90, repeat_issue_window_days: 7 },
  pending_approvals: 2,
};

export const outcome: RunOutcome = {
  thread_id: "run-abc",
  status: "awaiting_approval",
  route: "l1_guided",
  proposed_route: "l1_guided",
  confidence: 0.82,
  priority_original: "P3",
  priority: "P3",
  category: "Printers",
  decided_by: "llm",
  requester_message: null,
  interrupt: {
    thread_id: "run-abc",
    ticket_id: "CHAT-1",
    reasons: ["automation:printer_spooler_restart"],
    proposal: { route: "l1_guided", priority: "P3", confidence: 0.82, automation: "printer_spooler_restart", steps: ["Power-cycle the printer"] },
  },
  decision: null,
  trace_id: null,
  trace_url: null,
  state: {
    ticket: { ticket_id: "CHAT-1" },
    guidance: {
      diagnosis: "Spooler stuck",
      steps: [{ step: 1, instruction: "Power-cycle the printer", citation: "runbooks/printer-offline.md#immediate-steps" }],
      automation_id: "printer_spooler_restart",
    },
    guardrails: [{ stage: "output", name: "grounding_check", passed: true, detail: "1/1 grounded" }],
    trace: [{ node: "Triage", summary: "Printers / Offline" }],
    retrieved: [{ chunk_id: "runbooks/printer-offline.md#immediate-steps", doc_path: "runbooks/printer-offline.md", text: "Power-cycle", dense_score: 0.71 }],
  },
};

export function mockFetch(routes: Record<string, unknown>) {
  return async (input: RequestInfo | URL) => {
    const url = String(input);
    const hit = Object.keys(routes).find((k) => url.includes(k));
    if (!hit) return new Response(JSON.stringify({ detail: "not mocked" }), { status: 404 });
    return new Response(JSON.stringify(routes[hit]), { status: 200, headers: { "Content-Type": "application/json" } });
  };
}

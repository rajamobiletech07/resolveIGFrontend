# ResolveIQ frontend

React web app for **ServeWell ResolveIQ**, the agentic L1 IT-support copilot. It talks to the ResolveIQ
FastAPI backend in `../ResolveIQ/ResolveIQ` (see that project's `docs/API.md`).

Stack: React 19 · TypeScript · Vite · Tailwind CSS 4 · TanStack Query · React Router · lucide icons ·
Vitest + Testing Library · ESLint. Black/white theme with light / dark / system modes; colour only for status
(green done, amber waiting, red failed).

## Run locally

1. Start the backend (once per session):

   ```bash
   cd /Users/kingmaker/Desktop/phData-poc/ResolveIQ/ResolveIQ && uv run main.py api
   ```

2. Start the frontend:

   ```bash
   npm install
   ```

   ```bash
   npm run dev
   ```

3. Open http://127.0.0.1:5173 (or http://localhost:5173). The Vite dev server forwards `/api` to `http://127.0.0.1:8000`
   (change with `RESOLVEIQ_API_PROXY`, see `.env.example`).

Tip: pick **Provider: mock** in the header to try every flow offline without spending API credits.

## Screens

| Screen | Who | What |
|---|---|---|
| Chat | store staff, L1 agent | Describe a problem in plain words. Store staff see only the reply; if an L1 agent must approve first, the chat says so and updates by itself when the decision is made. L1 agents also see the route, confidence, inline Approve / Reject and "What the agent did" (plan, trace, guardrails, citations, SLA context, work note, LLM calls, store memory, raw state). Test messages T01–T16 are one click away. Clarifying questions carry the conversation forward automatically. |
| Dashboard | L1 agent | Pending approvals, dataset / KB / store counts, LLM provider readiness, tracing, the ticket flow |
| Ticket console | L1 agent | Run a dataset ticket, pasted JSON or uploaded file with Ask me / Auto-approve / Auto-reject; full run details and the ground-truth label for dataset tickets. **Batch** tab: upload unseen tickets (e.g. the panel's test cases), watch progress, download a CSV |
| Approvals | L1 agent | HITL queue (automations, P1 paging, low confidence, outside scope, injection) with reviewer and note; decision history |
| ITSM & audit | L1 agent | Simulated ITSM tickets, comments (public replies vs internal work notes), notifications, automation runs, audit runs and events |
| Store memory | L1 agent | Per-store facts and past tickets; delete an entry or forget a store (with confirmation) |
| Evals | L1 agent | Latest eval reports: metrics against targets, per-category breakdown, confusion, chaos pass rate, per-ticket results. Evals run from the backend CLI on cheap OpenAI models |

**Role switch** (header): *Store staff* vs *L1 agent*. It is a view for the demo, not access control — see
"Production notes". Role, provider, theme and reviewer name are remembered in the browser; the current chat
survives a page reload (session storage).

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | dev server with hot reload on :5173 |
| `npm run build` | type-check and build to `dist/` |
| `npm run preview` | serve the build on :4173 (also proxies `/api`) |
| `npm test` | unit and component tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript only |

## Production build (Docker)

```bash
docker build -t resolveiq-frontend .
```

```bash
docker run -p 8080:8080 -e API_UPSTREAM=http://host.docker.internal:8000 resolveiq-frontend
```

nginx serves the static build (SPA fallback, long-cache hashed assets, gzip, security headers incl. CSP) and
proxies `/api` to `API_UPSTREAM` with a 300 s timeout for LLM runs. `/healthz` is the container health check.
The browser only ever calls its own origin, so no CORS setup is needed. To call an API on another host
instead, build with `VITE_API_BASE_URL=https://api.example` and add the frontend origin to the backend's
`RESOLVEIQ_CORS_ORIGINS`.

## Production notes (not in the POC)

- **Authentication / roles:** add SSO (e.g. OIDC) in front of nginx and the API; enforce the L1-agent role on
  approvals and memory deletes server-side.
- **Real-time updates:** the app polls (approvals every 5–10 s, waiting chat runs every 5 s). Server-sent events
  or WebSockets would replace polling at scale.
- **Agent runs are serialised** by the POC backend (one at a time); see `docs/API.md`.

## Project layout

```
src/
  api/          client.ts (fetch wrapper, timeouts, readable errors) · types.ts · hooks.ts (TanStack Query)
  components/   Layout (sidebar, header, role/provider/theme) · ui (buttons, cards, tabs, forms, dialog)
                DataTable · RunDetails · ApprovalPanel · ErrorBoundary · AgentOnly · PrefsProvider
  pages/        Chat · Dashboard · Tickets · Approvals · Itsm · Memory · Evals (agent screens lazy-loaded)
  lib/          format.ts · prefs.ts · storage.ts (safe localStorage)
  index.css     theme tokens (light + dark)
nginx/          production nginx template
```

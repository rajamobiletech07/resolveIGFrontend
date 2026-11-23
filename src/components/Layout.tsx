import { BarChart3, Brain, CheckSquare, Database, LayoutDashboard, Menu, MessageSquare, Monitor, Moon, Sun, Ticket, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { usePendingApprovals, useStatus } from "../api/hooks";
import type { Provider } from "../api/types";
import { cx } from "../lib/format";
import { usePrefs, type Role, type ThemeChoice } from "../lib/prefs";
import { Badge, Segmented, Select } from "./ui";

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  roles: Role[];
  badge?: "approvals";
}

const NAV: NavItem[] = [
  { to: "/", label: "Dashboard", icon: <LayoutDashboard className="size-4" />, roles: ["agent"] },
  { to: "/chat", label: "Chat", icon: <MessageSquare className="size-4" />, roles: ["agent", "store"] },
  { to: "/tickets", label: "Ticket console", icon: <Ticket className="size-4" />, roles: ["agent"] },
  { to: "/approvals", label: "Approvals", icon: <CheckSquare className="size-4" />, roles: ["agent"], badge: "approvals" },
  { to: "/itsm", label: "ITSM & audit", icon: <Database className="size-4" />, roles: ["agent"] },
  { to: "/memory", label: "Store memory", icon: <Brain className="size-4" />, roles: ["agent"] },
  { to: "/evals", label: "Evals", icon: <BarChart3 className="size-4" />, roles: ["agent"] },
];

const THEME_NEXT: Record<ThemeChoice, ThemeChoice> = { system: "light", light: "dark", dark: "system" };
const THEME_ICON: Record<ThemeChoice, ReactNode> = {
  system: <Monitor className="size-4" />,
  light: <Sun className="size-4" />,
  dark: <Moon className="size-4" />,
};

function Brand() {
  return (
    <div className="flex items-center gap-2">
      <span className="grid size-7 place-items-center rounded-md bg-strong text-sm font-bold text-on-strong" aria-hidden>R</span>
      <div className="leading-tight">
        <p className="text-sm font-semibold">ResolveIQ</p>
        <p className="text-[11px] text-muted">ServeWell IT support</p>
      </div>
    </div>
  );
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const { role } = usePrefs();
  const pending = usePendingApprovals(role === "agent" ? 10_000 : 60_000);
  const count = pending.data?.length ?? 0;
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {NAV.filter((n) => n.roles.includes(role)).map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.to === "/"}
          onClick={onNavigate}
          className={({ isActive }) =>
            cx(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
              isActive ? "bg-strong text-on-strong" : "text-muted hover:bg-subtle hover:text-fg",
            )
          }
        >
          <span aria-hidden>{n.icon}</span>
          <span className="flex-1">{n.label}</span>
          {n.badge === "approvals" && count > 0 && <Badge tone="warn" className="px-1.5">{count}</Badge>}
        </NavLink>
      ))}
    </nav>
  );
}

function StatusLine() {
  const { data, isError } = useStatus();
  if (isError) return <p className="text-xs text-bad">API unreachable</p>;
  if (!data) return <p className="text-xs text-muted">Connecting…</p>;
  const ready = data.llm.some((r) => r.ready);
  return (
    <div className="flex flex-col gap-1 text-xs text-muted">
      <p className="flex items-center gap-2">
        <span className={cx("size-2 rounded-full", ready ? "bg-ok" : "bg-warn")} aria-hidden />
        {data.llm.map((r) => `${r.provider}${r.ready ? "" : " (not ready)"}`).join(" → ")}
      </p>
      <p>Tracing: {data.tracing ? "Langfuse on" : "off"} · v{data.version}</p>
    </div>
  );
}

function Controls() {
  const { role, setRole, provider, setProvider, theme, setTheme } = usePrefs();
  const status = useStatus();
  const providers = status.data?.providers ?? ["openai", "groq", "mock"];
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Segmented<Role>
        label="View as"
        value={role}
        onChange={setRole}
        options={[
          { value: "store", label: "Store staff" },
          { value: "agent", label: "L1 agent" },
        ]}
      />
      {role === "agent" && (
        <div className="w-48">
        <Select
          aria-label="LLM provider"
          title="LLM provider for runs started here"
          value={provider ?? ""}
          onChange={(e) => setProvider((e.target.value || null) as Provider | null)}
          className="h-8 text-xs"
        >
          <option value="">Provider: default{status.data ? ` (${status.data.llm[0]?.provider ?? "?"})` : ""}</option>
          {providers.map((p) => (
            <option key={p} value={p}>
              Provider: {p}
            </option>
          ))}
        </Select>
        </div>
      )}
      <button
        type="button"
        onClick={() => setTheme(THEME_NEXT[theme])}
        className="grid size-8 place-items-center rounded-md border border-border text-muted hover:bg-subtle hover:text-fg"
        aria-label={`Theme: ${theme}. Switch to ${THEME_NEXT[theme]}`}
        title={`Theme: ${theme}`}
      >
        {THEME_ICON[theme]}
      </button>
    </div>
  );
}

export function Layout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  return (
    <div className="flex min-h-full">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-strong focus:px-3 focus:py-2 focus:text-on-strong">
        Skip to content
      </a>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between border-r border-border bg-surface p-4 lg:flex">
        <div className="flex flex-col gap-6">
          <Brand />
          <Nav />
        </div>
        <StatusLine />
      </aside>
      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button className="absolute inset-0 bg-black/40" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col justify-between border-r border-border bg-surface p-4">
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <Brand />
                <button className="grid size-8 place-items-center rounded-md hover:bg-subtle" aria-label="Close menu" onClick={() => setOpen(false)}>
                  <X className="size-4" />
                </button>
              </div>
              <Nav onNavigate={() => setOpen(false)} />
            </div>
            <StatusLine />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-bg/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 lg:hidden">
            <button className="grid size-8 place-items-center rounded-md border border-border" aria-label="Open menu" onClick={() => setOpen(true)}>
              <Menu className="size-4" />
            </button>
            <Brand />
          </div>
          <p className="hidden text-sm text-muted lg:block">L1 IT-support agent · phData Intelligence Platform (simulated)</p>
          <Controls />
        </header>
        <main id="main" key={location.pathname} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import type { Route } from "../api/types";

export const ROUTE_LABEL: Record<Route, string> = {
  l1_guided: "L1 guided",
  l1_self_service: "L1 self-service",
  l2_escalation: "L2 escalation",
  needs_clarification: "Needs clarification",
  non_it: "Non-IT (redirected)",
};

export type Tone = "ok" | "warn" | "bad" | "info" | "neutral";

export const ROUTE_TONE: Record<Route, Tone> = {
  l1_guided: "ok",
  l1_self_service: "ok",
  l2_escalation: "warn",
  needs_clarification: "info",
  non_it: "neutral",
};

export function routeLabel(route: string | null | undefined): string {
  if (!route) return "—";
  return ROUTE_LABEL[route as Route] ?? route;
}

export function routeTone(route: string | null | undefined): Tone {
  return (route && ROUTE_TONE[route as Route]) || "neutral";
}

export function pct(value: number | null | undefined, digits = 0): string {
  return value === null || value === undefined ? "—" : `${value.toFixed(digits)}%`;
}

export function num(value: number | null | undefined, digits = 2): string {
  return value === null || value === undefined || Number.isNaN(value) ? "—" : value.toFixed(digits);
}

export function when(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function humanize(key: string): string {
  const s = key.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function cell(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function newId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(16).slice(2, 14);
  return `${prefix}-${rand}`;
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

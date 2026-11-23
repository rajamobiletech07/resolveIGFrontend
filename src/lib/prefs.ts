import { createContext, useContext } from "react";
import type { Provider } from "../api/types";

export type Role = "store" | "agent";
export type ThemeChoice = "system" | "light" | "dark";

export interface Prefs {
  role: Role;
  setRole: (r: Role) => void;
  /** LLM provider the agent uses for runs started from this browser. null = backend default. */
  provider: Provider | null;
  setProvider: (p: Provider | null) => void;
  theme: ThemeChoice;
  setTheme: (t: ThemeChoice) => void;
  reviewer: string;
  setReviewer: (name: string) => void;
}

export const PrefsContext = createContext<Prefs | null>(null);

export function usePrefs(): Prefs {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePrefs must be used inside <PrefsProvider>");
  return ctx;
}

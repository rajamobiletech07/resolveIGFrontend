import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Provider } from "../api/types";
import { PrefsContext, type Prefs, type Role, type ThemeChoice } from "../lib/prefs";
import { load, save } from "../lib/storage";

function applyTheme(theme: ThemeChoice) {
  const dark =
    theme === "dark" || (theme === "system" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", Boolean(dark));
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role>(() => load<Role>("riq.role", "agent"));
  const [provider, setProvider] = useState<Provider | null>(() => load<Provider | null>("riq.provider", null));
  const [theme, setTheme] = useState<ThemeChoice>(() => {
    try {
      return (localStorage.getItem("riq.theme") as ThemeChoice | null) ?? "system";
    } catch {
      return "system";
    }
  });
  const [reviewer, setReviewer] = useState<string>(() => load("riq.reviewer", "L1 agent"));

  useEffect(() => {
    save("riq.role", role);
  }, [role]);
  useEffect(() => {
    save("riq.provider", provider);
  }, [provider]);
  useEffect(() => {
    save("riq.reviewer", reviewer);
  }, [reviewer]);
  useEffect(() => {
    try {
      localStorage.setItem("riq.theme", theme); // raw string: read by the pre-paint script in index.html
    } catch {
      /* ignore */
    }
    applyTheme(theme);
    if (theme !== "system" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [theme]);

  const value = useMemo<Prefs>(
    () => ({ role, setRole, provider, setProvider, theme, setTheme, reviewer, setReviewer }),
    [role, provider, theme, reviewer],
  );
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

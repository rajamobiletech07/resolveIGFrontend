import type { ReactNode } from "react";
import { usePrefs } from "../lib/prefs";
import { Button, Notice } from "./ui";

/** Screens for L1 agents. Store staff see a short explanation instead (POC role switch, not access control). */
export function AgentOnly({ children }: { children: ReactNode }) {
  const { role, setRole } = usePrefs();
  if (role === "agent") return <>{children}</>;
  return (
    <div className="mx-auto mt-10 max-w-lg">
      <Notice tone="neutral" title="This screen is for L1 support agents">
        <p>Store staff use the chat to report problems.</p>
        <Button className="mt-3" size="sm" onClick={() => setRole("agent")}>Switch to L1 agent view</Button>
      </Notice>
    </div>
  );
}

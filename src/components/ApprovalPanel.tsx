import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { useState } from "react";
import { api } from "../api/client";
import type { ApprovalProposal, RunOutcome } from "../api/types";
import { num } from "../lib/format";
import { usePrefs } from "../lib/prefs";
import { RouteBadge } from "./RunDetails";
import { Badge, Button, ErrorNotice, Field, Input } from "./ui";

export function ProposalView({ reasons, proposal }: { reasons: string[]; proposal: ApprovalProposal }) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <RouteBadge route={proposal.route} />
        {proposal.priority && <Badge>priority {proposal.priority}</Badge>}
        <Badge>confidence {num(proposal.confidence)}</Badge>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {reasons.map((r) => (
          <Badge key={r} tone="warn">{r}</Badge>
        ))}
      </div>
      {proposal.automation && (
        <p>
          Proposed automation: <code className="font-mono">{proposal.automation}</code>
        </p>
      )}
      {proposal.steps && proposal.steps.length > 0 && (
        <ol className="list-decimal pl-5 text-muted">
          {proposal.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      )}
      {proposal.escalation_summary && <p className="text-muted">Escalation: {proposal.escalation_summary}</p>}
    </div>
  );
}

/** Reviewer controls for a paused run. Calls back with the resumed outcome. */
export function ApprovalControls({
  threadId,
  sessionId,
  onResolved,
  compact = false,
}: {
  threadId: string;
  sessionId?: string;
  onResolved?: (out: RunOutcome) => void;
  compact?: boolean;
}) {
  const { reviewer, setReviewer, provider } = usePrefs();
  const [note, setNote] = useState("");
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (approved: boolean) =>
      api.resume(threadId, { approved, reviewer: reviewer.trim() || "L1 agent", note, session_id: sessionId, provider: provider ?? undefined }),
    onSuccess: (out) => {
      qc.invalidateQueries({ queryKey: ["approvals"] });
      qc.invalidateQueries({ queryKey: ["status"] });
      onResolved?.(out);
    },
  });
  return (
    <div className="flex flex-col gap-3">
      <div className={compact ? "grid gap-3 sm:grid-cols-2" : "grid gap-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]"}>
        <Field label="Reviewer">{(id) => <Input id={id} value={reviewer} onChange={(e) => setReviewer(e.target.value)} maxLength={80} />}</Field>
        <Field label="Note (optional)">{(id) => <Input id={id} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="Why you approve or reject" />}</Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => m.mutate(true)} loading={m.isPending && m.variables === true} disabled={m.isPending}>
          <Check className="size-4" aria-hidden /> Approve
        </Button>
        <Button variant="danger" onClick={() => m.mutate(false)} loading={m.isPending && m.variables === false} disabled={m.isPending}>
          <X className="size-4" aria-hidden /> Reject
        </Button>
      </div>
      <ErrorNotice error={m.error} title="Could not record the decision" />
    </div>
  );
}

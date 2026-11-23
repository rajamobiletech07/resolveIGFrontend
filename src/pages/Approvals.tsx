import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import { usePendingApprovals } from "../api/hooks";
import { ApprovalControls, ProposalView } from "../components/ApprovalPanel";
import { DataTable } from "../components/DataTable";
import { Badge, Card, Empty, ErrorNotice, PageHeader, Spinner } from "../components/ui";
import { when } from "../lib/format";

export default function ApprovalsPage() {
  const pending = usePendingApprovals(5_000);
  const history = useQuery({ queryKey: ["approvals", "all"], queryFn: () => api.approvals("all"), refetchInterval: 15_000 });

  return (
    <>
      <PageHeader
        title="Approval queue"
        description="Runs paused by the human-in-the-loop gate: automations, P1 on-call paging, low-confidence or out-of-scope answers and injection-flagged tickets. Your decision resumes the run from its checkpoint and the store gets its reply."
      />
      <div className="flex flex-col gap-4">
        {pending.isLoading && <Spinner />}
        <ErrorNotice error={pending.error} title="Could not load the queue" />
        {pending.data && pending.data.length === 0 && <Empty>Nothing is waiting for approval.</Empty>}
        {(pending.data ?? []).map((p) => (
          <Card
            key={p.thread_id}
            title={<span className="flex flex-wrap items-center gap-2"><span className="font-mono">{p.ticket_id}</span><Badge tone="warn">pending</Badge></span>}
            actions={<span className="text-xs text-muted">{when(p.created_at)}</span>}
          >
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
              <ProposalView reasons={p.reasons} proposal={p.proposal} />
              <ApprovalControls threadId={p.thread_id} />
            </div>
          </Card>
        ))}
      </div>

      <h2 className="mb-3 mt-10 text-lg font-semibold">Recent decisions</h2>
      <ErrorNotice error={history.error} />
      <DataTable
        rows={(history.data ?? []).filter((a) => a.status !== "pending")}
        rowKey={(r) => r.thread_id}
        empty="No decisions yet."
        columns={[
          { key: "ticket_id", label: "Ticket" },
          { key: "status", render: (r) => <Badge tone={r.status === "approved" ? "ok" : "bad"}>{r.status}</Badge> },
          { key: "reasons", render: (r) => r.reasons.join(", ") },
          { key: "reviewer" },
          { key: "note" },
          { key: "decided_at", label: "Decided", render: (r) => when(r.decided_at) },
        ]}
      />
    </>
  );
}

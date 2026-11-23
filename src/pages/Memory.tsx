import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "../api/client";
import { useStatus } from "../api/hooks";
import { DataTable } from "../components/DataTable";
import { Button, Card, ConfirmDialog, Empty, ErrorNotice, Field, PageHeader, Select, Spinner } from "../components/ui";
import { num } from "../lib/format";

type Pending = { kind: "facts" | "episodes"; key: string; label: string } | { kind: "store" } | null;

export default function MemoryPage() {
  const qc = useQueryClient();
  const status = useStatus();
  const stores = useQuery({ queryKey: ["memory-stores"], queryFn: api.memoryStores });
  const [chosen, setChosen] = useState("");
  const store = chosen || stores.data?.[0] || "";
  const mem = useQuery({ queryKey: ["memory", store], queryFn: () => api.memory(store), enabled: Boolean(store) });
  const [pending, setPending] = useState<Pending>(null);

  const del = useMutation({
    mutationFn: async (p: NonNullable<Pending>) => {
      if (p.kind === "store") await api.forgetStore(store);
      else await api.deleteMemory(store, p.kind, p.key);
    },
    onSuccess: (_, p) => {
      setPending(null);
      qc.invalidateQueries({ queryKey: ["memory", store] });
      if (p.kind === "store") {
        setChosen("");
        qc.invalidateQueries({ queryKey: ["memory-stores"] });
      }
    },
  });
  const cfg = status.data?.memory;
  const deleteBtn = (kind: "facts" | "episodes", key: string | undefined, label: string) =>
    key ? (
      <Button size="sm" variant="ghost" aria-label={`Delete ${label}`} onClick={() => setPending({ kind, key, label })}>
        <Trash2 className="size-3.5" aria-hidden />
      </Button>
    ) : null;

  return (
    <>
      <PageHeader
        title="Store memory"
        description={
          cfg
            ? `Long-term memory per store, written by ${cfg.sources.join(", ")} runs only. Episodic = past tickets; semantic = durable store facts. PII-masked; entries expire after ${cfg.ttl_days} days. The same issue within ${cfg.repeat_issue_window_days} days of a guided fix is escalated.`
            : "Long-term memory per store: past tickets (episodic) and durable facts (semantic)."
        }
      />
      {stores.isLoading && <Spinner />}
      <ErrorNotice error={stores.error ?? mem.error ?? del.error} />
      {stores.data && stores.data.length === 0 && <Empty>Nothing remembered yet. Chat with a Store ID (or an asset ID in the message) to create memories.</Empty>}
      {store && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Field label="Store" className="w-60">
              {(id) => (
                <Select id={id} value={store} onChange={(e) => setChosen(e.target.value)}>
                  {(stores.data ?? []).map((s) => <option key={s}>{s}</option>)}
                </Select>
              )}
            </Field>
            <Button variant="danger" onClick={() => setPending({ kind: "store" })}>
              <Trash2 className="size-4" aria-hidden /> Forget everything about {store}
            </Button>
          </div>
          <Card title="Semantic memory — store facts">
            <DataTable
              rows={mem.data?.facts ?? []}
              empty="No facts."
              columns={[
                { key: "text" },
                { key: "kind" },
                { key: "confidence", render: (r) => num(r.confidence) },
                { key: "source_ticket", label: "Source" },
                { key: "date" },
                { key: "key", label: "", render: (r) => deleteBtn("facts", r.key, r.text.slice(0, 60)) },
              ]}
            />
          </Card>
          <Card title="Episodic memory — past tickets">
            <DataTable
              rows={mem.data?.episodes ?? []}
              empty="No past tickets."
              columns={[
                { key: "ticket_id", label: "Ticket" },
                { key: "date" },
                { key: "category" },
                { key: "route" },
                { key: "summary" },
                { key: "key", label: "", render: (r) => deleteBtn("episodes", r.key, r.ticket_id) },
              ]}
            />
          </Card>
        </div>
      )}
      <ConfirmDialog
        open={pending !== null}
        title={pending?.kind === "store" ? `Forget ${store}?` : "Delete this memory?"}
        body={
          pending?.kind === "store"
            ? `All facts and past tickets remembered for ${store} are deleted. This cannot be undone.`
            : `“${pending && "label" in pending ? pending.label : ""}” is deleted. This cannot be undone.`
        }
        confirmLabel="Delete"
        busy={del.isPending}
        onCancel={() => setPending(null)}
        onConfirm={() => pending && del.mutate(pending)}
      />
    </>
  );
}

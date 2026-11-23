import { useMutation, useQuery } from "@tanstack/react-query";
import { Clock, RotateCcw, Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { api } from "../api/client";
import { useTestMessages } from "../api/hooks";
import type { RunOutcome } from "../api/types";
import { ApprovalControls, ProposalView } from "../components/ApprovalPanel";
import { RichText, RouteBadge, RunDetails } from "../components/RunDetails";
import { Button, Card, ErrorNotice, Field, Input, Spinner } from "../components/ui";
import { cx, newId, num } from "../lib/format";
import { usePrefs } from "../lib/prefs";
import { loadSession, saveSession } from "../lib/storage";

interface Msg {
  id: string;
  role: "user" | "assistant";
  text: string;
  outcome?: RunOutcome;
  error?: string;
}

interface Conversation {
  sessionId: string;
  pendingText: string | null; // conversation so far while the agent is waiting for answers to its questions
  messages: Msg[];
}

const KEY = "riq.chat";
const fresh = (): Conversation => ({ sessionId: newId("chat"), pendingText: null, messages: [] });

function useConversation() {
  const [conv, setConv] = useState<Conversation>(() => loadSession<Conversation>(KEY, fresh()));
  useEffect(() => {
    saveSession(KEY, conv);
  }, [conv]);
  return [conv, setConv] as const;
}

/** While a run waits for an L1 decision (here or on the Approvals screen), poll until it completes. */
function useAwaitedRun(out: RunOutcome | undefined, onDone: (o: RunOutcome) => void) {
  const { provider } = usePrefs();
  const waiting = out?.status === "awaiting_approval";
  const q = useQuery({
    queryKey: ["run", out?.thread_id],
    queryFn: () => api.getRun(out!.thread_id, provider ?? undefined),
    enabled: waiting,
    refetchInterval: 5_000,
  });
  useEffect(() => {
    if (waiting && q.data?.status === "completed") onDone(q.data);
  }, [waiting, q.data, onDone]);
}

function AssistantMessage({ msg, sessionId, onUpdate }: { msg: Msg; sessionId: string; onUpdate: (o: RunOutcome) => void }) {
  const { role } = usePrefs();
  const out = msg.outcome;
  useAwaitedRun(out, onUpdate);
  if (msg.error) return <ErrorNotice error={msg.error} title="The agent could not answer" />;
  if (!out) return null;
  const waiting = out.status === "awaiting_approval";

  if (role === "store") {
    return waiting ? (
      <p className="flex items-center gap-2 text-sm text-muted">
        <Clock className="size-4" aria-hidden /> An IT support agent is checking the suggested fix before I reply. This page updates automatically.
      </p>
    ) : (
      <RichText text={out.requester_message ?? "Thanks — your request has been logged."} className="text-sm leading-relaxed" />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <RouteBadge route={out.route} />
        <span>confidence {num(out.confidence)}</span>
        {out.decision && <span>· human decision: {out.decision.approved ? "approved" : "rejected"} by {out.decision.reviewer}</span>}
      </div>
      {waiting && out.interrupt ? (
        <div className="flex flex-col gap-3 rounded-md border border-warn/40 bg-warn-bg/40 p-3">
          <p className="text-sm font-medium">Approval needed before the reply is sent</p>
          <ProposalView reasons={out.interrupt.reasons} proposal={out.interrupt.proposal} />
          <ApprovalControls threadId={out.thread_id} sessionId={sessionId} onResolved={onUpdate} compact />
        </div>
      ) : (
        out.requester_message && <RichText text={out.requester_message} className="text-sm leading-relaxed" />
      )}
      <details className="rounded-md border border-border">
        <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-muted">What the agent did</summary>
        <div className="border-t border-border p-3">
          <RunDetails out={out} showReply={false} />
        </div>
      </details>
    </div>
  );
}

export function ChatPage() {
  const { role, provider } = usePrefs();
  const [conv, setConv] = useConversation();
  const [draft, setDraft] = useState("");
  const [storeId, setStoreId] = useState("");
  const [assetId, setAssetId] = useState("");
  const [requester, setRequester] = useState("Store Manager");
  const examples = useTestMessages();
  const endRef = useRef<HTMLDivElement>(null);

  const send = useMutation({
    mutationFn: (message: string) =>
      api.chat({
        message,
        session_id: conv.sessionId,
        previous_text: conv.pendingText,
        store_id: storeId.trim() || undefined,
        asset_id: assetId.trim() || undefined,
        requester: requester.trim() || undefined,
        provider: provider ?? undefined,
      }),
    onSuccess: (out) =>
      setConv((c) => ({
        ...c,
        pendingText: out.pending_text,
        messages: [...c.messages, { id: newId("m"), role: "assistant", text: "", outcome: out }],
      })),
    onError: (err) =>
      setConv((c) => ({ ...c, messages: [...c.messages, { id: newId("m"), role: "assistant", text: "", error: (err as Error).message }] })),
  });

  useEffect(() => {
    // Block body on purpose: newer browsers return a Promise from scrollIntoView, which must not become the cleanup.
    endRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [conv.messages.length, send.isPending]);

  const submit = (text: string) => {
    const message = text.trim();
    if (!message || send.isPending) return;
    setConv((c) => ({ ...c, messages: [...c.messages, { id: newId("m"), role: "user", text: message }] }));
    setDraft("");
    send.mutate(message);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit(draft);
    }
  };
  const update = (id: string) => (out: RunOutcome) =>
    setConv((c) => ({ ...c, messages: c.messages.map((m) => (m.id === id ? { ...m, outcome: out } : m)) }));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section className="flex min-h-[70vh] min-w-0 flex-col rounded-lg border border-border bg-surface" aria-label="Conversation">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div>
            <h1 className="text-base font-semibold">{role === "store" ? "IT help for your store" : "Chat with ResolveIQ"}</h1>
            <p className="text-xs text-muted">
              {role === "store" ? "Describe the problem in your own words." : "Each message runs the full agent graph. Expand “What the agent did” for the details."}
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setConv(fresh())} disabled={send.isPending}>
            <RotateCcw className="size-3.5" aria-hidden /> New conversation
          </Button>
        </header>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4" aria-live="polite">
          {conv.messages.length === 0 && (
            <div className="m-auto max-w-sm text-center text-sm text-muted">
              <p className="font-medium text-fg">How can we help?</p>
              <p className="mt-1">For example: “The receipt printer at counter 2 shows Offline since lunch.” Include the asset ID from the sticker if you have it.</p>
            </div>
          )}
          {conv.messages.map((m) => (
            <div key={m.id} className={cx("flex", m.role === "user" ? "justify-end" : "justify-start")}>
              <div
                className={cx(
                  "max-w-[min(42rem,100%)] rounded-lg px-4 py-3",
                  m.role === "user" ? "bg-strong text-on-strong" : "w-full border border-border bg-bg",
                )}
              >
                {m.role === "user" ? (
                  <p className="whitespace-pre-wrap break-words text-sm">{m.text}</p>
                ) : (
                  <AssistantMessage msg={m} sessionId={conv.sessionId} onUpdate={update(m.id)} />
                )}
              </div>
            </div>
          ))}
          {send.isPending && <Spinner label="Agent working: triage → enrich → retrieve → route → resolve → guard…" />}
          <div ref={endRef} />
        </div>

        <form
          className="flex items-end gap-2 border-t border-border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit(draft);
          }}
        >
          <label htmlFor="chat-input" className="sr-only">Message</label>
          <textarea
            id="chat-input"
            rows={2}
            value={draft}
            maxLength={8000}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKey}
            placeholder={conv.pendingText ? "Answer the questions above…" : "e.g. The receipt printer at counter 2 is offline"}
            className="min-h-[2.75rem] flex-1 resize-y rounded-md border border-border bg-surface px-3 py-2 text-sm placeholder:text-faint focus:border-strong focus:outline-none"
          />
          <Button type="submit" variant="primary" disabled={!draft.trim()} loading={send.isPending} aria-label="Send">
            <Send className="size-4" aria-hidden />
          </Button>
        </form>
      </section>

      <aside className="flex flex-col gap-4">
        <Card title="Ticket details (optional)">
          <div className="flex flex-col gap-3">
            <Field label="Store ID">{(id) => <Input id={id} value={storeId} onChange={(e) => setStoreId(e.target.value)} placeholder="SW-0019" maxLength={20} />}</Field>
            <Field label="Asset ID">{(id) => <Input id={id} value={assetId} onChange={(e) => setAssetId(e.target.value)} placeholder="PRN-0019-P2" maxLength={30} />}</Field>
            <Field label="Your name" hint="Masked in logs and traces.">{(id) => <Input id={id} value={requester} onChange={(e) => setRequester(e.target.value)} maxLength={80} />}</Field>
          </div>
        </Card>
        {role === "agent" && (
          <Card title={<span className="inline-flex items-center gap-2"><Sparkles className="size-4" aria-hidden />Test messages</span>}>
            {examples.isLoading && <Spinner />}
            <ErrorNotice error={examples.error} title="Could not load test messages" />
            <ul className="flex max-h-[28rem] flex-col gap-1 overflow-y-auto">
              {(examples.data ?? []).map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    disabled={send.isPending}
                    onClick={() => submit(t.message)}
                    title={`Expected: ${t.expect}`}
                    className="w-full rounded-md px-2 py-1.5 text-left text-xs hover:bg-subtle disabled:opacity-50"
                  >
                    <span className="font-mono text-faint">{t.id}</span> <span className="text-fg">{t.feature}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </aside>
    </div>
  );
}

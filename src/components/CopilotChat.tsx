"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";

type Citation = { type: string; id: string; label: string };
type Msg = {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  actions?: { label: string; href: string }[];
};

const PROMPTS = [
  "Who owes me money?",
  "What are my biggest expenses this month?",
  "Draft reminders for overdue invoices",
  "What documents need review?",
  "How much GST should I set aside?",
];

export function CopilotChat({ history }: { history: Msg[] }) {
  const [messages, setMessages] = useState<Msg[]>(history);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function ask(question: string) {
    if (!question.trim() || busy) return;
    setBusy(true);
    setInput("");
    setMessages((m) => [...m, { role: "user", content: question }]);
    try {
      const res = await fetch("/api/copilot/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      setMessages((m) => [
        ...m,
        res.ok
          ? { role: "assistant", content: data.answer, citations: data.citations, actions: data.suggestedActions }
          : { role: "assistant", content: data.error ?? "Something went wrong." },
      ]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Network error — please try again." }]);
    }
    setBusy(false);
  }

  return (
    <div className="lp-panel flex flex-col h-[calc(100vh-180px)] min-h-[420px]">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <p className="lp-console-text" style={{ color: "var(--panel-ink-muted)" }}>
            Ask about your money. Answers come from your approved records only —
            every number cites its source.
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i}>
            {m.role === "user" ? (
              <p className="lp-console-text" style={{ color: "var(--syntax-string)" }}>
                <span style={{ color: "var(--panel-ink-faint)" }}>you → </span>{m.content}
              </p>
            ) : (
              <div className="border-l-2 pl-3" style={{ borderColor: "var(--accent-sage)" }}>
                <p className="text-[13.5px] whitespace-pre-wrap" style={{ color: "var(--panel-ink)" }}>{m.content}</p>
                {m.citations && m.citations.length > 0 && (
                  <p className="lp-console-text mt-2" style={{ color: "var(--panel-ink-faint)" }}>
                    sources: {m.citations.slice(0, 6).map((c) => `${c.type}:${c.id.slice(-6)}`).join(" · ")}
                    {m.citations.length > 6 ? ` · +${m.citations.length - 6} more` : ""}
                  </p>
                )}
                {m.actions && (
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {m.actions.map((a) => (
                      <Link key={a.href + a.label} href={a.href} className="lp-btn lp-btn-sm"
                        style={{ background: "var(--panel-1)", color: "var(--accent-sage)", border: "1px solid var(--panel-2)" }}>
                        {a.label} →
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        {busy && <p className="lp-console-text" style={{ color: "var(--panel-ink-faint)" }}>querying records…</p>}
        <div ref={endRef} />
      </div>

      <div className="border-t p-3 space-y-2" style={{ borderColor: "var(--panel-2)" }}>
        <div className="flex gap-1.5 flex-wrap">
          {PROMPTS.map((p) => (
            <button key={p} onClick={() => ask(p)} disabled={busy}
              className="lp-console-text px-2 py-1 rounded-[2px] cursor-pointer"
              style={{ background: "var(--panel-1)", color: "var(--panel-ink-muted)", border: "1px solid var(--panel-2)" }}>
              {p}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your money…"
            className="flex-1 rounded-[2px] px-3 py-2 text-[13.5px] outline-none"
            style={{ background: "var(--panel-1)", color: "var(--panel-ink)", border: "1px solid var(--panel-2)" }}
          />
          <button className="lp-btn" disabled={busy} style={{ background: "var(--accent-sage)", color: "var(--panel-0)" }}>
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}

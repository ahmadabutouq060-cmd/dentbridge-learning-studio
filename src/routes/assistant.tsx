import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Send, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { PageHeading } from "@/components/clinical-shell";
import { RolePage, privateHead } from "@/components/role-ui";
import { askStudyAssistant } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/assistant")({ component: Page, head: privateHead("AI study assistant", "Ask about dental concepts, examinations and clinical reasoning. It never reveals case answers.") });

type Turn = { role: "user" | "assistant"; content: string };

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("AI study assistant", "مساعد الدراسة الذكي")}>
      <PageHeading eyebrow={tr("STUDY SUPPORT", "دعم الدراسة")} title={tr("AI study assistant", "مساعد الدراسة الذكي")} description={tr("Ask about concepts, examination techniques and how to reason clinically. It has no access to case answers and will not give them. For learning only, not for treating real patients.", "اسأل عن المفاهيم وتقنيات الفحص وطريقة التفكير السريري. لا يصل إلى إجابات الحالات ولن يعطيها. للتعلّم فقط، وليس لعلاج مرضى حقيقيين.")} />
      <Chat />
    </RolePage>
  );
}

function Chat() {
  const { tr } = useI18n();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const ask = useServerFn(askStudyAssistant);
  const m = useMutation({
    mutationFn: (messages: Turn[]) => ask({ data: { messages: messages.slice(-20) } }),
    onSuccess: (r) => {
      if (r.ok) setTurns((t) => [...t, { role: "assistant", content: r.reply }]);
      else setError(r.error);
    },
    onError: (e: Error) => setError(e.message),
  });
  const send = (e: FormEvent) => {
    e.preventDefault();
    const q = text.trim();
    if (!q || m.isPending) return;
    const next = [...turns, { role: "user" as const, content: q }];
    setTurns(next);
    setText("");
    setError("");
    m.mutate(next);
  };
  const ideas = [tr("How do I tell reversible from irreversible pulpitis?", "كيف أفرّق بين التهاب اللب العكوس وغير العكوس؟"), tr("What does percussion tenderness suggest?", "ماذا يعني الألم عند القرع؟"), tr("Give me a structure for taking a pain history.", "أعطني بنية لأخذ تاريخ الألم.")];
  return (
    <div className="card mx-auto max-w-3xl">
      <div className="grid gap-4" aria-live="polite">
        {!turns.length && (
          <div className="text-center">
            <span className="round-icon">
              <Sparkles />
            </span>
            <p className="muted text-sm">{tr("Try one of these:", "جرّب أحد هذه الأسئلة:")}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {ideas.map((i) => (
                <button key={i} className="outlined-button !whitespace-normal text-start" onClick={() => setText(i)}>
                  {i}
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-4 py-3 text-sm ${t.role === "user" ? "ms-auto bg-primary text-primary-foreground" : "bg-accent"}`} dir="auto">
            {t.content}
          </div>
        ))}
        {m.isPending && (
          <div className="loading-state !justify-start !p-0" role="status">
            <span className="spinner" />
            {tr("Thinking…", "يفكّر…")}
          </div>
        )}
        {error && (
          <div role="alert" className="error-message">
            {error}
          </div>
        )}
      </div>
      <form onSubmit={send} className="mt-5 flex items-end gap-2 border-t border-border pt-4">
        <div className="field flex-1">
          <label htmlFor="ask" className="sr-only">
            {tr("Your question", "سؤالك")}
          </label>
          <textarea id="ask" rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} placeholder={tr("Ask a study question…", "اطرح سؤالًا دراسيًا…")} dir="auto" />
        </div>
        <button className="primary-button" disabled={m.isPending || !text.trim()} aria-label={tr("Send", "إرسال")}>
          <Send size={16} className="flip-rtl" />
        </button>
      </form>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PublicPage } from "@/components/public-page";
import { useI18n } from "@/lib/i18n";
import { meta } from "@/lib/clinical";

export const Route = createFileRoute("/demo")({
  component: Demo,
  head: () => meta("Interactive tour", "Try the DENTBRIDGE learning workflow without an account."),
});
function Demo() {
  const { tr } = useI18n();
  const [covered, setCovered] = useState<string[]>([]);
  const [messages, setMessages] = useState<{ question: string; answer: string }[]>([]);
  const [exam, setExam] = useState(false);
  const [reasoning, setReasoning] = useState("");
  const [report, setReport] = useState(false);
  const topics = [
    {
      id: "identity",
      q: tr("What is your name and age?", "ما اسمك وعمرك؟"),
      a: tr("My name is Noor. I am 23.", "اسمي نور وعمري 23 سنة."),
    },
    {
      id: "complaint",
      q: tr("What brought you in today?", "ما الذي أتى بك اليوم؟"),
      a: tr("I am here for a fictional training appointment.", "حضرت لموعد تدريبي خيالي."),
    },
    {
      id: "medical",
      q: tr("Do you have any medical conditions?", "هل لديك أمراض سابقة؟"),
      a: tr(
        "My medical history has not been entered in this example. That is not the same as having no conditions.",
        "لم يُدخل تاريخي الطبي في هذا المثال، وهذا لا يعني عدم وجود أمراض.",
      ),
    },
    {
      id: "allergy",
      q: tr("Do you have medicine allergies?", "هل لديك حساسية من الأدوية؟"),
      a: tr(
        "This information is not provided in this example. It should be checked rather than guessed.",
        "هذه المعلومة غير مرفقة بالمثال. ينبغي التحقق منها بدل تخمينها.",
      ),
    },
  ];
  return (
    <PublicPage
      title={tr("Try the learning journey", "جرّب رحلة التعلّم")}
      description={tr(
        "A short scripted tour: no account, no AI call and no saved academic grade. The signed-in platform uses case facts and its AI services.",
        "جولة قصيرة بإجابات مسجلة: دون حساب أو استدعاء AI أو درجة أكاديمية محفوظة. تستخدم المنصة بعد الدخول حقائق الحالات وخدمات الذكاء الاصطناعي.",
      )}
    >
      <div className="flex flex-wrap gap-3 text-sm" aria-label={tr("Tour steps", "خطوات الجولة")}>
        {[
          tr("1. Interview", "1. المقابلة"),
          tr("2. Examination", "2. الفحص"),
          tr("3. Reason and review", "3. الاستدلال والمراجعة"),
        ].map((s) => (
          <span className="status-badge neutral" key={s}>
            {s}
          </span>
        ))}
      </div>
      {!report ? (
        <>
          <section className="card">
            <h2 className="card-title">{tr("Noor · fictional patient", "نور · مريضة خيالية")}</h2>
            <div className="my-5 grid gap-3" aria-live="polite">
              {messages.length ? (
                messages.map((m, i) => (
                  <div key={i}>
                    <p className="message user">{m.question}</p>
                    <p className="message mt-2">{m.answer}</p>
                  </div>
                ))
              ) : (
                <p className="muted text-sm">
                  {tr(
                    "Start by asking a question. Unknown information stays unknown.",
                    "ابدأ بسؤال. المعلومات غير المتاحة تبقى غير معروفة.",
                  )}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {topics.map((t) => (
                <button
                  key={t.id}
                  className="outlined-button !whitespace-normal text-start"
                  disabled={covered.includes(t.id)}
                  onClick={() => {
                    setCovered((c) => [...c, t.id]);
                    setMessages((m) => [...m, { question: t.q, answer: t.a }]);
                  }}
                >
                  {t.q}
                </button>
              ))}
            </div>
          </section>
          <section className="card">
            <h2 className="card-title">
              {tr("Request and interpret evidence", "اطلب الدليل ثم فسّره")}
            </h2>
            <p className="muted my-3 text-sm">
              {tr(
                "The full platform records each examination and shows only the result entered by the doctor. A decorative image is never a radiograph.",
                "تسجّل المنصة الكاملة كل فحص وتعرض النتيجة التي أدخلها الطبيب فقط. الصورة الزخرفية ليست صورة شعاعية.",
              )}
            </p>
            <button className="outlined-button" disabled={exam} onClick={() => setExam(true)}>
              {exam
                ? tr("Request recorded in this tour", "سُجل الطلب في الجولة")
                : tr("Try requesting an examination", "جرّب طلب فحص")}
            </button>
            {exam && (
              <p className="info-banner">
                {tr(
                  "No diagnostic result is supplied in this workflow example. In a real learning case, interpret only the approved result actually shown.",
                  "لم تُرفق نتيجة تشخيصية في مثال الجولة. في الحالة التعليمية، فسّر النتيجة المعتمدة المعروضة فعلًا فقط.",
                )}
              </p>
            )}
          </section>
          <section className="card">
            <label className="field block">
              <span>
                {tr(
                  "What information is missing before making a decision?",
                  "ما المعلومات الناقصة قبل اتخاذ قرار؟",
                )}
              </span>
              <textarea
                value={reasoning}
                maxLength={2000}
                rows={4}
                onChange={(e) => setReasoning(e.target.value)}
              />
            </label>
            <button
              className="primary-button mt-4"
              disabled={!covered.length || !reasoning.trim()}
              onClick={() => setReport(true)}
            >
              {tr("Review the tour", "مراجعة الجولة")}
            </button>
          </section>
        </>
      ) : (
        <section className="card">
          <h2 className="card-title">{tr("Reflect, then improve", "راجع أداءك ثم تطوّر")}</h2>
          <p className="mt-3">
            {tr(
              `You explored ${covered.length} of 4 topics and ${exam ? "tried" : "did not try"} an examination request.`,
              `استكشفت ${covered.length} من 4 مواضيع، و${exam ? "جرّبت" : "لم تجرّب"} طلب فحص.`,
            )}
          </p>
          <p className="muted mt-3 text-sm">
            {tr(
              "A clinical assessment must judge what you actually said and did, show its evidence, and leave missing facts unknown. This tour does not judge medical correctness.",
              "يجب أن يقيّم التقييم السريري ما قلته وفعلته فعلًا، ويعرض الدليل، ويترك المعلومة الناقصة غير معروفة. لا تحكم هذه الجولة على صحة قرارات طبية.",
            )}
          </p>
          <blockquote
            className="mt-4 whitespace-pre-wrap border-s-2 border-primary ps-4"
            dir="auto"
          >
            {reasoning}
          </blockquote>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/login" className="primary-button">
              {tr("Start a saved learning case", "ابدأ حالة تعليمية محفوظة")}
            </Link>
            <button
              className="outlined-button"
              onClick={() => {
                setCovered([]);
                setMessages([]);
                setExam(false);
                setReasoning("");
                setReport(false);
              }}
            >
              {tr("Repeat the tour", "إعادة الجولة")}
            </button>
          </div>
        </section>
      )}
    </PublicPage>
  );
}

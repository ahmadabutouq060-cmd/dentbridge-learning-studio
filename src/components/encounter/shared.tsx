import type { getEncounter } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export type EncounterView = Awaited<ReturnType<typeof getEncounter>>;

export function timeOf(iso: string, lang: string) {
  return new Date(iso).toLocaleTimeString(lang === "ar" ? "ar" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function Transcript({ view }: { view: EncounterView }) {
  const { tr, lang } = useI18n();
  if (!view.messages.length)
    return <p className="muted text-sm">{tr("No questions were asked.", "لم تُطرح أي أسئلة.")}</p>;
  return (
    <div className="flex flex-col gap-3" dir={view.encounter.language === "ar" ? "rtl" : "ltr"}>
      {view.messages.map((m) => (
        <div key={m.id} className={`message ${m.role === "user" ? "user" : ""}`}>
          <div className="message-label">
            {m.role === "user" ? tr("Student", "الطالب") : view.patient.name} ·{" "}
            {timeOf(m.created_at, lang)}
          </div>
          {m.content}
        </div>
      ))}
    </div>
  );
}

export function ExamResults({ view }: { view: EncounterView }) {
  const { tr } = useI18n();
  const ar = view.encounter.language === "ar";
  const done = view.actions.filter((a) => a.available);
  if (!done.length)
    return (
      <p className="muted text-sm">{tr("No examinations were requested.", "لم يُطلب أي فحص.")}</p>
    );
  return (
    <div className="grid gap-3">
      {done.map((a) => {
        const name = view.examCatalog.find((e) => e.id === a.examination);
        return (
          <div key={a.id} className="exam-result !mt-0 !text-sm">
            <strong className="!text-sm">{name ? (ar ? name.ar : name.en) : a.description}</strong>
            {(ar && a.result_ar) || a.result}
            {a.examination === "radiograph" && (
              <p className="muted mt-2 text-xs">
                {a.image
                  ? tr(
                      "Educational image supplied by the doctor; not for real patient diagnosis.",
                      "صورة تعليمية قدّمها الطبيب؛ ليست لتشخيص مرضى حقيقيين.",
                    )
                  : tr(
                      "Written report only: no radiographic image was supplied. Image-reading skill is not assessed here.",
                      "تقرير نصي فقط: لم تُرفق صورة شعاعية. لا يقيس هذا الجزء مهارة قراءة الصور.",
                    )}
              </p>
            )}
            {a.image && (
              <figure className="mt-3">
                <img
                  src={a.image}
                  alt={a.description}
                  loading="lazy"
                  className="max-h-72 rounded-md border border-border"
                />
                <figcaption className="muted mt-1 text-xs">
                  {tr(
                    "Doctor-provided image for this approved examination.",
                    "صورة قدّمها الطبيب لهذا الفحص المعتمد.",
                  )}
                </figcaption>
              </figure>
            )}
            {a.note && (
              <p className="muted mt-2 text-xs">
                {tr("Your note:", "ملاحظتك:")} {a.note}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

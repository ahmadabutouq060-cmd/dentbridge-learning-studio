import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PublicPage } from "@/components/public-page";
import { useI18n } from "@/lib/i18n";
import { meta } from "@/lib/clinical";

export const Route = createFileRoute("/support")({
  component: Support,
  head: () =>
    meta(
      "Help and feedback",
      "Report an issue, understand sign-in and get help with learning records.",
    ),
});
function Support() {
  const { tr } = useI18n();
  const [details, setDetails] = useState("");
  const support = import.meta.env["VITE_SUPPORT_EMAIL"] as string | undefined;
  const address = support && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(support) ? support : null;
  return (
    <PublicPage
      title={tr("Help and feedback", "المساعدة والملاحظات")}
      description={tr(
        "For access and course questions, start with your university administrator or supervising doctor.",
        "لمشكلات الوصول وأسئلة المقرر، ابدأ بمسؤول الجامعة أو الطبيب المشرف.",
      )}
    >
      <section className="card">
        <h2 className="card-title">{tr("Sign-in and saved work", "الدخول والعمل المحفوظ")}</h2>
        <p className="mt-3 text-sm leading-7">
          {tr(
            "Check your email spelling, verify your account and use password reset when needed. A sign-in failure does not prove that an account exists or is missing. If an assessment fails, your final answer may already be saved: reopen the attempt and use Run the assessment instead of creating a duplicate.",
            "تحقّق من كتابة البريد وتفعيل الحساب، واستخدم استعادة كلمة المرور عند الحاجة. فشل الدخول لا يثبت وجود الحساب أو غيابه. إذا تعثّر التقييم فقد تكون الإجابة النهائية محفوظة: افتح المحاولة وأعد تشغيل التقييم بدل إنشاء نسخة مكررة.",
          )}
        </p>
      </section>
      <section className="card">
        <h2 className="card-title">
          {tr("Report an AI or grading issue", "الإبلاغ عن خطأ في الـAI أو التقييم")}
        </h2>
        <p className="muted mt-2 text-sm">
          {tr(
            "Include the attempt ID, what you asked, what appeared and what you expected. Remove personal information and never include a password. Downloading this report does not send it.",
            "اذكر معرّف المحاولة والسؤال والنتيجة والمتوقع، واحذف المعلومات الشخصية ولا تُدرج كلمة مرور. تنزيل هذا البلاغ لا يرسله.",
          )}
        </p>
        <label className="field mt-4 block">
          <span>{tr("Issue details", "تفاصيل المشكلة")}</span>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={4000}
            rows={6}
          />
        </label>
        <div className="mt-4 flex flex-wrap gap-4">
          <button
            className="primary-button"
            disabled={!details.trim()}
            onClick={() => {
              const url = URL.createObjectURL(
                new Blob([`DENTBRIDGE feedback\n${new Date().toISOString()}\n\n${details}`], {
                  type: "text/plain;charset=utf-8",
                }),
              );
              const a = document.createElement("a");
              a.href = url;
              a.download = "DENTBRIDGE-feedback.txt";
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            {tr("Download issue report", "تنزيل بلاغ المشكلة")}
          </button>
          {address && (
            <a className="outlined-button" href={`mailto:${address}`}>
              {tr("Contact support", "التواصل مع الدعم")}
            </a>
          )}
        </div>
        {!address && (
          <p className="muted mt-4 text-sm">
            {tr(
              "A direct support address has not been configured for this version. Share the downloaded report with your university administrator or project team.",
              "لم تُضبط وسيلة دعم مباشرة لهذه النسخة. شارك البلاغ المنزّل مع مسؤول جامعتك أو فريق المشروع.",
            )}
          </p>
        )}
      </section>
    </PublicPage>
  );
}

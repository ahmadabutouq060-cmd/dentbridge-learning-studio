import { createFileRoute } from "@tanstack/react-router";
import { PublicPage } from "@/components/public-page";
import { useI18n } from "@/lib/i18n";
import { meta } from "@/lib/clinical";

export const Route = createFileRoute("/terms")({
  component: Terms,
  head: () => meta("Learning boundaries", "Educational use and limits of DENTBRIDGE simulations."),
});
function Terms() {
  const { tr } = useI18n();
  const points = [
    tr(
      "Train with fictional cases. DENTBRIDGE does not diagnose or treat real patients, and its case score does not certify clinical competence.",
      "تدرّب على حالات خيالية. لا تشخّص DENTBRIDGE المرضى الحقيقيين ولا تعالجهم، ولا تُعد درجة الحالة شهادة بالكفاءة السريرية.",
    ),
    tr(
      "AI can misunderstand or be wrong. Verify learning claims using your course references and supervisor. Official cases require a doctor's review; drafts remain unverified.",
      "قد يسيء الذكاء الاصطناعي الفهم أو يخطئ. تحقّق من المعلومات عبر مراجع المقرر والمشرف. تتطلب الحالات الرسمية مراجعة الطبيب؛ وتبقى المسودات غير معتمدة.",
    ),
    tr(
      "A written radiographic description is different from an image. The platform labels which evidence was actually supplied; never claim to have interpreted an unavailable image.",
      "يختلف الوصف الشعاعي النصي عن الصورة. توضّح المنصة الدليل الذي أُرفق فعلًا؛ ولا تنسب تفسيرًا إلى صورة غير متاحة.",
    ),
    tr(
      "Use only materials you are allowed to upload. Keep patient identities, private clinical records and other people's account details out of conversations and attachments.",
      "استخدم مواد تملك إذن رفعها. لا تضع هويات المرضى أو السجلات السريرية الخاصة أو بيانات حسابات الآخرين في المحادثات والمرفقات.",
    ),
    tr(
      "Academic grading, accommodations, appeals and any institutional credit are governed by your course and university, not by an AI score alone.",
      "تخضع الدرجات الأكاديمية والتسهيلات والاعتراضات واعتماد الأنشطة لسياسة المقرر والجامعة، ولا تُحسم بدرجة ذكاء اصطناعي وحدها.",
    ),
  ];
  return (
    <PublicPage
      title={tr("Learn with clear boundaries", "تعلّم ضمن حدود واضحة")}
      description={tr(
        "What to expect from an educational simulation and how to use its feedback responsibly.",
        "ما تقدّمه المحاكاة التعليمية وكيف تستفيد من ملاحظاتها.",
      )}
    >
      <section className="card">
        <ul className="list-disc space-y-5 ps-5 text-sm leading-7">
          {points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>
    </PublicPage>
  );
}

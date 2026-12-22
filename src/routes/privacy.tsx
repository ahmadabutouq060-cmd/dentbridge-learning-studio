import { createFileRoute } from "@tanstack/react-router";
import { PublicPage } from "@/components/public-page";
import { useI18n } from "@/lib/i18n";
import { meta } from "@/lib/clinical";

export const Route = createFileRoute("/privacy")({
  component: Privacy,
  head: () => meta("Privacy", "How learning data and educational files are used in DENTBRIDGE."),
});
function Privacy() {
  const { tr } = useI18n();
  const items = [
    [
      tr("Learning records", "سجلات التعلّم"),
      tr(
        "Your account, fictional patient conversations, examination requests, notes, submissions and grades are used to run the learning experience. Doctors and administrators see records according to their assigned roles and university access.",
        "تُستخدم بيانات الحساب ومحادثات المرضى الافتراضيين وطلبات الفحوص والملاحظات والإجابات والدرجات لتشغيل تجربة التعلّم. يطّلع الأطباء والمديرون على السجلات وفق أدوارهم والوصول المخصص لهم داخل الجامعة.",
      ),
    ],
    [
      tr("AI processing and attachments", "معالجة الذكاء الاصطناعي والمرفقات"),
      tr(
        "Questions, relevant conversation context and any educational attachments you select are sent to the configured Lovable AI service. Private attachments are stored in the configured cloud storage. Upload only fictional or de-identified material you have permission to use. Do not upload identifiable patient records.",
        "تُرسل الأسئلة وسياق المحادثة ذي الصلة والمرفقات التعليمية المختارة إلى خدمة Lovable AI المهيأة. تُحفظ المرفقات الخاصة في التخزين السحابي المهيأ. ارفع مواد خيالية أو منزوعة الهوية تملك إذن استخدامها؛ ولا ترفع سجلات مرضى يمكن التعرف عليهم.",
      ),
    ],
    [
      tr("Browser storage", "حفظ المتصفح"),
      tr(
        "The interface remembers your language. Study chat text and attachment references are kept separately for your account in this browser tab's session storage so that a reload can restore them. Export a conversation if you want to keep it beyond the browser session. This is separate from server-saved clinical attempts.",
        "تتذكر الواجهة لغتك. يُحفظ نص محادثة المساعد ومراجع مرفقاتها لحسابك بشكل منفصل في تخزين جلسة هذا التبويب لاستعادتها بعد التحديث. صدّر المحادثة للاحتفاظ بها بعد انتهاء الجلسة. وهذا منفصل عن المحاولات السريرية المحفوظة في الخادم.",
      ),
    ],
    [
      tr("Access, correction and deletion", "الوصول والتصحيح والحذف"),
      tr(
        "Use your profile and learning history to inspect available records. Contact your university administrator or the platform operator to request correction, export or deletion of records that you cannot manage yourself. The operator must confirm its retention schedule and support contact before institutional rollout; this page does not promise a deletion deadline.",
        "استخدم الملف الشخصي وسجل المحاولات لمراجعة السجلات المتاحة. تواصل مع مسؤول جامعتك أو مشغل المنصة لطلب تصحيح أو تصدير أو حذف السجلات التي لا تستطيع إدارتها بنفسك. على المشغل تحديد مدة الاحتفاظ ووسيلة الدعم قبل الإطلاق المؤسسي؛ لا تعد هذه الصفحة بمهلة حذف محددة.",
      ),
    ],
  ];
  return (
    <PublicPage
      title={tr("Your data in DENTBRIDGE", "بياناتك في DENTBRIDGE")}
      description={tr(
        "A practical explanation of this version's data flows. Never enter real identifiable patient information.",
        "توضيح عملي لاستخدام البيانات في هذه النسخة. لا تُدخل معلومات مرضى حقيقيين يمكن التعرف عليهم.",
      )}
    >
      {items.map(([title, text]) => (
        <section className="card" key={title}>
          <h2 className="card-title">{title}</h2>
          <p className="mt-3 text-sm leading-7">{text}</p>
        </section>
      ))}
    </PublicPage>
  );
}

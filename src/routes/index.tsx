import { homeFor } from "@/lib/clinical";
import { SiteLinks } from "@/components/site-links";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ClipboardCheck,
  FileCheck2,
  History,
  Languages,
  MessageSquare,
  Mic,
  ScanLine,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { LanguageToggle } from "@/components/clinical-shell";
import { useClinicalAuth } from "@/hooks/use-clinical-auth";
import { useI18n } from "@/lib/i18n";
import omarAsset from "@/assets/patient-omar.webp.asset.json";
const omar = omarAsset.url;
import fatimaAsset from "@/assets/patient-fatima.webp.asset.json";
const fatima = fatimaAsset.url;
import yousefAsset from "@/assets/patient-yousef.webp.asset.json";
const yousef = yousefAsset.url;
import { landingVisuals } from "@/lib/visuals";

const title = "DENTBRIDGE — AI virtual patients for dental education";
const description =
  "Interview AI virtual dental patients in English or Arabic, request examinations, diagnose, plan treatment and get rubric-based feedback approved by your doctors.";
export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: landingVisuals.hero },
      { name: "twitter:image", content: landingVisuals.hero },
    ],
  }),
});

function Landing() {
  const { tr } = useI18n();
  const { user, account } = useClinicalAuth();
  const cta = user
    ? ({
        to: account ? homeFor(account.roles) : "/dashboard",
        label: tr("Open my dashboard", "فتح لوحتي"),
      } as const)
    : ({ to: "/login", label: tr("Start practising", "ابدأ التدريب") } as const);
  const steps = [
    {
      n: "01",
      icon: MessageSquare,
      t: tr("Learn", "تعلّم"),
      d: tr(
        "Meet a patient with a real story, personality and worries. Ask your own questions, by text or voice.",
        "قابل مريضًا له قصة وشخصية ومخاوف حقيقية. اطرح أسئلتك كتابةً أو بصوتك.",
      ),
    },
    {
      n: "02",
      icon: ScanLine,
      t: tr("Practice", "تدرّب"),
      d: tr(
        "Request the examinations you think are needed and read the findings your doctors defined.",
        "اطلب الفحوص التي تراها لازمة واقرأ النتائج التي حدّدها أطباؤك.",
      ),
    },
    {
      n: "03",
      icon: Stethoscope,
      t: tr("Diagnose", "شخّص"),
      d: tr(
        "Commit to a diagnosis, differentials and a treatment plan, in your own words.",
        "التزم بتشخيص وتشاخيص تفريقية وخطة علاج بكلماتك.",
      ),
    },
    {
      n: "04",
      icon: ClipboardCheck,
      t: tr("Improve", "تطوّر"),
      d: tr(
        "Get a score out of 100 against the case rubric, see what you missed and try again.",
        "احصل على درجة من 100 وفق معايير الحالة، واعرف ما فاتك وحاول من جديد.",
      ),
    },
  ];
  const features = [
    {
      icon: ShieldCheck,
      t: tr("Patients that stay consistent", "مرضى ثابتون في إجاباتهم"),
      d: tr(
        "Every answer comes from the case's approved clinical facts. The patient never invents a symptom and never tells you the diagnosis.",
        "كل إجابة مصدرها الحقائق السريرية المعتمدة للحالة. المريض لا يختلق عَرَضًا ولا يخبرك بالتشخيص.",
      ),
    },
    {
      icon: Languages,
      t: tr("English and Arabic", "العربية والإنجليزية"),
      d: tr(
        "Interview in the language you will use in clinic, with full right-to-left support.",
        "أجرِ المقابلة باللغة التي ستستخدمها في العيادة، مع دعم كامل للكتابة من اليمين إلى اليسار.",
      ),
    },
    {
      icon: Mic,
      t: tr("Speak to your patient", "تحدّث إلى مريضك"),
      d: tr(
        "Dictate your questions and listen to the patient reply aloud.",
        "أملِ أسئلتك بصوتك واستمع إلى ردّ المريض.",
      ),
    },
    {
      icon: FileCheck2,
      t: tr("Doctor-approved cases", "حالات يعتمدها الأطباء"),
      d: tr(
        "Cases reach students only after a doctor reviews, approves and publishes them.",
        "لا تصل الحالات إلى الطلاب إلا بعد أن يراجعها الطبيب ويعتمدها وينشرها.",
      ),
    },
    {
      icon: ClipboardCheck,
      t: tr("Rubric-based assessment", "تقييم وفق معايير محدّدة"),
      d: tr(
        "Scores follow the case's own rubric, criterion by criterion, with the evidence shown.",
        "الدرجات تتبع معايير الحالة نفسها، بندًا بندًا، مع عرض الدليل.",
      ),
    },
    {
      icon: History,
      t: tr("Every attempt kept", "كل محاولة محفوظة"),
      d: tr(
        "Compare your first, latest and best attempts and watch your progress.",
        "قارن محاولتك الأولى والأخيرة والأفضل وتابع تقدّمك.",
      ),
    },
  ];
  return (
    <div className="min-h-screen bg-background">
      <header className="landing-header mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <div className="[&_.brand]:p-0">
          <Brand />
        </div>
        <div className="flex items-center gap-3">
          <LanguageToggle />
          <Link to={cta.to} className="primary-button">
            {user ? cta.label : tr("Sign in", "تسجيل الدخول")}
          </Link>
        </div>
      </header>

      <section className="landing-hero mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-8 lg:grid-cols-[1.1fr_1fr] lg:pt-12">
        <div>
          <span className="eyebrow text-primary">
            {tr(
              "AI VIRTUAL PATIENTS FOR DENTAL EDUCATION",
              "مرضى افتراضيون بالذكاء الاصطناعي لتعليم طب الأسنان",
            )}
          </span>
          <h1 className="mt-4 font-heading text-4xl font-bold leading-tight sm:text-5xl">
            {tr(
              "Take the history before you ever pick up a mirror.",
              "خُذ القصة المرضية قبل أن تمسك المرآة.",
            )}
          </h1>
          <p className="muted mt-5 max-w-xl text-base">
            {tr(
              "DENTBRIDGE puts you in the clinic with a simulated patient. Interview them, choose your examinations, commit to a diagnosis and a treatment plan, then see exactly how you did against your doctors' rubric.",
              "DENTBRIDGE يضعك في العيادة مع مريض افتراضي. حاوره، اختر فحوصك، التزم بتشخيص وخطة علاج، ثم شاهد أداءك بدقة وفق معايير أطبائك.",
            )}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <Link to={cta.to} className="primary-button">
              {cta.label}
              <ArrowRight size={16} className="flip-rtl" />
            </Link>
            <Link to="/demo" className="outlined-button">
              {tr("Try an interactive tour", "جرّب جولة تفاعلية")}
            </Link>
          </div>
        </div>
        <div className="card relative overflow-hidden p-0" style={{ background: "var(--hero)" }}>
          <img
            src={landingVisuals.hero}
            alt={tr(
              "Dental student using an AI virtual patient in a university simulation clinic",
              "طالبة طب أسنان تستخدم مريضًا افتراضيًا بالذكاء الاصطناعي في عيادة محاكاة جامعية",
            )}
            width={1440}
            height={960}
            fetchPriority="high"
            className="aspect-[3/2] w-full object-cover"
          />
          <div className="flex items-center gap-3 border-y border-border bg-card px-5 py-4">
            <img
              src={omar}
              alt={tr("Omar Hassan, a simulated patient", "عمر حسن، مريض افتراضي")}
              width={48}
              height={48}
              className="size-12 rounded-full object-cover"
            />
            <div className="min-w-0">
              <strong className="block text-sm">{tr("Omar Hassan, 42", "عمر حسن، 42 سنة")}</strong>
              <span className="muted text-xs">
                {tr("Anxious patient · Endodontics", "مريض قلِق · علاج اللب")}
              </span>
            </div>
            <span className="status-badge approved ms-auto">
              {tr("Interview in progress", "المقابلة جارية")}
            </span>
          </div>
          <div className="flex flex-col gap-3 p-5">
            <div className="message user">
              {tr(
                "Good morning, I'm a dental student. What brought you in today?",
                "صباح الخير، أنا طالب طب أسنان. ما الذي أتى بك اليوم؟",
              )}
            </div>
            <div className="message">
              {tr(
                "My lower right back tooth… it's been hurting for four days. Is this going to hurt, doctor?",
                "سنّي الخلفي السفلي على اليمين… يوجعني من أربعة أيام. رح يوجعني العلاج يا دكتور؟",
              )}
            </div>
            <div className="message user">
              {tr(
                "I'll be gentle and explain everything first. Does anything set the pain off?",
                "سأكون لطيفًا وأشرح لك كل شيء أولًا. هل يثير الألمَ شيء معيّن؟",
              )}
            </div>
            <div className="message">
              {tr(
                "Cold drinks. And it keeps hurting for about a minute after.",
                "المشروبات الباردة. ويبقى الوجع حوالي دقيقة بعدها.",
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 border-t border-border bg-card px-5 py-3 text-xs">
            <ScanLine size={15} className="text-primary" />
            <span className="muted">
              {tr(
                "Next: request a cold test, percussion, a radiograph…",
                "التالي: اطلب اختبار البرودة، القرع، صورة شعاعية…",
              )}
            </span>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <div key={s.n}>
              <div className="flex items-center gap-3">
                <span className="step-icon">
                  <s.icon size={20} />
                </span>
                <span className="eyebrow">{s.n}</span>
              </div>
              <h2 className="mt-4 font-heading text-xl font-semibold">{s.t}</h2>
              <p className="muted mt-2 text-sm">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="max-w-2xl">
          <span className="eyebrow text-primary">
            {tr("FROM SIMULATION TO SUPERVISED CARE", "من المحاكاة إلى الرعاية تحت الإشراف")}
          </span>
          <h2 className="mt-3 font-heading text-3xl font-bold">
            {tr(
              "A clearer bridge between the classroom and the clinic.",
              "جسر أوضح بين القاعة الدراسية والعيادة.",
            )}
          </h2>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <figure className="card overflow-hidden p-0">
            <img
              src={landingVisuals.student}
              alt={tr(
                "Dental student practising on a simulation manikin with an instructor",
                "طالب طب أسنان يتدرّب على مجسم محاكاة بإشراف مدرّس",
              )}
              loading="lazy"
              width={1440}
              height={960}
              className="aspect-[3/2] w-full object-cover"
            />
            <figcaption className="p-6">
              <h3 className="font-heading text-xl font-semibold">
                {tr("Practise before the real appointment", "تدرّب قبل الموعد الحقيقي")}
              </h3>
              <p className="muted mt-2 text-sm">
                {tr(
                  "Build a repeatable approach to history-taking and examination selection in a safe, structured simulation.",
                  "ابنِ أسلوبًا منهجيًا لأخذ القصة المرضية واختيار الفحوص في محاكاة آمنة ومنظمة.",
                )}
              </p>
            </figcaption>
          </figure>
          <figure className="card overflow-hidden p-0">
            <img
              src={landingVisuals.dentist}
              alt={tr(
                "Dentist explaining a tooth model to a cooperative patient",
                "طبيبة أسنان تشرح مجسم سن لمريض متعاون",
              )}
              loading="lazy"
              width={1440}
              height={960}
              className="aspect-[3/2] w-full object-cover"
            />
            <figcaption className="p-6">
              <h3 className="font-heading text-xl font-semibold">
                {tr("Keep clinical judgment human", "يبقى الحكم السريري بشريًا")}
              </h3>
              <p className="muted mt-2 text-sm">
                {tr(
                  "Doctors approve every case, examination result and scoring rubric, so the technology supports supervision rather than replacing it.",
                  "يعتمد الأطباء كل حالة ونتيجة فحص ومعيار تقييم، ليدعم الذكاء الاصطناعي الإشراف بدلًا من استبداله.",
                )}
              </p>
            </figcaption>
          </figure>
        </div>
        <p className="muted mt-4 text-xs">
          {tr(
            "Educational photography and illustrations generated for DENTBRIDGE; no real patient information is shown.",
            "صور ورسوم تعليمية مولّدة لمنصة DENTBRIDGE؛ لا تعرض معلومات لمرضى حقيقيين.",
          )}
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="font-heading text-3xl font-bold">
          {tr("Different patients, different conversations.", "مرضى مختلفون، وحوارات مختلفة.")}
        </h2>
        <p className="muted mt-3 max-w-2xl text-sm">
          {tr(
            "Personality shapes how a patient talks, never what is clinically true. An anxious adult, an older woman on several medicines and a frightened child each need a different approach.",
            "الشخصية تحدّد طريقة كلام المريض لا حقيقته السريرية. بالغ قلِق، وسيدة مسنّة تتناول عدة أدوية، وطفل خائف: كلٌّ يحتاج أسلوبًا مختلفًا.",
          )}
        </p>
        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          {[
            {
              img: omar,
              n: tr("Omar, 42", "عمر، 42"),
              p: tr("Anxious adult", "بالغ قلِق"),
              q: tr("“My tooth has been hurting for days.”", "«سنّي يوجعني من أيام.»"),
            },
            {
              img: fatima,
              n: tr("Fatima, 68", "فاطمة، 68"),
              p: tr("Elderly, several medicines", "مسنّة تتناول عدة أدوية"),
              q: tr(
                "“There's a pimple on my gum that comes and goes.”",
                "«في حبّة على لثتي بتروح وبترجع.»",
              ),
            },
            {
              img: yousef,
              n: tr("Yousef, 9", "يوسف، 9"),
              p: tr("Frightened child", "طفل خائف"),
              q: tr("“It hurts when I eat ice cream.”", "«بيوجعني لما آكل بوظة.»"),
            },
          ].map((p) => (
            <figure key={p.n} className="card overflow-hidden p-0">
              <img
                src={p.img}
                alt={p.n}
                loading="lazy"
                width={640}
                height={640}
                className="aspect-[4/3] w-full object-cover"
              />
              <figcaption className="p-5">
                <strong className="font-heading text-lg">{p.n}</strong>
                <span className="muted block text-xs">{p.p}</span>
                <p className="mt-3 text-sm">{p.q}</p>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="muted mt-4 text-xs">
          {tr(
            "Illustrative patient examples, not a list of currently available cases. Your university library shows the cases you can actually practise. Portraits are AI-generated and fictional.",
            "أمثلة توضيحية لمرضى، وليست قائمة الحالات المتاحة حاليًا. تعرض مكتبة جامعتك الحالات التي يمكنك التدرب عليها فعلًا. الصور مولّدة وخيالية.",
          )}
        </p>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="font-heading text-3xl font-bold">
            {tr("Built for clinical reliability", "مبنيّ على الموثوقية السريرية")}
          </h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.t} className="flex gap-4">
                <span className="step-icon">
                  <f.icon size={20} />
                </span>
                <div>
                  <h3 className="font-heading text-base font-semibold">{f.t}</h3>
                  <p className="muted mt-1 text-sm">{f.d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <div
          className="card flex flex-col items-start justify-between gap-6 p-8 md:flex-row md:items-center"
          style={{ background: "var(--hero)" }}
        >
          <div>
            <h2 className="font-heading text-2xl font-bold">
              {tr("For doctors and universities", "للأطباء والجامعات")}
            </h2>
            <p className="muted mt-2 max-w-2xl text-sm">
              {tr(
                "Write a case or start from an AI draft, define the patient's facts, examination results, hidden diagnosis and rubric, test the patient yourself, then approve and publish. Doctors are invited by their university administrator; no one can make themselves a doctor.",
                "اكتب حالة أو ابدأ من مسودة بالذكاء الاصطناعي، حدّد حقائق المريض ونتائج الفحوص والتشخيص المخفي ومعايير التقييم، جرّب المريض بنفسك ثم اعتمد وانشر. الأطباء يدعوهم مدير الجامعة، ولا يمكن لأحد أن يجعل نفسه طبيبًا.",
              )}
            </p>
          </div>
          <Link to={cta.to} className="primary-button shrink-0">
            {cta.label}
          </Link>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="muted mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-5 py-6 text-xs">
          <span>
            DENTBRIDGE · {tr("Learn. Practice. Diagnose. Improve.", "تعلّم. تدرّب. شخّص. تطوّر.")}
          </span>
          <SiteLinks />
          <span>
            {tr(
              "Educational simulation. Not for diagnosing or treating real patients.",
              "محاكاة تعليمية. ليست لتشخيص أو علاج مرضى حقيقيين.",
            )}
          </span>
        </div>
      </footer>
    </div>
  );
}

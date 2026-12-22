import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Lang } from "./clinical";

type I18n = {
  lang: Lang;
  dir: "ltr" | "rtl";
  setLang: (l: Lang) => void;
  tr: (en: string, ar: string) => string;
};
const Ctx = createContext<I18n>({ lang: "en", dir: "ltr", setLang: () => {}, tr: (en) => en });
const KEY = "dentbridge-lang";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    if (saved === "ar" || saved === "en") setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    window.localStorage.setItem(KEY, l);
  }, []);
  const value = useMemo<I18n>(
    () => ({
      lang,
      dir: lang === "ar" ? "rtl" : "ltr",
      setLang,
      tr: (en, ar) => (lang === "ar" ? ar : en),
    }),
    [lang, setLang],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useI18n() {
  return useContext(Ctx);
}

const STATUS_AR: Record<string, string> = {
  "AI Draft": "مسودة بالذكاء الاصطناعي",
  Draft: "مسودة",
  "Under Review": "قيد المراجعة",
  "Revision Required": "تحتاج تعديلًا",
  Approved: "معتمدة",
  Published: "منشورة",
  Active: "المقابلة جارية",
  Reasoning: "التفكير السريري",
  Completed: "مكتملة",
  "Pending Doctor Review": "بانتظار مراجعة الطبيب",
  "Doctor Reviewed": "راجعها الطبيب",
  Beginner: "مبتدئ",
  Intermediate: "متوسط",
  Advanced: "متقدم",
  Expert: "خبير",
  "Restorative Dentistry": "طب الأسنان الترميمي",
  Periodontology: "أمراض اللثة",
  Prosthodontics: "التعويضات السنية",
  "Oral Surgery": "جراحة الفم",
  "Pediatric Dentistry": "طب أسنان الأطفال",
  "Oral Medicine": "طب الفم",
  Orthodontics: "تقويم الأسنان",
  "Dental Emergencies": "طوارئ الأسنان",
  Guided: "تعلّم موجَّه",
  Independent: "محاكاة مستقلة",
  Exam: "وضع الامتحان",
  Learning: "محاكاة مستقلة",
  Assessment: "وضع الامتحان",
  "Routine consultation": "استشارة اعتيادية",
  Emergency: "حالة طارئة",
  Referral: "إحالة",
  "Review visit": "زيارة مراجعة",
  "Simulated / Educational": "محاكاة / تعليمية",
  Excellent: "ممتاز",
  Proficient: "متمكّن",
  Developing: "في تطوّر",
  "Needs improvement": "يحتاج تحسينًا",
  "Needs supervision": "يحتاج إشرافًا",
  Competent: "كفء",
  Endodontics: "علاج اللب",
};
const STATUS_EN: Record<string, string> = {
  Guided: "Guided learning",
  Independent: "Independent simulation",
  Exam: "Exam mode",
  Learning: "Independent simulation",
  Assessment: "Exam mode",
};
export function useLabel() {
  const { lang } = useI18n();
  return (value: string) =>
    lang === "ar" ? (STATUS_AR[value] ?? value) : (STATUS_EN[value] ?? value);
}

export const PERSONALITY_LABEL: Record<string, { en: string; ar: string }> = {
  anxious: { en: "Anxious patient", ar: "مريض قلِق" },
  calm: { en: "Calm, cooperative patient", ar: "مريض هادئ ومتعاون" },
  elderly: { en: "Elderly patient", ar: "مريض مسنّ" },
  child: { en: "Child patient", ar: "طفل" },
  difficult: { en: "Hard-to-communicate patient", ar: "مريض صعب التواصل" },
  limited_knowledge: { en: "Limited medical knowledge", ar: "معرفة طبية محدودة" },
  fearful: { en: "Afraid of dental treatment", ar: "يخاف علاج الأسنان" },
};

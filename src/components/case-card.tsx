import { Link } from "@tanstack/react-router";
import { ArrowRight, Clock3, UserRound } from "lucide-react";
import type { DashboardCase } from "@/hooks/use-dashboard";
import { PERSONALITY_LABEL, useI18n, useLabel } from "@/lib/i18n";
import { specialtyVisual } from "@/lib/visuals";

export function PatientAvatar({
  src,
  name,
  size = 56,
  speaking = false,
}: {
  src: string;
  name: string;
  size?: number;
  speaking?: boolean;
}) {
  return src ? (
    <img
      src={src}
      alt={name}
      width={size}
      height={size}
      loading="lazy"
      className={`shrink-0 rounded-full object-cover ${speaking ? "speaking-ring" : ""}`}
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-accent text-primary ${speaking ? "speaking-ring" : ""}`}
      style={{ width: size, height: size }}
      aria-label={name}
    >
      <UserRound size={size * 0.5} />
    </span>
  );
}

export function CaseCard({
  clinicalCase: c,
  best,
  attempts,
  badge,
}: {
  clinicalCase: DashboardCase;
  best?: number | null;
  attempts?: number;
  badge?: string | undefined;
}) {
  const { lang, tr } = useI18n();
  const label = useLabel();
  const ar = lang === "ar";
  const p = PERSONALITY_LABEL[c.patient.personality_type];
  const visual = specialtyVisual(c.specialty);
  return (
    <article className="card flex min-w-0 flex-col overflow-hidden p-0">
      <figure className="relative border-b border-border">
        <img
          src={visual.src}
          alt={ar ? visual.altAr : visual.alt}
          loading="lazy"
          width={1200}
          height={800}
          className="aspect-[3/2] w-full object-cover"
        />
        <figcaption className="absolute bottom-3 start-3 rounded-md bg-card/95 px-2.5 py-1 text-[10px] font-medium text-muted-foreground shadow-sm">
          {tr("Educational visual · not diagnostic evidence", "صورة تعليمية · ليست دليلًا تشخيصيًا")}
        </figcaption>
      </figure>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-center gap-4">
          <PatientAvatar src={c.patient.portrait} name={c.patient.name} size={64} />
          <div className="min-w-0">
            <span className="eyebrow">
              {label(c.specialty)} · {label(c.difficulty)}
              {c.topic ? ` · ${c.topic}` : ""}
            </span>
            <h3 className="mt-1 truncate font-heading text-lg font-semibold">
              {(ar && c.title_ar) || c.title}
            </h3>
            <p className="muted truncate text-xs">
              {(ar && c.patient.name_ar) || c.patient.name}, {c.patient.age} ·{" "}
              {p ? (ar ? p.ar : p.en) : ""}
            </p>
          </div>
        </div>
        {badge && (
          <span className="status-badge approved w-fit max-w-full !whitespace-normal">{badge}</span>
        )}
        <p className="muted line-clamp-3 text-sm">{(ar && c.summary_ar) || c.summary}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <span className="muted flex items-center gap-1.5 text-xs">
            <Clock3 size={14} />
            {tr(`About ${c.estimated_minutes} min`, `حوالي ${c.estimated_minutes} دقيقة`)}
            {attempts
              ? ` · ${tr(`${attempts} attempt${attempts > 1 ? "s" : ""}`, `${attempts} محاولة`)}`
              : ""}
            {best != null ? ` · ${tr("best", "الأفضل")} ${best}` : ""}
          </span>
          <Link to="/cases/$id" params={{ id: c.id }} className="text-button">
            {tr("Open case", "فتح الحالة")}
            <ArrowRight size={15} className="flip-rtl" />
          </Link>
        </div>
      </div>
    </article>
  );
}

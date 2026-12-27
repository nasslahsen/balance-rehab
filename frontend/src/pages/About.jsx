import { BarChart3, Calculator, ClipboardList, Cpu, FileText, Gamepad2, Radar, TrendingUp, UserRound, Webcam } from "lucide-react";

import balanceRehabLogo from "../assets/balancerehab-logo.png";
import { ClinicalCard } from "../components/clinical/ClinicalCard";
import { PageHeader } from "../components/clinical/PageHeader";
import { BoardViewer } from "./about/BoardViewer.jsx";
import { EXERCISE_IDS } from "./rehabilitation/exerciseCatalog.js";
import { ExercisePictogram } from "./rehabilitation/ExercisePictogram.jsx";
import { exerciseText } from "./rehabilitation/text.js";

const PART_ICONS = { webcam: Webcam, board: Radar, application: Cpu };
// One icon per workflow step, in the order of t.aboutPage.workflow.
const WORKFLOW_ICONS = [UserRound, ClipboardList, Radar, Calculator, BarChart3, FileText, Gamepad2, TrendingUp];

/**
 * What BalanceRehab is, for a visitor with half a minute: the board in 3D next to one paragraph,
 * then how a visit runs, what it measures, the exercises and the people behind it.
 */
export function AboutPage({ t }) {
  const c = t.aboutPage;
  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <img src={balanceRehabLogo} alt={c.logoAlt} className="h-14 w-14 rounded-xl bg-surface object-contain p-1.5" />
            {c.name}
          </span>
        }
        meta={c.platformTitle}
      />

      <div className="space-y-4 lg:space-y-6">
        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-6">
          <ClinicalCard className="overflow-hidden">
            <BoardViewer copy={c.boardViewer} className="h-[340px] sm:h-[420px] lg:h-full lg:min-h-[460px]" />
          </ClinicalCard>
          <ClinicalCard className="flex flex-col p-6">
            <p className="text-base leading-7 text-ink">{c.intro}</p>
            <ul className="mt-6 space-y-4">
              {Object.entries(c.parts).map(([id, [title, text]]) => {
                const Icon = PART_ICONS[id];
                return (
                  <li key={id} className="flex gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent-subtle text-accent-ink">
                      <Icon size={18} aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ink">{title}</span>
                      <span className="block text-sm leading-5 text-ink-2">{text}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="text-xs leading-5 text-ink-3 mt-6 border-t border-line-soft pt-4">{c.disclaimer}</p>
          </ClinicalCard>
        </section>

        <ClinicalCard className="p-5">
          <h2 className="text-lg font-bold tracking-tight text-ink">{c.workflowTitle}</h2>
          <ol className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4 xl:grid-cols-8">
            {c.workflow.map((label, index) => {
              const Icon = WORKFLOW_ICONS[index];
              return (
                <li key={label} className="relative flex flex-col items-center text-center">
                  {index > 0 ? <span className="absolute right-1/2 top-6 hidden h-px w-full bg-line xl:block" aria-hidden /> : null}
                  <span className="relative grid h-12 w-12 place-items-center rounded-full bg-accent-subtle text-accent-ink">
                    <Icon size={20} aria-hidden />
                    <span className="absolute -right-1 -top-1 grid h-[18px] w-[18px] place-items-center rounded-full bg-ink text-[11px] font-semibold text-white">{index + 1}</span>
                  </span>
                  <span className="mt-2 text-xs font-medium leading-4 text-ink">{label}</span>
                </li>
              );
            })}
          </ol>
        </ClinicalCard>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-6">
          <ClinicalCard className="p-5">
            <h2 className="text-lg font-bold tracking-tight text-ink">{c.indicatorsTitle}</h2>
            <p className="mt-4 text-xs font-semibold text-ink-3">{c.scoresTitle}</p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-3">
              {c.scores.map(([name, description]) => (
                <li key={name} className="rounded-lg bg-surface-muted p-3">
                  <p className="text-sm font-semibold text-ink">{name}</p>
                  <p className="mt-1 text-xs leading-4 text-ink-3">{description}</p>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-xs font-semibold text-ink-3">{c.measuresTitle}</p>
            <dl className="mt-1 divide-y divide-line-soft">
              {c.measures.map(([name, description]) => (
                <div key={name} className="grid gap-0.5 py-2 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
                  <dt className="text-sm font-medium text-ink">{name}</dt>
                  <dd className="text-xs leading-5 text-ink-3">{description}</dd>
                </div>
              ))}
            </dl>
          </ClinicalCard>

          <ClinicalCard className="flex flex-col p-5">
            <h2 className="text-lg font-bold tracking-tight text-ink">{c.exercisesTitle}</h2>
            <ul className="mt-4 grid flex-1 grid-cols-3 gap-2">
              {EXERCISE_IDS.map((id) => (
                <li key={id} className="flex flex-col items-center justify-center rounded-lg bg-surface-muted px-2 py-4 text-center">
                  <ExercisePictogram exerciseId={id} size={48} />
                  <p className="mt-2 text-xs font-semibold leading-4 text-ink">{exerciseText(t, id).title}</p>
                  <p className="mt-0.5 hidden text-[11px] leading-4 text-ink-3 sm:block">{exerciseText(t, id).primaryGoal}</p>
                </li>
              ))}
            </ul>
          </ClinicalCard>
        </section>

        <ClinicalCard className="p-5">
          <h2 className="text-lg font-bold tracking-tight text-ink">{c.teamTitle}</h2>
          <div className="mt-4 grid gap-6 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <People title={c.studentsTitle} names={c.team} role={c.studentRole} />
            <People title={c.supervisionTitle} names={c.supervisors} role={c.supervisorRole} />
          </div>
        </ClinicalCard>
      </div>
    </>
  );
}

function People({ title, names, role }) {
  return (
    <div>
      <p className="text-xs font-semibold text-ink-3">{title}</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]">
        {names.map((name) => (
          <li key={name} className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-muted text-xs font-semibold text-ink-2" aria-hidden>
              {initials(name)}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-ink">{name}</span>
              <span className="block text-xs text-ink-3">{role}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function initials(name) {
  const words = name.replace(/^Pr\. /, '').split(/\s+/);
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

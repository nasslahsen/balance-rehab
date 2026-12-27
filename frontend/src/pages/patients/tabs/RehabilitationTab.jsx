import { scoreColor } from "../../../clinical/palette.js";
import { ClinicalCard } from "../../../components/clinical/ClinicalCard";
import { EmptyState } from "../../../components/clinical/EmptyState";
import { StatusBadge } from "../../../components/clinical/StatusBadge";
import { Delta } from "../../../components/clinical/viz/Delta.jsx";
import { formatDate, formatNumber } from "../../../i18n/format.js";
import { plural } from "../../../i18n/index.js";
import { ExercisePictogram } from "../../rehabilitation/ExercisePictogram.jsx";
import { isSimulated } from "../../rehabilitation/sessionResult.js";
import { exerciseText, formatDuration, formatPercent } from "../../rehabilitation/text.js";
import { DataTable } from "../DossierParts.jsx";
import { Sparkline } from "../PatientTrend.jsx";

/** Each exercise the patient trains, with where its score is heading, then every run. */
export function RehabilitationTab({ t, rehabSessions, onStartRehabGame }) {
  const copy = t.patientsPage.record;
  const levels = t.rehabExercises.difficultyLevels;

  if (!rehabSessions.length) {
    return (
      <ClinicalCard className="p-5">
        <EmptyState title={t.patientsPage.rehabTab.emptyTitle} actionLabel={t.patientsPage.rehabTab.start} onAction={onStartRehabGame} />
      </ClinicalCard>
    );
  }

  const ordered = [...rehabSessions].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const exercises = summarize(ordered.filter((session) => !isSimulated(session)));

  return (
    <div className="space-y-6">
      {exercises.length ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {exercises.map((exercise) => (
            <ClinicalCard key={exercise.gameType} className="p-4">
              <div className="flex items-center gap-3">
                <ExercisePictogram exerciseId={exercise.gameType} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{exerciseText(t, exercise.gameType).title}</p>
                  <p className="text-xs text-ink-3">
                    {plural(t, copy.runCount, exercise.runs.length)} · {levels[exercise.last.difficulty]}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs text-ink-3">{copy.lastScore}</p>
                  <p className="text-2xl font-semibold tabular-nums" style={{ color: scoreColor(exercise.last.score) }}>
                    {formatNumber(exercise.last.score, 0)}
                  </p>
                  {exercise.runs.length > 1 ? <Delta value={exercise.last.score - exercise.runs[0].score} tolerance={2} /> : null}
                </div>
                <Sparkline data={exercise.runs.map((run, index) => ({ index, score: run.score }))} width={120} height={40} />
              </div>
            </ClinicalCard>
          ))}
        </section>
      ) : null}

      <ClinicalCard className="overflow-hidden">
        <DataTable
          columns={[copy.date, copy.exercise, { label: copy.level, className: "hidden sm:table-cell" }, { label: copy.duration, className: "hidden sm:table-cell" }, { label: copy.success, align: "right", className: "hidden sm:table-cell" }, { label: copy.score, align: "right" }]}
          minWidth="sm:min-w-[760px]"
        >
          {[...ordered].reverse().map((session) => (
            <tr key={session.id} className="hover:bg-surface-muted/60">
              <td className="whitespace-nowrap px-4 first:pl-5 last:pr-5 py-2.5 text-ink-2">{formatDate(session.createdAt)}</td>
              <td className="px-4 first:pl-5 last:pr-5 py-2.5">
                <span className="flex items-center gap-2.5">
                  <ExercisePictogram exerciseId={session.gameType} size={28} />
                  <span className="font-medium text-ink">{exerciseText(t, session.gameType).title}</span>
                  {isSimulated(session) ? (
                    <StatusBadge tone="neutral" dot={false}>
                      {t.rehabExercises.review.simulatedBadge}
                    </StatusBadge>
                  ) : null}
                </span>
              </td>
              <td className="hidden px-4 py-2.5 text-ink-2 sm:table-cell">{levels[session.difficulty]}</td>
              <td className="hidden px-4 py-2.5 text-ink-2 sm:table-cell">{formatDuration(t.rehabExercises, session.durationSeconds)}</td>
              <td className="hidden px-4 py-2.5 text-right tabular-nums text-ink-2 sm:table-cell">{formatPercent(t.rehabExercises, session.successRate)}</td>
              <td className="px-4 first:pl-5 last:pr-5 py-2.5 text-right text-base font-semibold tabular-nums" style={{ color: scoreColor(session.score) }}>
                {formatNumber(session.score, 0)}
              </td>
            </tr>
          ))}
        </DataTable>
      </ClinicalCard>
    </div>
  );
}

function summarize(sessions) {
  const byExercise = new Map();
  for (const session of sessions) {
    if (session.score == null) continue;
    const runs = byExercise.get(session.gameType) ?? [];
    runs.push(session);
    byExercise.set(session.gameType, runs);
  }
  return [...byExercise.entries()]
    .map(([gameType, runs]) => ({ gameType, runs, last: runs.at(-1) }))
    .sort((a, b) => new Date(b.last.createdAt) - new Date(a.last.createdAt));
}

import { ArrowLeft, RotateCcw, Save, UserRound } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { COLORS, TOKENS, scoreFill } from "../../clinical/palette.js";
import { Button } from "../../components/clinical/Button";
import { ClinicalCard } from "../../components/clinical/ClinicalCard";
import { VisitSteps } from "../../components/clinical/VisitSteps.jsx";
import { StatusBadge } from "../../components/clinical/StatusBadge";
import { ScoreRing } from "../../components/clinical/viz/ScoreRing.jsx";
import { acquisitionModeLabel } from "../../i18n/clinicalValues.js";
import { formatDate, formatNumber } from "../../i18n/format.js";
import { interpolate } from "../../i18n/index.js";
import { sessionRecommendations } from "./clinicalRules.js";
import { ExercisePictogram } from "./ExercisePictogram.jsx";
import { WorldBackdrop } from "./game/worlds.jsx";
import { ScorePanel } from "./ScorePanel.jsx";
import { SessionMedal } from "./SessionMedal.jsx";
import { isSimulated, isUnmeasured } from "./sessionResult.js";
import { exerciseText, formatSeconds, successSentence } from "./text.js";
import { TrajectoryField } from "./TrajectoryField.jsx";

const RECENT_RUNS = 12;

/**
 * The end of a run: how it scored and why, the path the patient took, this exercise's recent
 * scores with today's run in place, and what to do next. Save sits next to the score.
 */
export function ReviewStep({ t, canWrite, patient, result, history, saveState, plan, onAssess, onReport, onSave, onRepeat, onChooseAnother, onOpenProfile }) {
  const copy = t.rehabExercises;
  const exercise = exerciseText(t, result.gameType);
  const unmeasured = isUnmeasured(result);
  const simulated = isSimulated(result);
  const achieved = unmeasured ? null : successSentence(copy, result);
  const saveHint = !canWrite ? copy.review.readOnlyHint : unmeasured ? copy.review.noDataToSave : null;

  return (
    <div className="space-y-6">
      <ClinicalCard className="overflow-hidden">
        <WorldBackdrop exerciseId={result.gameType} className="world-still h-36 w-full sm:h-44" />
        <div className="grid items-start gap-6 p-6 pt-0 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div className="relative -mt-16 w-fit rounded-full bg-surface p-3">
            <ScoreRing score={unmeasured ? null : result.score} size={148} stroke={15} label={copy.review.clinicalScore} unit={copy.units.outOf100} />
          </div>
          <div className="min-w-0 lg:pt-5">
            <div className="flex flex-wrap items-center gap-2">
              <ExercisePictogram exerciseId={result.gameType} size={36} />
              <h2 className="text-xl font-semibold text-ink">{interpolate(copy.review.title, { exercise: exercise.title })}</h2>
              {unmeasured ? null : <SessionMedal copy={copy} score={result.score} />}
              {simulated ? <StatusBadge tone="warning">{copy.review.simulatedBadge}</StatusBadge> : null}
            </div>
            <p className="mt-1 text-sm text-ink-3">
              {[patient?.fullName, copy.difficultyLevels[result.difficulty], formatSeconds(copy, result.durationSeconds), acquisitionModeLabel(t, result.acquisitionMode)].filter(Boolean).join(" · ")}
            </p>
            {achieved ? <p className="mt-3 text-base font-medium text-ink">{achieved}</p> : null}
            {unmeasured ? <p className="mt-3 text-sm leading-6 text-ink-2">{copy.review.notRecordedMessage}</p> : null}
            {simulated ? <p className="mt-2 max-w-2xl text-xs leading-5 text-ink-3">{copy.review.simulatedNotice}</p> : null}
          </div>
          <div className="flex flex-col gap-2 lg:w-60 lg:pt-5">
            <Button onClick={onSave} disabled={saveState !== "idle" || unmeasured || !canWrite}>
              <Save size={16} aria-hidden /> {{ idle: copy.review.save, saving: copy.review.saving, saved: copy.review.saved }[saveState]}
            </Button>
            {saveHint ? <p className="text-center text-xs text-ink-3">{saveHint}</p> : null}
            <Button variant="secondary" onClick={onRepeat}>
              <RotateCcw size={16} aria-hidden /> {copy.review.repeat}
            </Button>
            {/* Once saved, the visit card below offers the next exercise. */}
            {saveState === "saved" ? null : (
              <Button variant="secondary" onClick={onChooseAnother}>
                <ArrowLeft size={16} aria-hidden /> {copy.review.chooseAnother}
              </Button>
            )}
            <Button variant="ghost" className="h-auto min-h-9 whitespace-normal py-1.5" onClick={onOpenProfile}>
              <UserRound size={16} aria-hidden /> {copy.review.openPatientRehab}
            </Button>
          </div>
        </div>
      </ClinicalCard>

      {saveState === "saved" ? (
        <VisitSteps t={t} plan={plan} note={simulated ? t.visitSteps.simulatedNote : null} onAssess={onAssess} onTrain={onChooseAnother} onReport={onReport} />
      ) : null}

      {unmeasured ? null : (
        <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <ClinicalCard className="p-5">
            <h3 className="text-lg font-bold tracking-tight text-ink">{copy.review.trajectoryTitle}</h3>
            <p className="mt-0.5 text-xs text-ink-3">{copy.review.trajectoryDesc}</p>
            <div className="mt-4 aspect-[31/20]">
              <TrajectoryField copy={copy} result={result} title={exercise.title} />
            </div>
          </ClinicalCard>
          <ClinicalCard className="p-5">
            <h3 className="text-lg font-bold tracking-tight text-ink">{copy.review.scoresTitle}</h3>
            <ScorePanel t={t} copy={copy} result={result} />
          </ClinicalCard>
        </section>
      )}

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <ClinicalCard className="p-5">
          <h3 className="text-lg font-bold tracking-tight text-ink">{interpolate(copy.review.exerciseTrendTitle, { exercise: exercise.title })}</h3>
          <ExerciseTrend copy={copy} history={history} result={result} pending={!unmeasured && !simulated && saveState !== "saved"} />
        </ClinicalCard>
        <ClinicalCard className="p-5">
          <h3 className="text-lg font-bold tracking-tight text-ink">{copy.review.recommendationsTitle}</h3>
          {simulated ? (
            <p className="mt-3 text-sm leading-6 text-ink-3">{copy.review.recommendationsSimulated}</p>
          ) : (
            <ol className="mt-3 space-y-3">
              {sessionRecommendations(result).map((key, index) => (
                <li key={key} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent-subtle text-2xs font-semibold text-accent-ink">{index + 1}</span>
                  <p className="text-sm leading-6 text-ink">{copy.recommendations[key]}</p>
                </li>
              ))}
            </ol>
          )}
        </ClinicalCard>
      </section>
    </div>
  );
}

/** This exercise's measured runs for the patient, one bar each in its score band; today's unsaved run outlined. */
function ExerciseTrend({ copy, history, result, pending }) {
  const runs = history
    .filter((session) => session.gameType === result.gameType && !isSimulated(session) && session.score != null)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .slice(-RECENT_RUNS)
    .map((session) => ({ label: formatDate(session.createdAt, { day: "numeric", month: "short" }), score: session.score, level: copy.difficultyLevels[session.difficulty] }));
  if (pending) runs.push({ label: copy.review.thisSession, score: result.score, level: copy.difficultyLevels[result.difficulty], current: true });
  if (runs.length < 2) return <p className="mt-3 text-sm text-ink-3">{copy.review.notEnoughProgress}</p>;

  return (
    <div className="mt-4 h-56">
      <ResponsiveContainer initialDimension={{ width: 1, height: 1 }} width="100%" height="100%">
        <BarChart data={runs} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={COLORS.grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
          <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} width={30} />
          <Tooltip cursor={{ fill: COLORS.cursor }} content={<RunTooltip />} />
          <Bar dataKey="score" radius={[5, 5, 0, 0]} isAnimationActive={false}>
            {runs.map((run, index) => (
              <Cell key={index} fill={scoreFill(run.score)} stroke={run.current ? TOKENS.ink : undefined} strokeWidth={run.current ? 2 : 0} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function RunTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const run = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-card">
      <p className="font-semibold text-ink">{run.label}</p>
      <p className="text-ink-2">
        {run.level} · <span className="font-semibold text-ink">{formatNumber(run.score, 0)}</span>
      </p>
    </div>
  );
}

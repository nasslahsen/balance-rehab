import { useRef } from "react";
import { Dices, Play, Sparkles } from "lucide-react";

import { scoreColor } from "../../clinical/palette.js";
import { Button } from "../../components/clinical/Button";
import { ClinicalCard } from "../../components/clinical/ClinicalCard";
import { formatDate, formatNumber } from "../../i18n/format.js";
import { interpolate, plural } from "../../i18n/index.js";
import { PatientBar } from "../patients/PatientBar.jsx";
import { Sparkline } from "../patients/PatientTrend.jsx";
import { DIFFICULTIES, DURATIONS_SECONDS, EXERCISE_IDS } from "./exerciseCatalog.js";
import { ExercisePictogram } from "./ExercisePictogram.jsx";
import island from "../../assets/party/island.webp";
import { WorldPicture } from "./WorldPicture.jsx";
import { isSimulated } from "./sessionResult.js";
import { exerciseText, formatDuration, goalText } from "./text.js";

/**
 * Choosing what this patient trains today. Each card shows the movement and how this patient
 * did at it; the cards the latest assessment points to carry their rank. The panel on the right
 * sets the level (with the suggested one marked and why) and the duration, and starts the run.
 */
export function ExerciseStep({ t, patient, plan, program, suggestion, history, onChangePatient, onOpenRecord, onSelectExercise, onSelectDifficulty, onSelectDuration, onParty, onStart, onSimulate }) {
  const copy = t.rehabExercises;
  const measured = history.filter((session) => !isSimulated(session) && session.score != null).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const rank = Object.fromEntries(program.map((item, index) => [item.gameType, { position: index + 1, reason: item.reason }]));
  const panelRef = useRef(null);
  // Below xl the settings sit under the exercises: bring them into view once one is chosen.
  const chooseExercise = (id) => {
    onSelectExercise(id);
    if (window.matchMedia?.("(max-width: 1279px)").matches) panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const ordered = [...EXERCISE_IDS].sort((a, b) => (rank[a]?.position ?? 99) - (rank[b]?.position ?? 99));

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        <PatientBar t={t} patient={patient} detail={plural(t, copy.exerciseStep.runCount, measured.length)} onOpenRecord={onOpenRecord} onChange={onChangePatient} />

        <button type="button" onClick={onParty} className="group relative flex min-h-36 w-full items-center overflow-hidden rounded-2xl text-left shadow-card sm:min-h-44">
          <img src={island} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
          <span className="game-font relative m-3 max-w-xs rounded-2xl bg-white px-5 py-4 text-ink sm:m-5 sm:max-w-sm">
            <span className="block text-xl font-black leading-6">{copy.party.title}</span>
            <span className="mt-1 block text-sm font-semibold text-ink-2">{copy.party.teaser}</span>
            <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-1.5 text-sm font-extrabold text-on-accent">
              <Dices size={16} aria-hidden /> {copy.party.open}
            </span>
          </span>
        </button>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
          {ordered.map((id) => (
            <ExerciseCard
              key={id}
              t={t}
              id={id}
              selected={plan.gameType === id}
              recommended={rank[id]}
              runs={measured.filter((session) => session.gameType === id)}
              onSelect={() => chooseExercise(id)}
            />
          ))}
        </div>
      </div>

      <div ref={panelRef} className="min-w-0 scroll-mt-20 xl:contents">
        <SelectedExercise t={t} plan={plan} suggestion={suggestion} recommended={rank[plan.gameType]} onSelectDifficulty={onSelectDifficulty} onSelectDuration={onSelectDuration} onStart={onStart} onSimulate={onSimulate} />
      </div>
    </div>
  );
}

function ExerciseCard({ t, id, selected, recommended, runs, onSelect }) {
  const copy = t.rehabExercises;
  const exercise = exerciseText(t, id);
  const last = runs.at(-1);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      // No colour transition: the chosen card reads as chosen the moment it is tapped.
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-surface text-left ${selected ? "border-accent ring-[3px] ring-accent" : "border-line hover:border-line-strong hover:shadow-card"}`}
    >
      <div className="relative h-24 w-full overflow-hidden sm:h-32">
        <WorldPicture exerciseId={id} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
        <ExercisePictogram exerciseId={id} size={56} className="absolute bottom-2.5 left-3 ring-[3px] ring-white" />
      </div>
      <div className="flex w-full flex-1 flex-col px-3 pt-3 sm:px-4">
        <div className="min-w-0">
          {recommended ? (
            <span className="mb-1 inline-flex items-center gap-1 rounded-md bg-accent-subtle px-1.5 py-0.5 text-xs font-medium text-accent-ink">
              <Sparkles size={11} aria-hidden /> {interpolate(copy.exerciseStep.recommendedRank, { rank: recommended.position })}
            </span>
          ) : null}
          <p className="text-sm font-semibold leading-5 text-ink">{exercise.title}</p>
          <p className="mt-0.5 text-xs leading-4 text-ink-3">{exercise.primaryGoal}</p>
        </div>
      </div>
      <div className="flex w-full items-end justify-between gap-2 px-3 pb-3 pt-3 sm:px-4 sm:pb-4">
        {last ? (
          <>
            <span>
              <span className="block text-2xs text-ink-3">
                {copy.difficultyLevels[last.difficulty]} · {formatDate(last.createdAt, { day: "numeric", month: "short" })}
              </span>
              <span className="text-lg font-semibold tabular-nums" style={{ color: scoreColor(last.score) }}>
                {formatNumber(last.score, 0)}
              </span>
              <span className="ml-1 text-xs text-ink-3">{plural(t, copy.exerciseStep.runCount, runs.length)}</span>
            </span>
            <span className="hidden sm:block">
              <Sparkline data={runs.slice(-8).map((run, index) => ({ index, score: run.score }))} width={56} height={28} />
            </span>
          </>
        ) : (
          <span className="text-xs text-ink-3">{copy.exerciseStep.notTried}</span>
        )}
      </div>
    </button>
  );
}

function SelectedExercise({ t, plan, suggestion, recommended, onSelectDifficulty, onSelectDuration, onStart, onSimulate }) {
  const copy = t.rehabExercises;
  const exercise = exerciseText(t, plan.gameType);
  return (
    <ClinicalCard className="overflow-hidden xl:sticky xl:top-6 xl:self-start">
      <WorldPicture exerciseId={plan.gameType} className="h-24 w-full" />
      <div className="px-5 pb-5">
        <div className="flex items-end gap-4">
          <ExercisePictogram exerciseId={plan.gameType} size={68} className="-mt-7 ring-4 ring-white" />
          <div className="min-w-0 pt-3">
            <h2 className="text-lg font-semibold leading-6 text-ink">{exercise.title}</h2>
            <p className="text-sm text-ink-3">{exercise.focus}</p>
          </div>
        </div>
        {recommended ? <p className="mt-3 rounded-lg bg-accent-subtle px-3 py-2 text-xs leading-5 text-accent-ink">{copy.reasons[recommended.reason]}</p> : null}

        <div className="mt-4 rounded-lg border border-line bg-surface-muted px-3 py-2.5">
          <p className="text-xs text-ink-3">{copy.preview.goalTitle}</p>
          <p className="mt-0.5 text-sm font-medium leading-5 text-ink">{goalText(copy, plan.gameType, plan.difficulty)}</p>
        </div>

        <p className="mb-1.5 mt-4 text-sm font-medium text-ink-2">{copy.exerciseStep.difficulty}</p>
        <div role="group" aria-label={copy.exerciseStep.difficulty} className="grid grid-cols-3 gap-1.5">
          {DIFFICULTIES.map((level) => {
            const selected = plan.difficulty === level;
            return (
              <button
                key={level}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectDifficulty(level)}
                className={`flex h-14 flex-col items-center justify-center rounded-lg border text-sm ${selected ? "border-accent bg-accent-subtle font-semibold text-ink ring-1 ring-accent" : "border-line bg-surface text-ink-2 hover:border-line-strong"}`}
              >
                <LevelBars level={DIFFICULTIES.indexOf(level) + 1} />
                {copy.difficultyLevels[level]}
                {level === suggestion.level ? <span className="sr-only">{copy.exerciseStep.suggestedTag}</span> : null}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs leading-5 text-ink-3">{suggestionText(copy, suggestion)}</p>

        <p className="mb-1.5 mt-4 text-sm font-medium text-ink-2">{copy.exerciseStep.duration}</p>
        <div role="group" aria-label={copy.exerciseStep.duration} className="grid grid-cols-5 gap-1.5">
          {DURATIONS_SECONDS.map((seconds) => (
            <button
              key={seconds}
              type="button"
              aria-pressed={plan.durationSeconds === seconds}
              onClick={() => onSelectDuration(seconds)}
              className={`h-9 rounded-lg border text-sm tabular-nums ${plan.durationSeconds === seconds ? "border-accent bg-accent-subtle font-semibold text-ink ring-1 ring-accent" : "border-line bg-surface text-ink-2 hover:border-line-strong"}`}
            >
              {formatDuration(copy, seconds)}
            </button>
          ))}
        </div>

        <Button className="mt-5 w-full sm:h-12 sm:text-lg" onClick={onStart}>
          <Play size={18} aria-hidden /> {copy.preview.begin}
        </Button>
        <Button variant="secondary" className="mt-2 w-full" onClick={onSimulate}>
          {copy.preview.simulate}
        </Button>
        <details className="mt-4 text-sm text-ink-2">
          <summary className="cursor-pointer font-medium text-ink-2">{copy.preview.cameraSetup}</summary>
          <ul className="mt-2 space-y-1 text-xs leading-5 text-ink-3">
            {copy.preview.cameraChecklist.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      </div>
    </ClinicalCard>
  );
}

/** One to three rising bars: the level as a picture next to its name. */
function LevelBars({ level }) {
  return (
    <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden="true" className="mb-0.5">
      {[0, 1, 2].map((index) => (
        <rect key={index} x={index * 6} y={8 - index * 4} width="4" height={4 + index * 4} rx="1" className={index < level ? "fill-accent" : "fill-line-strong"} />
      ))}
    </svg>
  );
}

/** Why a level is suggested, with level names in the interface language. */
function suggestionText(copy, suggestion) {
  return interpolate(copy.exerciseStep.suggestion[suggestion.reason], {
    level: copy.difficultyLevels[suggestion.level],
    from: suggestion.from ? copy.difficultyLevels[suggestion.from] : "",
    score: suggestion.score ?? "",
  });
}

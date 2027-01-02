import { useCallback, useEffect, useMemo, useState } from "react";

import { PageHeader } from "../../components/clinical/PageHeader";
import { useNotify } from "../../components/Notifications.jsx";
import { StepDots } from "../assessment/StepDots.jsx";
import { buildProgram } from "./clinicalRules.js";
import { suggestLevel } from "./engine/suggestLevel.js";
import { exerciseMeta } from "./exerciseCatalog.js";
import { ExerciseStep } from "./ExerciseStep.jsx";
import { latestAssessmentFor } from "./patientHistory.js";
import { PartyStep } from "./party/PartyStep.jsx";
import { PatientStep } from "./PatientStep.jsx";
import { ReviewStep } from "./ReviewStep.jsx";
import { toSessionPayload } from "./sessionResult.js";
import { visitPlan } from "../../clinical/visitPlan.js";
import { TrainingStep } from "./TrainingStep.jsx";

const STAGES = ["patient", "exercise", "training", "review"];
const PARTY = "party";

/**
 * A rehabilitation session: patient, exercise and level, the run, its review. The stage lives
 * in the URL (#/rehabGames, /exercise, /training, /review): Back during a run, from the app or
 * the browser, stops it and returns to the exercise; the review replaces the run in history.
 * /party plays several exercises in a row as one board game.
 */
export function RehabilitationGamesPage({
  t,
  canWrite,
  patients,
  sessions,
  rehabilitationSessions,
  stage: routeStage,
  onStageChange,
  onBackTo,
  preselectedPatientId,
  onClearPreselectedPatient,
  onWorkflowFocusChange,
  reports,
  onOpenPatientRehabilitation,
  onOpenPatient,
  onStartAssessment,
  onOpenReport,
  onSaveRehabilitationSession,
}) {
  const copy = t.rehabExercises;
  const notify = useNotify();
  const stage = STAGES.includes(routeStage) || routeStage === PARTY ? routeStage : "patient";
  const [patientId, setPatientId] = useState(preselectedPatientId ?? null);
  const [gameType, setGameType] = useState("stability_challenge");
  const [difficulty, setDifficulty] = useState("intro");
  const [durationSeconds, setDurationSeconds] = useState(45);
  const [runId, setRunId] = useState(0);
  const [startSimulated, setStartSimulated] = useState(false);
  const [result, setResult] = useState(null);
  const [saveState, setSaveState] = useState("idle");

  const patient = patients.find((item) => item.id === patientId) ?? null;
  const latestAssessment = useMemo(() => latestAssessmentFor(patientId, sessions), [patientId, sessions]);
  const program = useMemo(() => buildProgram(latestAssessment), [latestAssessment]);
  const patientRehabSessions = useMemo(() => rehabilitationSessions.filter((session) => session.patientId === patientId), [patientId, rehabilitationSessions]);
  const plan = { patientId, gameType, difficulty, durationSeconds };

  // Level suggested from this patient's last runs of an exercise, else from today's programme,
  // else the library's level for it.
  const suggestionFor = (exerciseId) => {
    const programmed = program.find((item) => item.gameType === exerciseId);
    const suggestion = suggestLevel(patientRehabSessions, exerciseId, programmed?.difficulty ?? exerciseMeta(exerciseId).level);
    return suggestion.reason === "noHistory" && programmed ? { ...suggestion, reason: "noHistoryProgram" } : suggestion;
  };

  // A patient starts on the first exercise their latest assessment recommends, at their level.
  const selectPatient = useCallback(
    (id) => {
      const first = buildProgram(latestAssessmentFor(id, sessions))[0];
      setPatientId(id);
      setResult(null);
      setGameType(first.gameType);
      setDifficulty(suggestLevel(rehabilitationSessions.filter((session) => session.patientId === id), first.gameType, first.difficulty).level);
    },
    [sessions, rehabilitationSessions],
  );

  useEffect(() => {
    if (preselectedPatientId == null) return;
    selectPatient(preselectedPatientId);
    onClearPreselectedPatient();
    onStageChange("exercise", { replace: true });
  }, [preselectedPatientId, selectPatient, onClearPreselectedPatient, onStageChange]);

  // A stage the state cannot show (a reload, a forward into an ended run) falls back one step.
  useEffect(() => {
    if (stage !== "patient" && !patient) onStageChange("patient", { replace: true });
    else if (stage === "training" && runId === 0) onStageChange("exercise", { replace: true });
    else if (stage === "review" && !result) onStageChange("exercise", { replace: true });
  }, [stage, patient, runId, result, onStageChange]);

  useEffect(() => {
    onWorkflowFocusChange(stage === "training" || stage === PARTY);
    return () => onWorkflowFocusChange(false);
  }, [onWorkflowFocusChange, stage]);

  const selectExercise = (id) => {
    setGameType(id);
    setDifficulty(suggestionFor(id).level);
  };

  const choosePatient = (id) => {
    if (id !== patientId) selectPatient(id);
    onStageChange("exercise");
  };

  const startTraining = (simulated) => {
    setStartSimulated(simulated);
    setResult(null);
    setSaveState("idle");
    setRunId((id) => id + 1);
    onStageChange("training", { replace: stage === "review" });
  };

  const saveResult = async () => {
    setSaveState("saving");
    try {
      await onSaveRehabilitationSession(toSessionPayload(result));
      setSaveState("saved");
      notify(copy.review.savedNotice);
    } catch {
      setSaveState("idle");
    }
  };

  if (stage === "training" && runId > 0) {
    return (
      <TrainingStep
        key={runId}
        t={t}
        plan={plan}
        startSimulated={startSimulated}
        onBack={() => onBackTo("rehabGames/exercise")}
        onRestart={() => setRunId((id) => id + 1)}
        onComplete={(completed) => {
          setResult(completed);
          onStageChange("review", { replace: true });
        }}
      />
    );
  }

  if (stage === PARTY && patient) {
    return (
      <PartyStep
        t={t}
        patientId={patientId}
        levelFor={(id) => suggestionFor(id).level}
        canWrite={canWrite}
        onSave={async (results) => {
          for (const one of results) await onSaveRehabilitationSession(toSessionPayload(one));
          notify(copy.party.savedNotice);
        }}
        onLeave={() => onBackTo("rehabGames/exercise")}
      />
    );
  }

  const steps = [copy.steps.patient, copy.steps.exercise, copy.steps.training, copy.steps.review];
  return (
    <>
      <PageHeader
        title={t.rehabGames}
        back={stage === "review" ? { label: copy.steps.exercise, onClick: () => onBackTo("rehabGames/exercise") } : undefined}
        meta={<StepDots steps={steps} active={STAGES.indexOf(stage)} />}
      />
      {stage === "patient" ? (
        <PatientStep t={t} patients={patients} assessments={sessions} rehabSessions={rehabilitationSessions} patientId={patientId} onChoosePatient={choosePatient} />
      ) : null}
      {stage === "exercise" && patient ? (
        <ExerciseStep
          t={t}
          patient={patient}
          plan={plan}
          program={program}
          suggestion={suggestionFor(gameType)}
          history={patientRehabSessions}
          onChangePatient={() => onBackTo("rehabGames")}
          onOpenRecord={() => onOpenPatient(patientId)}
          onSelectExercise={selectExercise}
          onSelectDifficulty={setDifficulty}
          onSelectDuration={setDurationSeconds}
          onParty={() => onStageChange(PARTY)}
          onStart={() => startTraining(false)}
          onSimulate={() => startTraining(true)}
        />
      ) : null}
      {stage === "review" && result ? (
        <ReviewStep
          t={t}
          canWrite={canWrite}
          patient={patient}
          result={result}
          history={patientRehabSessions}
          saveState={saveState}
          plan={visitPlan({
            sessions: sessions.filter((session) => session.patientId === patientId),
            rehabSessions: patientRehabSessions,
            reports: reports.filter((report) => report.patientId === patientId),
            includeSimulated: result.acquisitionMode === "demo",
          })}
          onAssess={(protocol) => onStartAssessment(patientId, protocol)}
          onReport={(session) => onOpenReport({ patient, session }).catch(() => {})}
          onSave={saveResult}
          onRepeat={() => startTraining(startSimulated)}
          onChooseAnother={() => onBackTo("rehabGames/exercise")}
          onOpenProfile={() => onOpenPatientRehabilitation(patientId)}
        />
      ) : null}
    </>
  );
}

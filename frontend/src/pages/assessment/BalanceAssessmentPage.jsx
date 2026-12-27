import { useCallback, useEffect, useRef, useState } from "react";

import { DEFAULT_ACQUISITION_MODE, isSimulated } from "../../assessment/modes.js";
import { visitPlan } from "../../clinical/visitPlan.js";
import { PageHeader } from "../../components/clinical/PageHeader";
import { useNotify } from "../../components/Notifications.jsx";
import { AssessmentSetup } from "./AssessmentSetup.jsx";
import { LiveStep } from "./LiveStep.jsx";
import { ReviewStep } from "./ReviewStep.jsx";
import { StepDots } from "./StepDots.jsx";
import { useAssessmentRecording } from "./useAssessmentRecording.js";

const INITIAL_CONFIG = {
  acquisitionMode: DEFAULT_ACQUISITION_MODE,
  testType: "static",
  visualCondition: "eyes_open",
  durationSeconds: 30,
  notes: "",
};
const STEPS = ["setup", "live", "review"];

/**
 * One trial from setup to review. The step lives in the URL (#/balanceAssessment, /live,
 * /review) so the browser's Back leaves the recording or the review the same way the app's own
 * buttons do: leaving the live step cancels the recording, and a review without a recording
 * falls back to the setup.
 */
export function BalanceAssessmentPage({
  t,
  canWrite,
  patients,
  sessions,
  step: routeStep,
  onStepChange,
  onBackToSetup,
  rehabSessions,
  reports,
  request,
  onRequestHandled,
  onWorkflowFocusChange,
  webcamMirrored,
  onSaveSession,
  onOpenReport,
  onOpenPatient,
  onStartRehabGame,
}) {
  const notify = useNotify();
  const step = STEPS.includes(routeStep) ? routeStep : "setup";
  const [patientId, setPatientId] = useState(request?.patientId ?? null);
  const [choosing, setChoosing] = useState(false);
  const [config, setConfig] = useState(INITIAL_CONFIG);
  const [checklist, setChecklist] = useState({});
  const [completed, setCompleted] = useState(null);
  const [savedSession, setSavedSession] = useState(null);
  const patient = patients.find((item) => item.id === patientId);

  const handleComplete = useCallback(
    (recordingResult) => {
      setCompleted(recordingResult);
      onStepChange("review", { replace: true });
    },
    [onStepChange],
  );
  const recording = useAssessmentRecording({ config, onComplete: handleComplete });
  const recordingActive = recording.phase !== "idle";
  const cancelRecording = recording.cancel;

  /** Ready to record `protocol`, or the first condition this patient has not done today. */
  const prepare = useCallback(
    (id, protocol) => {
      const plan = visitPlan({ sessions: sessions.filter((session) => session.patientId === id) });
      const { testType, visualCondition } = protocol ?? plan.nextProtocol ?? INITIAL_CONFIG;
      setPatientId(id);
      setChoosing(false);
      setConfig((current) => ({ ...current, testType, visualCondition }));
    },
    [sessions],
  );

  useEffect(() => {
    if (!request) return;
    prepare(request.patientId, request.protocol);
    onRequestHandled();
  }, [request, onRequestHandled, prepare]);

  // The URL is the source of truth: leaving the live step (Back, browser Back) stops the
  // recording; a live step with nothing recording, or a review with no recording, falls back to
  // the setup.
  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current === "live" && step === "setup") cancelRecording();
    previousStep.current = step;
    if (step === "live" && !recordingActive) onStepChange("setup", { replace: true });
    if (step === "review" && !completed) onStepChange("setup", { replace: true });
  }, [step, recordingActive, completed, onStepChange, cancelRecording]);

  useEffect(() => {
    onWorkflowFocusChange(step === "live");
    return () => onWorkflowFocusChange(false);
  }, [step, onWorkflowFocusChange]);

  const choosePatient = (id) => {
    recording.clearError();
    setChecklist({});
    prepare(id);
  };

  const changeConfig = (next) => {
    recording.clearError();
    setConfig(next);
  };

  const startRecording = async () => {
    setCompleted(null);
    setSavedSession(null);
    if (await recording.start()) onStepChange("live");
  };

  // The next trial of the same visit, or the same one again. The equipment stays ticked, except the
  // support ring when it has to change; supervision is confirmed for every trial.
  const goToTrial = (protocol) => {
    recording.cancel();
    setCompleted(null);
    setSavedSession(null);
    setChecklist((current) => ({ ...current, supervision: false, ring: current.ring && protocol.testType === config.testType }));
    setConfig((current) => ({ ...current, testType: protocol.testType, visualCondition: protocol.visualCondition, notes: "" }));
    onStepChange("setup", { replace: true });
    window.scrollTo?.(0, 0);
  };

  const saveSession = async (session) => {
    try {
      setSavedSession(await onSaveSession(session));
      notify(t.assessment.sessionSavedNotice);
    } catch {
      // App has already reported the error; the trial stays unsaved so the clinician can retry.
    }
  };

  const showReport = async (session) => {
    try {
      await onOpenReport({ patient, session });
    } catch {
      // App has already reported the error.
    }
  };

  if (step === "live") {
    return <LiveStep t={t} mode={config.acquisitionMode} durationSeconds={config.durationSeconds} recording={recording} webcamMirrored={webcamMirrored} onCancel={onBackToSetup} />;
  }

  // Same protocol only: eyes closed is never compared with eyes open.
  const previousSession = sessions
    .filter(
      (session) =>
        session.patientId === patientId &&
        session.id !== savedSession?.id &&
        session.testType === config.testType &&
        session.visualCondition === config.visualCondition,
    )
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];

  const patientSessions = sessions.filter((session) => session.patientId === patientId);
  const picking = !patient || choosing;
  const steps = [t.assessment.stepPatient, t.assessment.stepSetup, t.assessment.stepRecord, t.assessment.stepReview];
  return (
    <>
      <PageHeader title={t.balanceAssessment} meta={<StepDots steps={steps} active={step === "review" ? 3 : picking ? 0 : 1} />} />
      {step === "review" && completed && patient ? (
        <ReviewStep
          t={t}
          canWrite={canWrite}
          patient={patient}
          config={config}
          recording={completed}
          sessions={sessions}
          previousSession={previousSession}
          savedSession={savedSession}
          onSave={saveSession}
          onOpenReport={showReport}
          plan={visitPlan({
            sessions: patientSessions,
            rehabSessions: rehabSessions.filter((session) => session.patientId === patientId),
            reports: reports.filter((report) => report.patientId === patientId),
            includeSimulated: isSimulated(completed.results.acquisitionMode),
          })}
          onOpenRecord={() => onOpenPatient(patient.id)}
          onStartRehab={() => onStartRehabGame(patient.id)}
          onAssess={goToTrial}
          onRepeat={() => goToTrial(config)}
        />
      ) : (
        <AssessmentSetup
          t={t}
          patients={patients}
          sessions={sessions}
          patient={picking ? null : patient}
          selectedId={patientId}
          onSelectPatient={(id) => (id === patientId ? setChoosing(false) : choosePatient(id))}
          onChangePatient={() => setChoosing(true)}
          onOpenRecord={() => onOpenPatient(patientId)}
          config={config}
          onChangeConfig={changeConfig}
          checklist={checklist}
          onChangeChecklist={setChecklist}
          starting={recording.phase === "starting"}
          sourceError={recording.error}
          onStart={startRecording}
        />
      )}
    </>
  );
}

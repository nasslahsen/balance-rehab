import { useMemo } from "react";
import { Activity, AlertTriangle, Camera, Check, Eye, EyeOff, Layers, Waves } from "lucide-react";

import dynamicBoard from "../../assets/board/board-dynamic.webp";
import staticBoard from "../../assets/board/board-static.webp";
import { ACQUISITION_MODES, isSimulated } from "../../assessment/modes.js";
import { scoreColor } from "../../clinical/palette.js";
import { visitPlan } from "../../clinical/visitPlan.js";
import { Button } from "../../components/clinical/Button";
import { ClinicalCard } from "../../components/clinical/ClinicalCard";
import { acquisitionModeLabel, conditionLabel, testTypeLabel } from "../../i18n/clinicalValues.js";
import { formatNumber } from "../../i18n/format.js";
import { PatientBar } from "../patients/PatientBar.jsx";
import { PatientPicker } from "../patients/PatientPicker.jsx";
import { buildPatientRows } from "../rehabilitation/patientHistory.js";

const MODE_ICONS = { webcam: Camera, demo: Activity, board: Waves, combined: Layers };
const DURATIONS = [10, 30, 60];
const CHECKLIST_ITEMS = {
  webcam: ["camera", "supervision"],
  demo: ["simulated", "supervision"],
  board: ["board", "ring", "esp32", "supervision"],
  combined: ["board", "ring", "camera", "esp32", "supervision"],
};

/**
 * Setting up one trial: which of the visit's four conditions, how it is recorded, then the
 * preparation checklist that unlocks the start. Each condition shows what today's visit already has,
 * so the next one to record is plain to see.
 */
export function AssessmentSetup({ t, patients, sessions, patient, selectedId, onSelectPatient, onChangePatient, onOpenRecord, config, onChangeConfig, checklist, onChangeChecklist, starting, sourceError, onStart }) {
  const copy = t.assessment;
  const rows = useMemo(() => buildPatientRows(patients, sessions, sessions), [patients, sessions]);
  const items = CHECKLIST_ITEMS[config.acquisitionMode];
  const ready = items.every((key) => checklist[key]);
  const update = (changes) => onChangeConfig({ ...config, ...changes });

  if (!patient) {
    return <PatientPicker t={t} rows={rows} selectedId={selectedId} filterLabels={copy.patientFilters} onChoose={onSelectPatient} />;
  }

  const { conditions } = visitPlan({ sessions: sessions.filter((session) => session.patientId === patient.id), includeSimulated: isSimulated(config.acquisitionMode) });
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-6">
        <PatientBar t={t} patient={patient} detail={patient.patientCode} onOpenRecord={onOpenRecord} onChange={onChangePatient} />

        <ClinicalCard className="p-5">
          <h2 className="text-lg font-bold tracking-tight text-ink">{copy.conditionTitle}</h2>
          <div role="group" aria-label={copy.conditionTitle} className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {conditions.map((condition) => (
              <ConditionTile
                key={condition.id}
                t={t}
                condition={condition}
                selected={condition.testType === config.testType && condition.visualCondition === config.visualCondition}
                onClick={() => update({ testType: condition.testType, visualCondition: condition.visualCondition })}
              />
            ))}
          </div>
          <p className="mt-3 text-sm text-ink-3">
            {config.testType === "static" ? copy.staticTestDescription : copy.dynamicTestDescription} {config.visualCondition === "eyes_open" ? copy.eyesOpenDescription : copy.eyesClosedDescription}
          </p>
        </ClinicalCard>

        <ClinicalCard className="p-5">
          <h2 className="text-lg font-bold tracking-tight text-ink">{copy.recordingTitle}</h2>
          <div className="mt-4 space-y-5">
            <Field label={copy.acquisitionMode}>
              <Segmented
                label={copy.acquisitionMode}
                options={ACQUISITION_MODES.map((mode) => ({ value: mode, label: acquisitionModeLabel(t, mode), icon: MODE_ICONS[mode] }))}
                value={config.acquisitionMode}
                onChange={(acquisitionMode) => update({ acquisitionMode })}
                columns="sm:grid-cols-2"
              />
              <p className="mt-2 text-sm text-ink-3">{copy.modeDescriptions[config.acquisitionMode]}</p>
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={copy.duration}>
                <Segmented
                  label={copy.duration}
                  options={DURATIONS.map((seconds) => ({ value: seconds, label: copy.durationOptions[seconds] }))}
                  value={config.durationSeconds}
                  onChange={(durationSeconds) => update({ durationSeconds })}
                  columns="grid-cols-3"
                />
              </Field>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink-2">{copy.notes}</span>
                <input value={config.notes} maxLength={500} onChange={(event) => update({ notes: event.target.value })} placeholder={copy.notesPlaceholder} className="field sm:h-10" />
              </label>
            </div>
          </div>
        </ClinicalCard>
      </div>

      <div className="xl:sticky xl:top-6 xl:self-start">
        <ClinicalCard className="p-5">
          <h2 className="text-lg font-bold tracking-tight text-ink">{copy.preparationTitle}</h2>
          <div className="mt-3 space-y-1.5">
            {items.map((key) => (
              <label key={key} className={`flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm ${checklist[key] ? "bg-accent-subtle text-ink" : "text-ink-2 hover:bg-surface-muted"}`}>
                <input type="checkbox" checked={Boolean(checklist[key])} onChange={(event) => onChangeChecklist({ ...checklist, [key]: event.target.checked })} className="h-4 w-4 shrink-0 accent-accent" />
                {copy.checklist[key]}
              </label>
            ))}
          </div>

          {sourceError ? (
            <div role="alert" className="mt-4 rounded-lg border border-status-declining-line bg-status-declining-bg p-3 text-sm text-status-declining">
              <p className="flex items-start gap-2 font-medium">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden /> {copy.sourceErrors[sourceError]}
              </p>
              {config.acquisitionMode === "demo" ? null : (
                <Button variant="secondary" size="sm" className="mt-3" onClick={() => update({ acquisitionMode: "demo" })}>
                  <Activity size={14} aria-hidden /> {copy.switchToDemo}
                </Button>
              )}
            </div>
          ) : null}

          <Button className="mt-4 w-full" onClick={onStart} disabled={!ready || starting}>
            <Activity size={16} aria-hidden /> {starting ? copy.starting : copy.startAssessment}
          </Button>
          {ready ? null : <p className="mt-2 text-center text-xs text-ink-3">{copy.completeChecklist}</p>}
        </ClinicalCard>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink-2">{label}</p>
      {children}
    </div>
  );
}

function ConditionTile({ t, condition, selected, onClick }) {
  const closed = condition.visualCondition === "eyes_closed";
  const { trial } = condition;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex flex-col items-start rounded-xl border p-3 text-left ${selected ? "border-accent bg-accent-subtle ring-1 ring-accent" : "border-line bg-surface hover:border-line-strong"}`}
    >
      <span className="relative block h-28 w-full overflow-hidden rounded-lg sm:h-32" style={{ backgroundColor: closed ? "#577590" : "#E3F0F5" }}>
        {/* The support ring limits the tilt in the static test and is taken out for the dynamic one. */}
        <img src={condition.testType === "static" ? staticBoard : dynamicBoard} alt="" className="absolute inset-x-0 bottom-3 mx-auto w-[82%]" />
        <span className="absolute left-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-surface text-ink">{closed ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}</span>
      </span>
      <span className="mt-3 text-sm font-semibold text-ink">{testTypeLabel(t, condition.testType)}</span>
      <span className="text-sm text-ink-2">{conditionLabel(t, condition.visualCondition)}</span>
      <span className="mt-2 flex items-center gap-1.5 text-xs text-ink-3">
        {trial ? (
          <>
            <Check size={14} className="text-status-improving" aria-hidden />
            {t.assessment.recordedToday}
            <span className="font-semibold tabular-nums" style={{ color: scoreColor(trial.totalScore) }}>
              {formatNumber(trial.totalScore, 0)}
            </span>
          </>
        ) : (
          t.assessment.notRecorded
        )}
      </span>
    </button>
  );
}

function Segmented({ label, options, value, onChange, columns }) {
  return (
    <div role="group" aria-label={label} className={`grid gap-1.5 ${columns}`}>
      {options.map((option) => {
        const Icon = option.icon;
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={`flex min-h-10 items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-sm ${selected ? "border-accent bg-accent-subtle font-medium text-ink ring-1 ring-accent" : "border-line bg-surface text-ink-2 hover:border-line-strong"}`}
          >
            {Icon ? <Icon size={16} className="shrink-0" aria-hidden /> : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

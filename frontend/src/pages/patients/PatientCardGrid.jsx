import { STATUS_TONES } from "../../clinical/palette.js";
import { ScoreRing } from "../../components/clinical/viz/ScoreRing.jsx";
import { StatusBadge } from "../../components/clinical/StatusBadge";
import { pathologyLabel, statusLabel } from "../../i18n/clinicalValues.js";
import { PatientAvatar } from "./PatientAvatar.jsx";

/** Choosing who to work with: one card per patient. `noteFor` adds a line about each at the bottom. */
export function PatientCardGrid({ t, patients, selectedId, onChoose, noteFor }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-3">
      {patients.map((patient) => {
        const selected = patient.id === selectedId;
        return (
          <li key={patient.id}>
            <button
              type="button"
              onClick={() => onChoose(patient.id)}
              aria-pressed={selected}
              className={`flex h-full w-full flex-col gap-4 rounded-2xl bg-surface p-4 text-left shadow-clinical transition hover:-translate-y-0.5 hover:shadow-card sm:p-5 ${selected ? "ring-2 ring-accent" : ""}`}
            >
              <span className="flex w-full items-center gap-3">
                <PatientAvatar name={patient.fullName} status={patient.status} dot={false} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-semibold text-ink">{patient.fullName}</span>
                  <span className="block truncate text-sm text-ink-3">{pathologyLabel(t, patient.pathology)}</span>
                </span>
                <ScoreRing score={patient.latestScore} size={48} stroke={5} />
              </span>
              <span className="mt-auto flex w-full items-center justify-between gap-3">
                {STATUS_TONES[patient.status] ? <StatusBadge tone={STATUS_TONES[patient.status]}>{statusLabel(t, patient.status)}</StatusBadge> : <span />}
                <span className="truncate text-xs text-ink-3">{noteFor(patient)}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

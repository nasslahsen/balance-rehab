import { Button } from "../../components/clinical/Button";
import { ClinicalCard } from "../../components/clinical/ClinicalCard";
import { ScoreRing } from "../../components/clinical/viz/ScoreRing.jsx";
import { pathologyLabel } from "../../i18n/clinicalValues.js";
import { PatientAvatar } from "./PatientAvatar.jsx";

/** Who a trial or an exercise is for, the same line at the top of both, with the way to change it. */
export function PatientBar({ t, patient, detail, onOpenRecord, onChange }) {
  return (
    <ClinicalCard className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
      <PatientAvatar name={patient.fullName} status={patient.status} dot={false} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-semibold leading-6 text-ink">{patient.fullName}</p>
        <p className="truncate text-sm text-ink-3">{[pathologyLabel(t, patient.pathology), detail].filter(Boolean).join(" · ")}</p>
      </div>
      {patient.latestScore == null ? null : <ScoreRing score={patient.latestScore} size={46} stroke={5} label={t.assessment.latestScore} />}
      <div className="flex w-full gap-2 sm:w-auto">
        {onOpenRecord ? (
          <Button variant="secondary" size="sm" className="flex-1" onClick={onOpenRecord}>
            {t.assessment.openRecord}
          </Button>
        ) : null}
        <Button variant="secondary" size="sm" className="flex-1" onClick={onChange}>
          {t.assessment.changePatient}
        </Button>
      </div>
    </ClinicalCard>
  );
}

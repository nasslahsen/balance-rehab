import { useState } from "react";
import { AlertTriangle, ClipboardList } from "lucide-react";

import { Button } from "../../components/clinical/Button";
import { goalLabel, pathologyLabel } from "../../i18n/clinicalValues.js";
import { interpolate } from "../../i18n/index.js";
import { Modal } from "./Modal.jsx";

export function PatientCreatedDialog({ t, patient, onClose, onViewProfile, onStartAssessment }) {
  const copy = t.patientsPage.created;
  return (
    <Modal labelledBy="patient-created-title" onClose={onClose}>
      <div className="border-b border-line p-5">
        <ClipboardList size={20} className="text-accent-ink" aria-hidden />
        <p className="mt-3 text-xs text-ink-3">{patient.patientCode}</p>
        <h2 id="patient-created-title" className="text-lg font-semibold text-ink">
          {copy.title}
        </h2>
        <p className="mt-2 text-sm text-ink-3">{patient.fullName}</p>
      </div>
      <div className="p-5">
        <div className="rounded-lg border border-line bg-surface-muted p-3 text-sm text-ink-3">
          <span className="font-semibold text-ink">{pathologyLabel(t, patient.pathology)}</span>
          {patient.clinicalGoal ? ` · ${goalLabel(t, patient.clinicalGoal)}` : null}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button className="col-span-2" onClick={onStartAssessment}>
            {copy.startAssessment}
          </Button>
          <Button variant="secondary" onClick={onViewProfile}>
            {copy.viewDossier}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {copy.backToList}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function DeletePatientDialog({ t, patient, onConfirm, onClose }) {
  const copy = t.patientsPage.deleteDialog;
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } catch {
      setBusy(false);
    }
  };

  return (
    <Modal labelledBy="patient-delete-title" onClose={busy ? () => {} : onClose}>
      <div className="p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-status-declining-bg text-status-declining">
            <AlertTriangle size={20} />
          </span>
          <div>
            <h2 id="patient-delete-title" className="text-lg font-semibold text-ink">
              {interpolate(copy.title, { name: patient.fullName })}
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink-3">{copy.body}</p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {copy.cancel}
          </Button>
          <Button variant="danger" onClick={confirm} disabled={busy}>
            {busy ? copy.deleting : copy.confirm}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

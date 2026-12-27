import { useMemo } from "react";

import { PatientPicker } from "../patients/PatientPicker.jsx";
import { buildPatientRows } from "./patientHistory.js";

/** Who trains now: the patients by last rehabilitation session, filterable, one click to continue. */
export function PatientStep({ t, patients, assessments, rehabSessions, patientId, onChoosePatient }) {
  const rows = useMemo(() => buildPatientRows(patients, assessments, rehabSessions), [patients, assessments, rehabSessions]);
  return <PatientPicker t={t} rows={rows} selectedId={patientId} filterLabels={t.rehabExercises.patientStep.filters} onChoose={onChoosePatient} />;
}

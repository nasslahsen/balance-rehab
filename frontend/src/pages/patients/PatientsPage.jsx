import { useEffect, useState } from "react";

import { PatientCreatedDialog } from "./PatientDialogs.jsx";
import { PatientDossier } from "./PatientDossier.jsx";
import { PatientFormModal } from "./PatientFormModal.jsx";
import { PatientList } from "./PatientList.jsx";

export function PatientsPage({
  t,
  canWrite,
  patients,
  sessions,
  rehabSessions,
  reports,
  onAddPatient,
  onUpdatePatient,
  onDeletePatient,
  onStartAssessment,
  onStartRehabGame,
  onOpenReport,
  addRequest,
  onAddRequestHandled,
  patientId,
  tab,
  onOpenPatient,
  onTabChange,
  onBackToList,
  onPatientDeleted,
  listQuery,
  onListQueryChange,
  onOpenProgress,
}) {
  const [form, setForm] = useState(null);
  const [createdPatient, setCreatedPatient] = useState(null);

  useEffect(() => {
    if (!addRequest) return;
    if (canWrite) setForm({ patient: null });
    onAddRequestHandled();
  }, [addRequest, canWrite, onAddRequestHandled]);

  const selectedPatient = patientId == null ? null : patients.find((patient) => patient.id === patientId) ?? null;

  const submitForm = async (payload) => {
    if (form.patient) {
      await onUpdatePatient(form.patient.id, payload);
      setForm(null);
    } else {
      const created = await onAddPatient(payload);
      setForm(null);
      setCreatedPatient(created);
    }
  };

  const deletePatient = async (id) => {
    await onDeletePatient(id);
    onPatientDeleted();
  };

  return (
    <>
      {selectedPatient ? (
        <PatientDossier
          key={selectedPatient.id}
          t={t}
          canWrite={canWrite}
          patient={selectedPatient}
          tab={tab}
          onTabChange={(next) => onTabChange(selectedPatient.id, next)}
          sessions={sessions.filter((session) => session.patientId === selectedPatient.id)}
          rehabSessions={rehabSessions.filter((session) => session.patientId === selectedPatient.id)}
          reports={reports.filter((report) => report.patientId === selectedPatient.id)}
          onBack={onBackToList}
          onEdit={() => setForm({ patient: selectedPatient })}
          onDelete={() => deletePatient(selectedPatient.id)}
          onStartAssessment={(protocol) => onStartAssessment(selectedPatient.id, protocol)}
          onStartRehabGame={() => onStartRehabGame(selectedPatient.id)}
          onOpenProgress={() => onOpenProgress(selectedPatient.id)}
          onOpenReport={onOpenReport}
        />
      ) : (
        <PatientList
          t={t}
          canWrite={canWrite}
          patients={patients}
          sessions={sessions}
          rehabSessions={rehabSessions}
          view={listQuery}
          onViewChange={onListQueryChange}
          onOpen={onOpenPatient}
          onAdd={() => setForm({ patient: null })}
        />
      )}

      {form ? <PatientFormModal t={t} patient={form.patient} onSubmit={submitForm} onClose={() => setForm(null)} /> : null}

      {createdPatient ? (
        <PatientCreatedDialog
          t={t}
          patient={createdPatient}
          onClose={() => setCreatedPatient(null)}
          onViewProfile={() => {
            setCreatedPatient(null);
            onOpenPatient(createdPatient.id);
          }}
          onStartAssessment={() => {
            setCreatedPatient(null);
            onStartAssessment(createdPatient.id);
          }}
        />
      ) : null}
    </>
  );
}

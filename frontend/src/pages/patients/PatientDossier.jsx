import { useMemo, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";

import { STATUS_TONES } from "../../clinical/palette.js";
import { visitPlan } from "../../clinical/visitPlan.js";
import { groupVisits } from "../../clinical/visits.js";
import { Button } from "../../components/clinical/Button";
import { PageHeader } from "../../components/clinical/PageHeader";
import { StatusBadge } from "../../components/clinical/StatusBadge";
import { VisitSteps } from "../../components/clinical/VisitSteps.jsx";
import { pathologyLabel, sexLabel, statusLabel } from "../../i18n/clinicalValues.js";
import { formatDate } from "../../i18n/format.js";
import { interpolate } from "../../i18n/index.js";
import { isSimulated } from "../rehabilitation/sessionResult.js";
import { DemoBadge } from "./DemoBadge.jsx";
import { DOSSIER_TABS, normalizeTab } from "./dossierModel.js";
import { PatientAvatar } from "./PatientAvatar.jsx";
import { DeletePatientDialog } from "./PatientDialogs.jsx";
import { ReadOnlyNote } from "./ReadOnlyNote.jsx";
import { OverviewTab } from "./tabs/OverviewTab.jsx";
import { RehabilitationTab } from "./tabs/RehabilitationTab.jsx";
import { ReportsTab } from "./tabs/ReportsTab.jsx";
import { SessionsTab } from "./tabs/SessionsTab.jsx";

/**
 * One patient's file: who they are, where today's visit stands and what comes next (assess, train,
 * report), then their history by tab.
 */
export function PatientDossier({
  t,
  canWrite,
  patient,
  tab,
  onTabChange,
  sessions,
  rehabSessions,
  reports,
  onBack,
  onEdit,
  onDelete,
  onStartAssessment,
  onStartRehabGame,
  onOpenProgress,
  onOpenReport,
}) {
  const copy = t.patientsPage;
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const activeTab = normalizeTab(tab);
  const visits = useMemo(() => groupVisits(sessions), [sessions]);
  const measuredRehab = useMemo(
    () => rehabSessions.filter((session) => !isSimulated(session)).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    [rehabSessions],
  );
  const plan = useMemo(() => visitPlan({ sessions, rehabSessions, reports }), [sessions, rehabSessions, reports]);
  const lastVisit = visits.at(-1);
  const counts = { overview: null, sessions: visits.length, rehabilitation: rehabSessions.length, reports: reports.length };
  const openReport = (session) => onOpenReport({ patient, session }).catch(() => {});
  const identity = [
    patient.patientCode,
    patient.age == null ? null : interpolate(copy.units.years, { value: patient.age }),
    patient.sex ? sexLabel(t, patient.sex) : null,
    patient.pathology ? pathologyLabel(t, patient.pathology) : null,
  ].filter(Boolean);

  return (
    <>
      <PageHeader
        back={{ label: t.patients, onClick: onBack }}
        title={
          <span className="flex items-start gap-4 sm:items-center">
            <PatientAvatar name={patient.fullName} status={patient.status} size="lg" dot={false} plain />
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                {patient.fullName}
                {STATUS_TONES[patient.status] ? <StatusBadge tone={STATUS_TONES[patient.status]}>{statusLabel(t, patient.status)}</StatusBadge> : null}
                {patient.isDemo ? <DemoBadge label={copy.demoBadge} hint={copy.demoBadgeHint} /> : null}
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium tracking-normal">
                {identity.map((item, index) => (
                  <span key={item} className="flex items-center gap-2 tabular-nums">
                    {item}
                    {index < identity.length - 1 ? <span aria-hidden>·</span> : null}
                  </span>
                ))}
              </span>
            </span>
          </span>
        }
        actions={
          <>
            <Button variant="secondary" onClick={onEdit} disabled={!canWrite} aria-label={copy.edit} title={copy.edit} className="w-11 !px-0 sm:w-10">
              <Pencil size={16} aria-hidden />
            </Button>
            <Button variant="secondary" onClick={() => setConfirmingDelete(true)} disabled={!canWrite} aria-label={copy.delete} title={copy.delete} className="w-11 !px-0 sm:w-10">
              <Trash2 size={16} aria-hidden />
            </Button>
          </>
        }
      />
      {canWrite ? null : (
        <div className="mb-4">
          <ReadOnlyNote>{copy.readOnly}</ReadOnlyNote>
        </div>
      )}

      <div className="mb-6">
        <VisitSteps
          t={t}
          plan={plan}
          note={lastVisit && !plan.recordedCount ? interpolate(copy.record.lastVisitOn, { date: formatDate(lastVisit.date) }) : null}
          onAssess={onStartAssessment}
          onTrain={onStartRehabGame}
          onReport={openReport}
        />
      </div>

      <div role="tablist" aria-label={copy.tabsLabel} className="segmented mb-5">
        {DOSSIER_TABS.map((key) => {
          const selected = key === activeTab;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              id={`dossier-tab-${key}`}
              aria-selected={selected}
              aria-controls="dossier-panel"
              onClick={() => onTabChange(key)}
            >
              {copy.tabs[key]}
              {counts[key] == null ? null : <span className="ml-1.5 text-xs tabular-nums opacity-80">{counts[key]}</span>}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id="dossier-panel" aria-labelledby={`dossier-tab-${activeTab}`}>
        {activeTab === "overview" ? (
          <OverviewTab t={t} patient={patient} visits={visits} rehabSessions={measuredRehab} onStartAssessment={() => onStartAssessment()} onShowRehab={() => onTabChange("rehabilitation")} onShowVisits={() => onTabChange("sessions")} onOpenProgress={onOpenProgress} />
        ) : activeTab === "sessions" ? (
          <SessionsTab t={t} visits={visits} sessions={sessions} onOpenReport={openReport} onStartAssessment={() => onStartAssessment()} />
        ) : activeTab === "rehabilitation" ? (
          <RehabilitationTab t={t} rehabSessions={rehabSessions} onStartRehabGame={onStartRehabGame} />
        ) : (
          <ReportsTab t={t} reports={reports} sessions={sessions} onOpenReport={openReport} />
        )}
      </div>

      {confirmingDelete ? <DeletePatientDialog t={t} patient={patient} onConfirm={onDelete} onClose={() => setConfirmingDelete(false)} /> : null}
    </>
  );
}

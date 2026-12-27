import { useMemo } from "react";
import { ChevronRight, Plus, Search } from "lucide-react";

import { STATUS_TONES } from "../../clinical/palette.js";
import { Button } from "../../components/clinical/Button";
import { ClinicalCard } from "../../components/clinical/ClinicalCard";
import { EmptyState } from "../../components/clinical/EmptyState";
import { PageHeader } from "../../components/clinical/PageHeader";
import { ScoreRing } from "../../components/clinical/viz/ScoreRing.jsx";
import { StatusBadge } from "../../components/clinical/StatusBadge";
import { pathologyLabel, statusLabel } from "../../i18n/clinicalValues.js";
import { formatDate } from "../../i18n/format.js";
import { plural } from "../../i18n/index.js";
import { PatientAvatar } from "./PatientAvatar.jsx";
import { Sparkline, TrendIndicator } from "./PatientTrend.jsx";
import { SORTS, STATUS_FILTERS, buildPatientCard, filterPatients, sortPatients, statusCounts } from "./patientModel.js";
import { ReadOnlyNote } from "./ReadOnlyNote.jsx";

// Desktop columns: patient, condition, last assessment, history, score, status, chevron.
const ROW_GRID = "lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_7.5rem_6rem_8rem_7.5rem_1rem] lg:items-center lg:gap-4";

/** The list keeps its view (status, search, sort) in the URL, so Back from a dossier lands on the same view. */
export function PatientList({ t, canWrite, patients, sessions, rehabSessions, view, onViewChange, onOpen, onAdd }) {
  const copy = t.patientsPage;
  const status = STATUS_FILTERS.includes(view.status) ? view.status : "all";
  const query = view.q ?? "";
  const sort = SORTS.includes(view.sort) ? view.sort : "recent";
  const update = (change) => onViewChange({ status, q: query, sort, ...change });

  const cards = useMemo(() => patients.map((patient) => buildPatientCard(patient, sessions, rehabSessions)), [patients, sessions, rehabSessions]);
  const counts = useMemo(() => statusCounts(cards), [cards]);
  const visible = useMemo(() => sortPatients(filterPatients(cards, { query, status }, t), sort, t.localeCode), [cards, query, status, sort, t]);

  return (
    <>
      <PageHeader
        title={t.patients}
        meta={plural(t, copy.patientCount, patients.length)}
        actions={
          <Button variant="banner" onClick={onAdd} disabled={!canWrite}>
            <Plus size={16} aria-hidden /> {copy.addPatient}
          </Button>
        }
      />
      {canWrite ? null : (
        <div className="mb-4">
          <ReadOnlyNote>{copy.readOnly}</ReadOnlyNote>
        </div>
      )}

      <div className="mb-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" size={16} aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(event) => update({ q: event.target.value })}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            className="field pl-9 sm:h-11"
          />
        </div>
        <label className="flex shrink-0 items-center gap-2 text-sm text-ink-3">
          <span className="sr-only sm:not-sr-only">{copy.sortBy}</span>
          <select value={sort} onChange={(event) => update({ sort: event.target.value })} className="field w-[9.75rem] sm:h-11 sm:w-44">
            {SORTS.map((option) => (
              <option key={option} value={option}>
                {copy.sorts[option]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label={copy.statusFilter}>
        <div className="flex w-max gap-1.5">
          {STATUS_FILTERS.map((filter) => {
            const active = status === filter;
            return (
              <button
                key={filter}
                type="button"
                aria-pressed={active}
                onClick={() => update({ status: filter })}
                className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${
                  active ? "border-action bg-action text-on-action" : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink"
                }`}
              >
                {filterLabel(t, filter)}
                <span className={`tabular-nums ${active ? "" : "text-ink-3"}`}>{counts[filter]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {visible.length ? (
        <ClinicalCard className="overflow-hidden">
          <div className={`hidden border-b border-line px-5 py-2.5 text-xs font-medium text-ink-3 ${ROW_GRID}`} aria-hidden>
            <span>{copy.columns.patient}</span>
            <span>{copy.columns.condition}</span>
            <span>{copy.lastAssessment}</span>
            <span>{copy.columns.history}</span>
            <span className="text-right">{copy.columns.score}</span>
            <span>{copy.columns.status}</span>
            <span />
          </div>
          <ul className="divide-y divide-line-soft">
            {visible.map((patient) => (
              <li key={patient.id}>
                <PatientRow t={t} patient={patient} onOpen={() => onOpen(patient.id)} />
              </li>
            ))}
          </ul>
        </ClinicalCard>
      ) : patients.length ? (
        <EmptyState title={copy.noMatchTitle} actionLabel={copy.clearFilters} onAction={() => onViewChange({})} />
      ) : (
        <EmptyState title={copy.emptyTitle} description={canWrite ? null : copy.readOnly} actionLabel={canWrite ? copy.addPatient : undefined} onAction={onAdd} />
      )}
    </>
  );
}

function filterLabel(t, filter) {
  if (filter === "all") return t.patientsPage.filterAll;
  if (filter === "review") return t.patientsPage.filterReview;
  return statusLabel(t, filter);
}

function PatientRow({ t, patient, onOpen }) {
  const hasScore = patient.latestScore != null;
  return (
    <button type="button" onClick={onOpen} className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-muted sm:px-5 ${ROW_GRID}`}>
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <PatientAvatar name={patient.fullName} status={patient.status} dot={false} />
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-semibold text-ink">{patient.fullName}</span>
          <span className="block truncate text-xs text-ink-3 lg:hidden">
            {pathologyLabel(t, patient.pathology)}
            {patient.lastAssessmentAt ? ` · ${formatDate(patient.lastAssessmentAt, { day: "numeric", month: "short" })}` : ""}
          </span>
          <span className="hidden truncate text-xs text-ink-3 lg:block">{patient.patientCode}</span>
        </span>
      </span>
      <span className="hidden truncate text-sm text-ink-2 lg:block">{pathologyLabel(t, patient.pathology)}</span>
      <span className="hidden text-sm text-ink-2 lg:block">
        {patient.lastAssessmentAt ? formatDate(patient.lastAssessmentAt, { day: "numeric", month: "short", year: "numeric" }) : "–"}
      </span>
      <span className="hidden lg:block">
        <Sparkline data={patient.scoreHistory} />
      </span>
      <span className="flex shrink-0 items-center justify-end gap-3">
        <span className="hidden sm:block">{hasScore ? <TrendIndicator t={t} trend={patient.trend} /> : null}</span>
        <ScoreRing score={patient.latestScore} size={46} stroke={5} />
      </span>
      <span className="hidden lg:block">
        {STATUS_TONES[patient.status] ? <StatusBadge tone={STATUS_TONES[patient.status]}>{statusLabel(t, patient.status)}</StatusBadge> : <span className="text-xs text-ink-3">{t.patientsPage.noAssessments}</span>}
      </span>
      <ChevronRight size={16} className="shrink-0 text-ink-3" aria-hidden />
    </button>
  );
}

import { useState } from "react";
import { Search } from "lucide-react";

import { ClinicalCard } from "../../components/clinical/ClinicalCard";
import { interpolate } from "../../i18n/index.js";
import { PATIENT_FILTERS, filterPatientRows } from "../rehabilitation/patientHistory.js";
import { pathologyLabel } from "../../i18n/clinicalValues.js";
import { PatientCardGrid } from "./PatientCardGrid.jsx";

/**
 * Who is this for: the first step of an assessment and of a rehabilitation session. `rows` carry
 * each patient with the days since the last time (`daysSince`), most recent first; `filterLabels`
 * names the filters for what is being started.
 */
export function PatientPicker({ t, rows, selectedId, filterLabels, onChoose }) {
  const copy = t.rehabExercises;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const visible = filterPatientRows(rows, {
    filter,
    query,
    searchFields: (row) => [row.patient.fullName, row.patient.patientCode, pathologyLabel(t, row.patient.pathology)],
  });
  const daysById = Object.fromEntries(rows.map((row) => [row.patient.id, row.daysSince]));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.patientStep.searchPlaceholder} aria-label={copy.patientStep.searchPlaceholder} className="field pl-9 sm:h-10" />
        </div>
        <div className="-mx-4 flex max-w-[calc(100%+2rem)] gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:max-w-none sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label={copy.patientStep.filterLabel}>
          {PATIENT_FILTERS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={`h-10 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${filter === value ? "border-action bg-action text-on-action" : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink"}`}
            >
              {filterLabels[value]}
            </button>
          ))}
        </div>
      </div>

      {visible.length ? (
        <PatientCardGrid t={t} patients={visible.map((row) => ({ ...row.patient, latestScore: row.score }))} selectedId={selectedId} onChoose={onChoose} noteFor={(patient) => daysAgoLabel(copy, daysById[patient.id])} />
      ) : (
        <ClinicalCard className="p-8 text-center">
          <p className="text-sm font-medium text-ink">{query.trim() ? interpolate(copy.patientStep.noMatch, { term: query.trim() }) : copy.patientStep.noPatients}</p>
          {query || filter !== "all" ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
              className="mt-2 text-sm font-medium text-accent-ink hover:underline"
            >
              {copy.patientStep.clearSearch}
            </button>
          ) : null}
        </ClinicalCard>
      )}
    </>
  );
}

function daysAgoLabel(copy, days) {
  if (days == null) return copy.lastSession.none;
  if (days === 0) return copy.lastSession.today;
  if (days === 1) return copy.lastSession.yesterday;
  return interpolate(copy.lastSession.daysAgo, { days });
}

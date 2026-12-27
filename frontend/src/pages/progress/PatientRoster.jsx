import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { scoreColor } from "../../clinical/palette.js";
import { formatNumber } from "../../i18n/format.js";
import { PatientAvatar } from "../patients/PatientAvatar.jsx";
import { isFiniteNumber } from "../patients/patientModel.js";

export function PatientRoster({ t, patients, selectedId, onSelect }) {
  const copy = t.progressPage;
  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return patients;
    return patients.filter((patient) => `${patient.fullName} ${patient.patientCode}`.toLowerCase().includes(needle));
  }, [patients, query]);

  return (
    <>
      <div className="xl:hidden">
        <select
          value={selectedId ?? ""}
          onChange={(event) => onSelect(Number(event.target.value))}
          aria-label={copy.selectPatient}
          className="field"
        >
          {patients.map((patient) => (
            <option key={patient.id} value={patient.id}>
              {patient.fullName} ({patient.patientCode})
            </option>
          ))}
        </select>
      </div>

      <aside className="hidden w-64 shrink-0 xl:flex xl:flex-col xl:gap-3">
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden />
          <input
            type="search"
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="field pl-8 pr-3"
          />
        </div>
        <div className="max-h-[calc(100vh-14rem)] overflow-y-auto rounded-xl bg-surface shadow-clinical">
          {visible.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-ink-3">{copy.noMatch}</p>
          ) : (
            visible.map((patient) => (
              <RosterItem key={patient.id} patient={patient} selected={patient.id === selectedId} onSelect={() => onSelect(patient.id)} />
            ))
          )}
        </div>
      </aside>
    </>
  );
}

function RosterItem({ patient, selected, onSelect }) {
  const hasScore = isFiniteNumber(patient.latestScore);
  const color = scoreColor(hasScore ? patient.latestScore : null);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-center gap-2.5 border-b border-line-soft px-3 py-2.5 text-left last:border-b-0 ${selected ? "bg-accent-subtle shadow-[inset_2px_0_0_theme(colors.accent.DEFAULT)]" : "hover:bg-surface-muted"}`}
    >
      <PatientAvatar name={patient.fullName} status={patient.status} size="sm" />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-sm font-medium ${selected ? "text-accent-ink" : "text-ink"}`}>{patient.fullName}</span>
        <span className="block text-xs text-ink-3">{patient.patientCode}</span>
      </span>
      {hasScore ? (
        <span
          className="shrink-0 text-xs font-semibold tabular-nums"
          style={{ color }}
        >
          {formatNumber(patient.latestScore, 0)}
        </span>
      ) : null}
    </button>
  );
}

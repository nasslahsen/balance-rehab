import { FileText } from "lucide-react";

import { STATUS_TONES, scoreColor } from "../../../clinical/palette.js";
import { REFERENCE_PROTOCOL, recordedProtocols, trialWithChange, visitRomberg } from "../../../clinical/visits.js";
import { ClinicalCard } from "../../../components/clinical/ClinicalCard";
import { EmptyState } from "../../../components/clinical/EmptyState";
import { StatusBadge } from "../../../components/clinical/StatusBadge";
import { Delta } from "../../../components/clinical/viz/Delta.jsx";
import { acquisitionModeLabel, protocolLabel, statusLabel } from "../../../i18n/clinicalValues.js";
import { formatDate, formatNumber } from "../../../i18n/format.js";
import { DataTable } from "../DossierParts.jsx";

const SCORE_TOLERANCE = 2;

/** Every visit on one row, one column per protocol, so a visit's trials are read side by side. */
export function SessionsTab({ t, visits, onOpenReport, onStartAssessment }) {
  const copy = t.patientsPage.record;
  const protocols = recordedProtocols(visits);

  if (!visits.length) {
    return (
      <ClinicalCard className="p-5">
        <EmptyState title={t.patientsPage.sessionsTab.emptyTitle} actionLabel={t.patientsPage.sessionsTab.startAssessment} onAction={onStartAssessment} />
      </ClinicalCard>
    );
  }

  const rows = visits.map((visit, index) => ({ visit, index })).reverse();
  return (
    <ClinicalCard className="overflow-hidden">
      <DataTable
        columns={[copy.visit, ...protocols.map((protocol) => protocolLabel(t, protocol)), { label: copy.rombergArea, align: "right" }, copy.status]}
        minWidth="min-w-[960px]"
      >
        {rows.map(({ visit, index }) => {
          const reference = visit.trials[REFERENCE_PROTOCOL];
          const romberg = visitRomberg(visit);
          const anyTrial = Object.values(visit.trials)[0];
          return (
            <tr key={visit.key} className="hover:bg-surface-muted/60">
              <td className="whitespace-nowrap px-4 first:pl-5 last:pr-5 py-3">
                <span className="block font-medium text-ink">{formatDate(visit.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
                <span className="block text-xs text-ink-3">{acquisitionModeLabel(t, anyTrial.acquisitionMode)}</span>
              </td>
              {protocols.map((protocol) => {
                const { trial, change } = trialWithChange(visits, index, protocol.id);
                return (
                  <td key={protocol.id} className="px-4 first:pl-5 last:pr-5 py-3">
                    {trial ? (
                      <span className="flex items-center gap-3">
                        <span className="w-8 text-base font-semibold tabular-nums" style={{ color: scoreColor(trial.totalScore) }}>
                          {formatNumber(trial.totalScore, 0)}
                        </span>
                        <span className="w-14">
                          <Delta value={change} tolerance={SCORE_TOLERANCE} />
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenReport(trial)}
                          aria-label={`${copy.openReport}: ${protocolLabel(t, protocol)}, ${formatDate(visit.date)}`}
                          title={copy.openReport}
                          className="grid h-7 w-7 place-items-center rounded-md text-ink-3 hover:bg-surface-muted hover:text-ink"
                        >
                          <FileText size={14} aria-hidden />
                        </button>
                      </span>
                    ) : (
                      <span className="text-ink-disabled">–</span>
                    )}
                  </td>
                );
              })}
              <td className="px-4 first:pl-5 last:pr-5 py-3 text-right tabular-nums text-ink-2">{romberg?.area == null ? "–" : formatNumber(romberg.area, 2)}</td>
              <td className="px-4 first:pl-5 last:pr-5 py-3">
                {reference?.status && STATUS_TONES[reference.status] ? <StatusBadge tone={STATUS_TONES[reference.status]}>{statusLabel(t, reference.status)}</StatusBadge> : null}
              </td>
            </tr>
          );
        })}
      </DataTable>
    </ClinicalCard>
  );
}

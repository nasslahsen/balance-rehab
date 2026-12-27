import { FileText } from "lucide-react";

import { scoreColor } from "../../../clinical/palette.js";
import { Button } from "../../../components/clinical/Button";
import { ClinicalCard } from "../../../components/clinical/ClinicalCard";
import { EmptyState } from "../../../components/clinical/EmptyState";
import { protocolLabel } from "../../../i18n/clinicalValues.js";
import { formatDate, formatDateTime, formatNumber } from "../../../i18n/format.js";
import { DataTable } from "../DossierParts.jsx";
import { findSession } from "../dossierModel.js";

export function ReportsTab({ t, reports, sessions, onOpenReport }) {
  const copy = t.patientsPage.reportsTab;
  const columns = copy.columns;

  if (!reports.length) {
    return (
      <ClinicalCard className="p-5">
        <EmptyState title={copy.emptyTitle} description={copy.emptyDesc} />
      </ClinicalCard>
    );
  }

  const sorted = [...reports].sort((a, b) => new Date(b.generatedAt) - new Date(a.generatedAt));

  return (
    <ClinicalCard className="overflow-hidden">
      <DataTable columns={[{ label: columns.code, className: "hidden sm:table-cell" }, { label: columns.generated, className: "hidden sm:table-cell" }, columns.session, { label: t.patientsPage.record.score, align: "right" }, { label: columns.language, className: "hidden sm:table-cell" }, ""]}>
        {sorted.map((report) => {
          const session = findSession(sessions, report.sessionId);
          return (
            <tr key={report.id} className="hover:bg-surface-muted/60">
              <td className="hidden whitespace-nowrap px-4 py-2.5 pl-5 font-medium text-ink sm:table-cell">{report.reportCode}</td>
              <td className="hidden whitespace-nowrap px-4 py-2.5 text-ink-2 sm:table-cell">{formatDateTime(report.generatedAt)}</td>
              <td className="py-2.5 pl-5 pr-4 text-ink-2 sm:pl-4">
                {session ? `${formatDate(session.createdAt)} · ${protocolLabel(t, session)}` : copy.sessionMissing}
              </td>
              <td className="px-4 first:pl-5 last:pr-5 py-2.5 text-right text-base font-semibold tabular-nums" style={{ color: scoreColor(session?.totalScore) }}>
                {session ? formatNumber(session.totalScore, 0) : "–"}
              </td>
              <td className="hidden px-4 py-2.5 text-ink-2 sm:table-cell">{copy.languages[report.language] ?? report.language}</td>
              <td className="px-4 first:pl-5 last:pr-5 py-2.5 text-right">
                <Button variant="secondary" size="sm" onClick={() => onOpenReport(session)} disabled={!session} aria-label={copy.open}>
                  <FileText size={14} aria-hidden /> <span className="hidden sm:inline">{copy.open}</span>
                </Button>
              </td>
            </tr>
          );
        })}
      </DataTable>
    </ClinicalCard>
  );
}

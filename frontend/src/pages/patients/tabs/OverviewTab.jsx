import { useState } from "react";
import { BarChart3, ChevronRight } from "lucide-react";

import { PROTOCOLS, REFERENCE_PROTOCOL, recordedProtocols, trialWithChange, visitRomberg } from "../../../clinical/visits.js";
import { ClinicalCard } from "../../../components/clinical/ClinicalCard";
import { EmptyState } from "../../../components/clinical/EmptyState";
import { Delta } from "../../../components/clinical/viz/Delta.jsx";
import { MeterBar } from "../../../components/clinical/viz/MeterBar.jsx";
import { RombergPair } from "../../../components/clinical/viz/RombergPair.jsx";
import { ScoreRing } from "../../../components/clinical/viz/ScoreRing.jsx";
import { PROTOCOL_COLORS, VisitScoreChart } from "../../../components/clinical/viz/VisitScoreChart.jsx";
import { TOKENS, scoreColor } from "../../../clinical/palette.js";
import { protocolLabel, sideLabel } from "../../../i18n/clinicalValues.js";
import { formatDate, formatNumber } from "../../../i18n/format.js";
import { interpolate, plural } from "../../../i18n/index.js";
import { ExercisePictogram } from "../../rehabilitation/ExercisePictogram.jsx";
import { exerciseText } from "../../rehabilitation/text.js";
import { rombergLabels, rombergRows } from "../../assessment/assessmentFormat.js";
import { bodyMassIndex } from "../patientModel.js";
import { VisitTimeline } from "../VisitTimeline.jsx";

const RECENT_REHAB = 5;
const SCORE_TOLERANCE = 2;

export function OverviewTab({ t, patient, visits, rehabSessions, onStartAssessment, onShowRehab, onShowVisits, onOpenProgress }) {
  const copy = t.patientsPage.record;
  const available = recordedProtocols(visits);
  const [protocolId, setProtocolId] = useState(REFERENCE_PROTOCOL);
  const protocol = available.find((item) => item.id === protocolId) ?? available[0];

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        <ClinicalCard className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold tracking-tight text-ink">{copy.scoreTitle}</h2>
            {available.length > 1 ? (
              <div className="segmented" role="group" aria-label={copy.protocol}>
                {available.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={item.id === protocol.id}
                    onClick={() => setProtocolId(item.id)}
                  >
                    {protocolLabel(t, item)}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          {protocol ? (
            <VisitScoreChart t={t} visits={visits.filter((visit) => visit.trials[protocol.id])} protocols={[{ id: protocol.id, label: protocolLabel(t, protocol), color: PROTOCOL_COLORS[protocol.id] }]} height={300} />
          ) : (
            <EmptyState title={t.patientsPage.overview.noAssessmentsTitle} actionLabel={t.patientsPage.overview.startFirstAssessment} onAction={onStartAssessment} />
          )}
        </ClinicalCard>

        {visits.length || rehabSessions.length ? <History t={t} visits={visits} rehabSessions={rehabSessions} onShowVisits={onShowVisits} onOpenProgress={onOpenProgress} /> : null}

        <RecentRehab t={t} sessions={rehabSessions} onShowAll={onShowRehab} />
      </div>

      <div className="space-y-6">
        <LatestVisit t={t} visits={visits} />
        <Profile t={t} patient={patient} />
      </div>
    </div>
  );
}

function LatestVisit({ t, visits }) {
  const copy = t.patientsPage.record;
  const index = visits.findLastIndex((visit) => visit.trials[REFERENCE_PROTOCOL]);
  if (index < 0) return null;
  const visit = visits[index];
  const { trial, change } = trialWithChange(visits, index, REFERENCE_PROTOCOL);
  const previous = visits.slice(0, index).findLast((item) => item.trials[REFERENCE_PROTOCOL])?.trials[REFERENCE_PROTOCOL] ?? null;
  const romberg = visitRomberg(visit);
  const components = [
    [t.patientsPage.overview.postureScore, trial.postureScore, previous?.postureScore],
    [t.patientsPage.overview.boardStability, trial.boardScore, previous?.boardScore],
  ];

  return (
    <ClinicalCard className="p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold tracking-tight text-ink">{copy.latestVisit}</h2>
        <p className="text-sm text-ink-3">{formatDate(visit.date)}</p>
      </div>
      <p className="mt-0.5 text-xs text-ink-3">{protocolLabel(t, PROTOCOLS[0])}</p>
      <div className="mt-4 flex items-center gap-5">
        <ScoreRing score={trial.totalScore} size={104} label={t.patientsPage.overview.balanceScore} unit={t.patientsPage.units.outOf100} />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-xs text-ink-3">{copy.sincePrevious}</p>
            {change == null ? <p className="text-sm text-ink-3">–</p> : <Delta value={change} tolerance={SCORE_TOLERANCE} className="text-base" />}
          </div>
          {components.map(([label, value, before]) =>
            value == null ? null : (
              <MeterBar key={label} label={label} value={value} text={formatNumber(value, 0)} aside={before == null ? null : <Delta value={value - before} tolerance={SCORE_TOLERANCE} />} />
            ),
          )}
        </div>
      </div>
      <div className="mt-5 border-t border-line-soft pt-4">
        <h3 className="mb-3 text-sm font-semibold text-ink">{t.assessment.romberg.title}</h3>
        {romberg ? (
          <RombergPair rows={rombergRows(t, romberg)} labels={rombergLabels(t)} />
        ) : (
          <p className="text-sm text-ink-3">{copy.noRomberg}</p>
        )}
      </div>
    </ClinicalCard>
  );
}

function Profile({ t, patient }) {
  const copy = t.patientsPage.overview;
  const units = t.patientsPage.units;
  const bmi = bodyMassIndex(patient);
  const withUnit = (template, value) => (value == null ? "–" : interpolate(template, { value: formatNumber(value) }));
  const rows = [
    [copy.dominantSide, sideLabel(t, patient.dominantSide)],
    [copy.height, withUnit(units.cm, patient.heightCm)],
    [copy.weight, withUnit(units.kg, patient.weightKg)],
    [copy.bmi, bmi == null ? "–" : formatNumber(bmi)],
  ];
  return (
    <ClinicalCard className="p-5">
      <h2 className="text-lg font-bold tracking-tight text-ink">{copy.clinicalProfile}</h2>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-ink-3">{label}</dt>
            <dd className="text-sm font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      {patient.clinicalNotes ? (
        <div className="mt-4 border-t border-line-soft pt-3">
          <p className="text-xs text-ink-3">{copy.clinicalNotes}</p>
          <p className="mt-1 text-sm leading-6 text-ink">{patient.clinicalNotes}</p>
        </div>
      ) : null}
    </ClinicalCard>
  );
}

function RecentRehab({ t, sessions, onShowAll }) {
  const copy = t.patientsPage.record;
  if (!sessions.length) return null;
  const recent = sessions.slice(-RECENT_REHAB).reverse();
  return (
    <ClinicalCard>
      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <h2 className="text-lg font-bold tracking-tight text-ink">{copy.recentRehab}</h2>
        <button type="button" onClick={onShowAll} className="inline-flex items-center gap-1 text-sm font-medium text-accent-ink hover:underline">
          {copy.allSessions} <ChevronRight size={14} aria-hidden />
        </button>
      </div>
      <ul className="divide-y divide-line-soft">
        {recent.map((session) => (
          <li key={session.id} className="grid grid-cols-[auto_minmax(0,1fr)_3rem] items-center gap-4 px-5 py-2.5 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,9rem)_3rem]">
            <ExercisePictogram exerciseId={session.gameType} size={36} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-ink">{exerciseText(t, session.gameType).title}</span>
              <span className="block truncate text-xs text-ink-3">
                {t.rehabExercises.difficultyLevels[session.difficulty]} · {formatDate(session.createdAt, { day: "numeric", month: "short" })}
              </span>
            </span>
            <span className="hidden sm:block">
              <MeterBar label="" value={session.score} text="" />
            </span>
            <span className="text-right text-base font-semibold tabular-nums" style={{ color: scoreColor(session.score) }}>
              {formatNumber(session.score, 0)}
            </span>
          </li>
        ))}
      </ul>
    </ClinicalCard>
  );
}

/** Every visit and rehabilitation session on one line, from the first visit to today. */
function History({ t, visits, rehabSessions, onShowVisits, onOpenProgress }) {
  const copy = t.patientsPage.record;
  return (
    <ClinicalCard className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <h2 className="text-lg font-bold tracking-tight text-ink">{copy.historyTitle}</h2>
        <button type="button" onClick={onOpenProgress} className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-ink hover:underline">
          <BarChart3 size={15} aria-hidden /> {copy.openProgress}
        </button>
      </div>
      <div className="mb-3 mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-3">
        <Legend kind="visit" label={plural(t, copy.visitCount, visits.length)} />
        <Legend kind="rehab" label={plural(t, copy.rehabCount, rehabSessions.length)} />
      </div>
      <VisitTimeline t={t} visits={visits} rehabSessions={rehabSessions} onSelectVisit={onShowVisits} />
    </ClinicalCard>
  );
}

function Legend({ kind, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {kind === "visit" ? (
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: TOKENS.goodFill }} aria-hidden />
      ) : (
        <span className="h-2.5 w-0.5 rounded" style={{ backgroundColor: TOKENS.series6 }} aria-hidden />
      )}
      {label}
    </span>
  );
}

import { useMemo, useState } from "react";
import { ArrowUpRight, CalendarCheck, EyeOff, Gauge, TrendingUp } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { COLORS, STATUS_TONES, TOKENS } from "../../clinical/palette.js";
import { REFERENCE_PROTOCOL, groupVisits, recordedProtocols, visitRomberg } from "../../clinical/visits.js";
import { Button } from "../../components/clinical/Button";
import { ClinicalCard } from "../../components/clinical/ClinicalCard";
import { EmptyState } from "../../components/clinical/EmptyState";
import { KpiStrip, KpiTile } from "../../components/clinical/KpiTile";
import { PageHeader } from "../../components/clinical/PageHeader";
import { StatusBadge } from "../../components/clinical/StatusBadge";
import { Delta } from "../../components/clinical/viz/Delta.jsx";
import { PROTOCOL_COLORS, VisitScoreChart } from "../../components/clinical/viz/VisitScoreChart.jsx";
import { pathologyLabel, protocolLabel, statusLabel } from "../../i18n/clinicalValues.js";
import { formatDate, formatNumber } from "../../i18n/format.js";
import { interpolate } from "../../i18n/index.js";
import { PAGE_THEMES } from "../../layout/pageThemes.js";
import { PatientAvatar } from "../patients/PatientAvatar.jsx";
import { PatientRoster } from "./PatientRoster.jsx";
import { SwayByVisit } from "./SwayByVisit.jsx";
import { POSTURE_METRICS } from "./progressModel.js";

const SHORT_DATE = { day: "numeric", month: "short" };

/** The patient the page opens on: the one with the most assessments, whose curves say the most. */
function longestFollowed(patients, sessions) {
  const count = (patient) => sessions.filter((session) => session.patientId === patient.id).length;
  return patients.reduce((best, patient) => (best && count(best) >= count(patient) ? best : patient), null);
}

/**
 * One patient over time, for deciding whether the programme works: each protocol on its own
 * line, the Romberg quotient visit by visit, board sway and posture against their thresholds.
 */
export function ProgressAnalyticsPage({ t, patients, sessions, patientId: routePatientId, onSelectPatient, onOpenRecord, onLoadSession, onOpenReport }) {
  const copy = t.progressPage;
  const patient = patients.find((item) => item.id === routePatientId) ?? longestFollowed(patients, sessions);
  const visits = useMemo(() => (patient ? groupVisits(sessions.filter((session) => session.patientId === patient.id)) : []), [patient, sessions]);

  if (!patient) {
    return (
      <>
        <PageHeader title={t.progressAnalytics} />
        <EmptyState title={copy.noPatientsTitle} description={copy.noPatientsDesc} />
      </>
    );
  }

  return (
    <>
      <PageHeader title={t.progressAnalytics} />
      <div className="flex flex-col items-start gap-6 xl:flex-row">
        <PatientRoster t={t} patients={patients} selectedId={patient.id} onSelect={onSelectPatient} />
        <div className="w-full min-w-0 flex-1 space-y-6">
          <div className="flex flex-wrap items-center gap-4">
            <PatientAvatar name={patient.fullName} status={patient.status} size="lg" dot={false} />
            <div className="min-w-0 flex-1 basis-52">
              <h2 className="flex flex-wrap items-center gap-2 text-xl font-semibold text-ink">
                {patient.fullName}
                {STATUS_TONES[patient.status] ? <StatusBadge tone={STATUS_TONES[patient.status]}>{statusLabel(t, patient.status)}</StatusBadge> : null}
              </h2>
              <p className="text-sm text-ink-3">
                {patient.patientCode} · {pathologyLabel(t, patient.pathology)}
              </p>
            </div>
            <Button variant="secondary" onClick={() => onOpenRecord(patient.id)}>
              {copy.openRecord} <ArrowUpRight size={16} aria-hidden />
            </Button>
          </div>
          {visits.length ? <ProgressBody t={t} visits={visits} onLoadSession={onLoadSession} onOpenReport={(session) => onOpenReport({ patient, session }).catch(() => {})} /> : <EmptyState title={copy.emptyTitle} description={copy.emptyDesc} />}
        </div>
      </div>
    </>
  );
}

function ProgressBody({ t, visits, onLoadSession, onOpenReport }) {
  const copy = t.progressPage;
  const protocols = recordedProtocols(visits);
  const [hidden, setHidden] = useState([]);
  const reference = visits.filter((visit) => visit.trials[REFERENCE_PROTOCOL]?.totalScore != null);
  const first = reference[0]?.trials[REFERENCE_PROTOCOL].totalScore;
  const latest = reference.at(-1)?.trials[REFERENCE_PROTOCOL].totalScore;
  const rombergs = visits.map((visit) => ({ visit, romberg: visitRomberg(visit) })).filter((item) => item.romberg?.area != null);
  const shown = protocols.filter((protocol) => !hidden.includes(protocol.id));

  return (
    <>
      <KpiStrip label={copy.scoreByProtocol}>
        <KpiTile icon={Gauge} tint={PAGE_THEMES.progressAnalytics} label={copy.latestReference} value={latest == null ? "–" : formatNumber(latest)} unit="/ 100" helper={protocolLabel(t, protocols.find((protocol) => protocol.id === REFERENCE_PROTOCOL) ?? { testType: "static", visualCondition: "eyes_open" })} />
        <KpiTile
          icon={TrendingUp}
          label={copy.scoreChange}
          value={reference.length > 1 ? <Delta value={latest - first} tolerance={2} className="!text-3xl !font-extrabold tracking-tight sm:!text-[40px] sm:!leading-[46px]" /> : "–"}
          helper={reference.length > 1 ? interpolate(copy.sinceDate, { date: formatDate(reference[0].date) }) : null}
        />
        <KpiTile icon={CalendarCheck} label={copy.visits} value={visits.length} helper={interpolate(copy.sinceDate, { date: formatDate(visits[0].date) })} />
        <KpiTile icon={EyeOff} label={copy.latestRomberg} value={rombergs.length ? formatNumber(rombergs.at(-1).romberg.area, 2) : "–"} helper={rombergs.length ? formatDate(rombergs.at(-1).visit.date) : copy.noRomberg} />
      </KpiStrip>

      <ClinicalCard className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold tracking-tight text-ink">{copy.scoreByProtocol}</h3>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.patientsPage.record.protocol}>
            {protocols.map((protocol) => {
              const on = !hidden.includes(protocol.id);
              return (
                <button
                  key={protocol.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setHidden((current) => (on ? [...current, protocol.id] : current.filter((id) => id !== protocol.id)))}
                  className={`inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium ${on ? "border-line-strong bg-surface text-ink" : "border-line bg-surface-muted text-ink-3"}`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: on ? PROTOCOL_COLORS[protocol.id] : TOKENS.inkDisabled }} aria-hidden />
                  {protocolLabel(t, protocol)}
                </button>
              );
            })}
          </div>
        </div>
        <VisitScoreChart
          t={t}
          visits={visits}
          protocols={shown.map((protocol) => ({ id: protocol.id, label: protocolLabel(t, protocol), color: PROTOCOL_COLORS[protocol.id], primary: protocol.id === REFERENCE_PROTOCOL }))}
          height={320}
        />
      </ClinicalCard>

      <SwayByVisit t={t} trials={reference.map((visit) => visit.trials[REFERENCE_PROTOCOL])} onLoadSession={onLoadSession} onOpenReport={onOpenReport} />

      <section className="grid gap-6 lg:grid-cols-2">
        <ClinicalCard className="p-5">
          <h3 className="text-lg font-bold tracking-tight text-ink">{copy.rombergByVisit}</h3>
          {rombergs.length ? (
            <div className="mt-4 h-52">
              <ResponsiveContainer initialDimension={{ width: 1, height: 1 }} width="100%" height="100%">
                <BarChart data={rombergs.map(({ visit, romberg }) => ({ label: formatDate(visit.date, SHORT_DATE), date: visit.date, value: romberg.area }))} margin={{ top: 8, right: 28, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke={COLORS.grid} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} minTickGap={12} />
                  <YAxis domain={[0, (max) => Math.ceil(max)]} allowDecimals={false} tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} width={30} />
                  <Tooltip cursor={{ fill: COLORS.cursor }} content={<ValueTooltip format={(value) => formatNumber(value, 2)} />} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                    {rombergs.map((item, index) => (
                      <Cell key={index} fill={TOKENS.series2} fillOpacity={index === rombergs.length - 1 ? 1 : 0.4} />
                    ))}
                  </Bar>
                  <ReferenceLine y={1} stroke={COLORS.ink} strokeDasharray="4 4" label={{ value: "1.0", fill: COLORS.axis, fontSize: 11, position: "right" }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink-3">{copy.noRomberg}</p>
          )}
        </ClinicalCard>
        <BoardSway t={t} visits={reference} />
      </section>

      <section>
        <h3 className="mb-3 text-lg font-bold tracking-tight text-ink">{copy.postureTitle}</h3>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {POSTURE_METRICS.map((metric) => (
            <PostureMetric key={metric.id} t={t} metric={metric} visits={reference} />
          ))}
        </div>
        <p className="mt-2 text-xs text-ink-3">{copy.thresholdsNote}</p>
      </section>
    </>
  );
}

/** Mean AP and ML sway of the reference trial, visit by visit. */
function BoardSway({ t, visits }) {
  const copy = t.progressPage;
  const data = visits
    .map((visit) => visit.trials[REFERENCE_PROTOCOL].results)
    .map((results, index) => ({ label: formatDate(visits[index].date, SHORT_DATE), date: visits[index].date, ap: results?.meanSwayAp ?? null, ml: results?.meanSwayMl ?? null }))
    .filter((point) => point.ap != null || point.ml != null);
  return (
    <ClinicalCard className="p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-bold tracking-tight text-ink">{copy.boardSwayTitle}</h3>
        <div className="flex gap-4 text-xs text-ink-3">
          <Key color={TOKENS.series2} label={t.assessment.axisAp} />
          <Key color={TOKENS.series1} label={t.assessment.axisMl} />
        </div>
      </div>
      {data.length ? (
        <div className="mt-4 h-52">
          <ResponsiveContainer initialDimension={{ width: 1, height: 1 }} width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} minTickGap={12} />
              <YAxis domain={[0, (max) => Math.ceil(max)]} allowDecimals={false} tickFormatter={(value) => interpolate(t.patientsPage.units.cm, { value: formatNumber(value, 0) })} tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} width={40} />
              <Tooltip content={<ValueTooltip format={(value) => interpolate(t.patientsPage.units.cm, { value: formatNumber(value) })} />} />
              <Line dataKey="ap" name={t.assessment.axisAp} stroke={TOKENS.series2} strokeWidth={2} dot={{ r: 2.5 }} connectNulls isAnimationActive={false} />
              <Line dataKey="ml" name={t.assessment.axisMl} stroke={TOKENS.series1} strokeWidth={2} dot={{ r: 2.5 }} connectNulls isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="mt-3 text-sm text-ink-3">{copy.noBoardData}</p>
      )}
    </ClinicalCard>
  );
}

/** One posture indicator per visit, the area under the indicative threshold tinted as in range. */
function PostureMetric({ t, metric, visits }) {
  const copy = t.progressPage;
  const unitTemplate = t.patientsPage.units[metric.unit];
  const withUnit = (value) => interpolate(unitTemplate, { value: formatNumber(value) });
  const data = visits
    .map((visit) => ({ label: formatDate(visit.date, SHORT_DATE), date: visit.date, value: visit.trials[REFERENCE_PROTOCOL].results?.[metric.id] ?? null }))
    .filter((point) => point.value != null);
  const latest = data.at(-1)?.value;
  const within = latest != null && latest <= metric.threshold;
  const top = Math.ceil(Math.max(metric.threshold * 1.6, ...data.map((point) => point.value)));
  return (
    <ClinicalCard className="p-4">
      <p className="text-sm text-ink-2">{copy.metrics[metric.id]}</p>
      <p className={`text-xl font-semibold tabular-nums ${latest == null ? "text-ink-3" : within ? "text-status-improving" : "text-status-follow-up"}`}>{latest == null ? "–" : withUnit(latest)}</p>
      {data.length ? (
        <div className="mt-2 h-24">
          <ResponsiveContainer initialDimension={{ width: 1, height: 1 }} width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
              <ReferenceArea y1={0} y2={metric.threshold} fill={TOKENS.improvingBg} fillOpacity={1} />
              <ReferenceLine y={metric.threshold} stroke={TOKENS.followUpFill} strokeDasharray="3 3" />
              <XAxis dataKey="label" hide />
              <YAxis domain={[0, top]} hide />
              <Tooltip content={<ValueTooltip format={withUnit} />} />
              <Area dataKey="value" stroke={within ? TOKENS.improving : TOKENS.followUp} fill="none" strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="mt-2 text-xs text-ink-3">{copy.noPostureData}</p>
      )}
      <p className="mt-1 text-2xs text-ink-3">{interpolate(copy.thresholdShort, { value: withUnit(metric.threshold) })}</p>
    </ClinicalCard>
  );
}

function ValueTooltip({ active, payload, format }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-card">
      <p className="font-semibold text-ink">{formatDate(point.date)}</p>
      {payload.map((item) => (
        <p key={item.dataKey} className="text-ink-2">
          {item.name && item.name !== "value" ? `${item.name}: ` : ""}
          <span className="font-semibold text-ink">{format(item.value)}</span>
        </p>
      ))}
    </div>
  );
}

function Key({ color, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-0.5 w-4 rounded" style={{ backgroundColor: color }} aria-hidden />
      {label}
    </span>
  );
}

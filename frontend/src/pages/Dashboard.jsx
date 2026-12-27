import { useMemo } from "react";
import { ClipboardCheck, Database, Gamepad2, Gauge, Plus, UserPlus, UsersRound } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { COLORS, STATUS_COLORS, STATUS_TONES, scoreColor } from "../clinical/palette.js";
import { PROTOCOLS, REFERENCE_PROTOCOL, groupVisits } from "../clinical/visits.js";
import { Button } from "../components/clinical/Button";
import { ClinicalCard } from "../components/clinical/ClinicalCard";
import { EmptyState } from "../components/clinical/EmptyState";
import { KpiStrip, KpiTile } from "../components/clinical/KpiTile";
import { PageHeader } from "../components/clinical/PageHeader";
import { ScoreRing } from "../components/clinical/viz/ScoreRing.jsx";
import { StatusBadge } from "../components/clinical/StatusBadge";
import { conditionLabel, pathologyLabel, statusLabel, testTypeLabel } from "../i18n/clinicalValues.js";
import { formatDate, formatNumber } from "../i18n/format.js";
import { interpolate, plural } from "../i18n/index.js";
import { PAGE_THEMES } from "../layout/pageThemes.js";
import { PatientAvatar } from "./patients/PatientAvatar.jsx";
import { TrendIndicator } from "./patients/PatientTrend.jsx";
import { attentionPatients, buildPatientCard } from "./patients/patientModel.js";
import { isSimulated } from "./rehabilitation/sessionResult.js";

const STATUS_ORDER = [
  ["Declining", "declining"],
  ["Follow-up", "follow_up"],
  ["Improving", "improving"],
  ["Stable", "stable"],
];
const TARGET_SCORE = 75;
const REHAB_WEEKS = 8;
const RECENT_LIMIT = 6;
const DAY_MS = 86_400_000;

function greetingKey(hour) {
  if (hour < 12) return "greetingMorning";
  if (hour < 18) return "greetingAfternoon";
  return "greetingEvening";
}

export function Dashboard({ t, canWrite, dashboard, patients, sessions, rehabSessions, clinician, onStartAssessment, onOpenPatient, onOpenPatients, onAddPatient, onLoadDemoData }) {
  const copy = t.dashboardPage;
  // Simulated runs (scripted movement) are kept out of clinic statistics.
  const measuredRehab = useMemo(() => rehabSessions.filter((session) => !isSimulated(session)), [rehabSessions]);
  const rehabWeeks = useMemo(() => weeklyRehabActivity(measuredRehab), [measuredRehab]);
  const rehabThisWeek = useMemo(() => {
    const since = Date.now() - 7 * DAY_MS;
    const recent = measuredRehab.filter((session) => new Date(session.createdAt).getTime() >= since);
    return { count: recent.length, score: mean(recent.map((session) => session.score)) };
  }, [measuredRehab]);
  const attention = useMemo(
    () => attentionPatients(patients.map((patient) => buildPatientCard(patient, sessions, rehabSessions)), Infinity),
    [patients, sessions, rehabSessions],
  );
  const recentVisits = useMemo(() => latestVisits(patients, sessions, RECENT_LIMIT), [patients, sessions]);
  const clinicTrend = useMemo(
    () => (dashboard?.clinicTrend ?? []).map((week) => ({ ...week, week: formatDate(week.week_start, { day: "numeric", month: "short" }) })),
    [dashboard],
  );
  const statuses = STATUS_ORDER.map(([status, key]) => ({ status, value: dashboard?.statusDistribution[key] ?? 0 }));
  const kpis = dashboard?.kpis;
  const now = new Date();

  if (kpis?.total_patients === 0) {
    return (
      <>
        <PageHeader title={interpolate(copy[greetingKey(now.getHours())], { name: clinician.name })} />
        <EmptyState
          icon={Database}
          title={t.emptyClinicTitle}
          description={canWrite ? t.emptyClinicBody : t.emptyClinicReadOnly}
          actionLabel={canWrite ? t.loadDemoData : undefined}
          onAction={() => onLoadDemoData().catch(() => {})}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        large
        metaFirst
        title={interpolate(copy[greetingKey(now.getHours())], { name: clinician.name })}
        meta={formatDate(now, { weekday: "long", day: "numeric", month: "long" })}
        actions={
          <>
            <Button variant="banner" onClick={() => onStartAssessment()}>
              <Plus size={16} aria-hidden /> {t.newAssessment}
            </Button>
            <Button variant="secondary" onClick={onAddPatient}>
              <UserPlus size={16} aria-hidden /> {t.addPatient}
            </Button>
          </>
        }
      />

      <div className="space-y-4 lg:space-y-6">
        <KpiStrip label={copy.overview}>
          <KpiTile icon={UsersRound} tint={PAGE_THEMES.patients} label={t.totalPatients} value={kpis?.total_patients} helper={plural(t, t.kpiActiveThisMonth, kpis?.active_patients ?? 0)} />
          <KpiTile icon={ClipboardCheck} tint={PAGE_THEMES.balanceAssessment} label={t.assessmentsThisWeek} value={kpis?.visits_this_week} helper={plural(t, t.kpiVisitsToday, kpis?.visits_today ?? 0)} />
          <KpiTile
            icon={Gamepad2}
            tint={PAGE_THEMES.rehabGames}
            label={copy.rehabThisWeek}
            value={rehabThisWeek.count}
            helper={rehabThisWeek.score == null ? null : interpolate(copy.averageOutOf100, { score: formatNumber(rehabThisWeek.score, 0) })}
          />
          <KpiTile
            icon={Gauge}
            tint={PAGE_THEMES.progressAnalytics}
            label={t.averageScore}
            value={kpis?.average_score == null ? "–" : formatNumber(kpis.average_score)}
            unit="/ 100"
            delta={kpis ? interpolate(t.pointsChange, { value: `${kpis.trend_direction === "up" ? "+" : "−"}${formatNumber(kpis.trend_value)}` }) : null}
            deltaTone={kpis?.trend_direction === "up" ? "good" : "bad"}
            helper={copy.sinceLastMonth}
          />
        </KpiStrip>

        <section className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-6">
          <ClinicalCard className="flex flex-col">
            <CardTitle title={copy.needsAttention} count={attention.length} />
            {attention.length ? (
              <ul className="divide-y divide-line-soft">
                {attention.slice(0, RECENT_LIMIT).map((patient) => (
                  <li key={patient.id}>
                    <AttentionRow t={t} patient={patient} onOpen={() => onOpenPatient(patient.id)} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 pb-5 text-sm text-ink-3">{copy.needsAttentionNone}</p>
            )}
            {attention.length > RECENT_LIMIT ? (
              <button type="button" onClick={() => onOpenPatients("review")} className="mt-auto border-t border-line-soft px-5 py-3 text-left text-sm font-medium text-accent-ink hover:bg-surface-muted">
                {interpolate(copy.seeAllNeedingReview, { count: attention.length })}
              </button>
            ) : null}
          </ClinicalCard>

          <div className="flex flex-col gap-4 lg:gap-6">
            <ClinicalCard>
              <CardTitle title={copy.patientStatus} />
              <div className="flex items-center gap-6 px-5 pb-4 lg:max-xl:gap-2">
                <div className="relative h-32 w-32 shrink-0 lg:max-xl:h-24 lg:max-xl:w-24">
                  <ResponsiveContainer initialDimension={{ width: 1, height: 1 }} width="100%" height="100%">
                    <PieChart>
                      <Pie data={statuses} dataKey="value" nameKey="status" innerRadius="72%" outerRadius="100%" paddingAngle={2} stroke="none" isAnimationActive={false}>
                        {statuses.map((entry) => (
                          <Cell key={entry.status} fill={STATUS_COLORS[entry.status]} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                    <p className="text-3xl font-semibold leading-none tabular-nums">{kpis?.total_patients ?? "–"}</p>
                  </div>
                </div>
                <ul className="min-w-0 flex-1">
                  {statuses.map((entry) => (
                    <li key={entry.status}>
                      <button
                        type="button"
                        onClick={() => onOpenPatients(entry.status)}
                        className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-sm lg:max-xl:gap-1.5 hover:bg-surface-muted"
                      >
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: STATUS_COLORS[entry.status] }} aria-hidden />
                        <span className="flex-1 truncate text-ink-2">{statusLabel(t, entry.status)}</span>
                        <span className="font-semibold tabular-nums text-ink">{entry.value}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </ClinicalCard>
            <ClinicalCard className="flex flex-1 flex-col">
              <CardTitle title={copy.clinicScore} />
              <div className="h-52 px-2 pb-4 lg:h-auto lg:min-h-52 lg:flex-1 lg:basis-0">
                {clinicTrend.length ? (
                  <ResponsiveContainer initialDimension={{ width: 1, height: 1 }} width="100%" height="100%">
                    <AreaChart data={clinicTrend} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                      <CartesianGrid stroke={COLORS.grid} vertical={false} />
                      <XAxis dataKey="week" tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} minTickGap={24} />
                      <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} width={32} />
                      <Tooltip content={<ScoreTooltip t={t} />} />
                      <ReferenceLine y={TARGET_SCORE} stroke={COLORS.axis} strokeDasharray="4 4" label={{ value: t.clinicalTarget, fill: COLORS.axis, fontSize: 11, position: "insideBottomRight" }} />
                      <Area type="monotone" dataKey="avg_score" stroke={PAGE_THEMES.dashboard.fill} strokeWidth={2.5} fill={PAGE_THEMES.dashboard.fill} fillOpacity={0.12} connectNulls isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="px-3 text-sm text-ink-3">{t.noDataForPeriod}</p>
                )}
              </div>
            </ClinicalCard>
          </div>
        </section>

        <section className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-6">
          <ClinicalCard>
            <CardTitle title={copy.recentVisits} />
            <RecentVisits t={t} visits={recentVisits} onOpen={(patientId) => onOpenPatient(patientId, "sessions")} />
          </ClinicalCard>
          <ClinicalCard className="flex flex-col">
            <CardTitle title={copy.rehabWeeks} />
            <div className="h-64 px-2 pb-4 xl:h-auto xl:min-h-64 xl:flex-1 xl:basis-0">
              <ResponsiveContainer initialDimension={{ width: 1, height: 1 }} width="100%" height="100%">
                <BarChart data={rehabWeeks} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke={COLORS.grid} vertical={false} />
                  <XAxis dataKey="week" tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} minTickGap={16} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} width={28} />
                  <Tooltip cursor={{ fill: COLORS.cursor }} content={<RehabTooltip t={t} />} />
                  <Bar dataKey="count" fill={PAGE_THEMES.rehabGames.fill} radius={[6, 6, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ClinicalCard>
        </section>
      </div>
    </>
  );
}

function CardTitle({ title, count }) {
  return (
    <div className="flex items-center gap-2 px-5 pb-3 pt-4">
      <h2 className="text-lg font-bold tracking-tight text-ink">{title}</h2>
      {count ? <span className="rounded-full bg-status-follow-up-bg px-2 py-0.5 text-xs font-semibold tabular-nums text-status-follow-up">{count}</span> : null}
    </div>
  );
}

const VISIT_COLUMNS = "grid-cols-[minmax(0,1fr)_3rem] sm:grid-cols-[minmax(0,1fr)_repeat(4,4.75rem)_6.5rem]";

/** One row per visit with its four conditions side by side, since a visit is read as a whole. */
function RecentVisits({ t, visits, onOpen }) {
  return (
    <>
      <div className={`hidden items-end gap-x-3 border-b border-line-soft px-5 pb-2 whitespace-nowrap text-2xs leading-4 text-ink-3 sm:grid ${VISIT_COLUMNS}`} aria-hidden>
        <span />
        {PROTOCOLS.map((protocol) => (
          <span key={protocol.id}>
            {testTypeLabel(t, protocol.testType)}
            <br />
            {conditionLabel(t, protocol.visualCondition)}
          </span>
        ))}
      </div>
      <ul className="divide-y divide-line-soft">
        {visits.map(({ patient, visit }) => {
          const reference = visit.trials[REFERENCE_PROTOCOL];
          return (
            <li key={`${patient.id}-${visit.key}`}>
              <button type="button" onClick={() => onOpen(patient.id)} className={`grid w-full items-center gap-x-3 px-5 py-2.5 text-left hover:bg-surface-muted ${VISIT_COLUMNS}`}>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink">{patient.fullName}</span>
                  <span className="block text-xs text-ink-3">{formatDate(visit.date, { weekday: "short", day: "numeric", month: "short" })}</span>
                </span>
                {PROTOCOLS.map((protocol) => {
                  const score = visit.trials[protocol.id]?.totalScore;
                  return (
                    <span key={protocol.id} className={`text-base font-semibold tabular-nums ${protocol.id === REFERENCE_PROTOCOL ? "text-right sm:text-left" : "hidden sm:block"}`} style={{ color: score == null ? undefined : scoreColor(score) }}>
                      {score == null ? <span className="font-normal text-ink-disabled">–</span> : formatNumber(score, 0)}
                    </span>
                  );
                })}
                <span className="hidden sm:block">{reference?.status ? <StatusBadge tone={STATUS_TONES[reference.status] ?? "neutral"}>{statusLabel(t, reference.status)}</StatusBadge> : null}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function latestVisits(patients, sessions, limit) {
  return patients
    .flatMap((patient) => groupVisits(sessions.filter((session) => session.patientId === patient.id)).map((visit) => ({ patient, visit })))
    .sort((a, b) => new Date(b.visit.date) - new Date(a.visit.date))
    .slice(0, limit);
}

function AttentionRow({ t, patient, onOpen }) {
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-surface-muted">
      <PatientAvatar name={patient.fullName} status={patient.status} dot={false} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-ink">{patient.fullName}</span>
        <span className="block truncate text-xs text-ink-3">{pathologyLabel(t, patient.pathology)}</span>
      </span>
      <span className="hidden sm:block">
        <StatusBadge tone={STATUS_TONES[patient.status] ?? "neutral"}>{statusLabel(t, patient.status)}</StatusBadge>
      </span>
      <span className="shrink-0 text-right sm:w-20">
        <TrendIndicator t={t} trend={patient.trend} />
      </span>
      <ScoreRing score={patient.latestScore} size={46} stroke={5} />
    </button>
  );
}

function ScoreTooltip({ t, active, payload, label }) {
  if (!active || !payload?.length) return null;
  const week = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-card">
      <p className="font-semibold text-ink">{label}</p>
      <p className="text-ink-2">
        {t.averageScore}: <span className="font-semibold text-ink">{formatNumber(week.avg_score)}</span>
      </p>
      <p className="text-ink-3">{plural(t, t.dashboardPage.assessmentsCount, week.session_count ?? 0)}</p>
    </div>
  );
}

function RehabTooltip({ t, active, payload, label }) {
  if (!active || !payload?.length) return null;
  const week = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-card">
      <p className="font-semibold text-ink">{label}</p>
      <p className="text-ink-2">{plural(t, t.dashboardPage.sessionsCount, week.count)}</p>
      {week.score == null ? null : <p className="text-ink-3">{interpolate(t.dashboardPage.averageOutOf100, { score: formatNumber(week.score, 0) })}</p>}
    </div>
  );
}

function weeklyRehabActivity(sessions) {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (REHAB_WEEKS * 7 - 1));
  return Array.from({ length: REHAB_WEEKS }, (_, index) => {
    const weekStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index * 7);
    const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7);
    const inWeek = sessions.filter((session) => {
      const date = new Date(session.createdAt);
      return date >= weekStart && date < weekEnd;
    });
    return { week: formatDate(weekStart, { day: "numeric", month: "short" }), count: inWeek.length, score: mean(inWeek.map((session) => session.score)) };
  });
}

function mean(values) {
  const present = values.filter((value) => Number.isFinite(value));
  return present.length ? present.reduce((sum, value) => sum + value, 0) / present.length : null;
}

import { useState } from "react";
import { CheckCircle2, FileText, RotateCcw, Save, UserRound } from "lucide-react";

import { buildSwayTrace, plotExtent } from "../../analysis/swayTrace.js";
import { isSimulated, usesBoard, usesWebcam } from "../../assessment/modes.js";
import { rombergQuotients } from "../../assessment/romberg.js";
import { buildSession } from "../../assessment/session.js";
import { interpretation, postureWarnings, recommendations, stabilityClassLabel } from "../../clinical/narrative.js";
import { TOKENS } from "../../clinical/palette.js";
import { Button } from "../../components/clinical/Button";
import { ClinicalCard } from "../../components/clinical/ClinicalCard";
import { EmptyState } from "../../components/clinical/EmptyState";
import { VisitSteps } from "../../components/clinical/VisitSteps.jsx";
import { StatusBadge } from "../../components/clinical/StatusBadge";
import { MeterBar } from "../../components/clinical/viz/MeterBar.jsx";
import { RombergPair } from "../../components/clinical/viz/RombergPair.jsx";
import { ScoreRing } from "../../components/clinical/viz/ScoreRing.jsx";
import { SwayShape } from "../../components/clinical/viz/SwayShape.jsx";
import { acquisitionModeLabel, protocolLabel } from "../../i18n/clinicalValues.js";
import { formatDate, formatNumber } from "../../i18n/format.js";
import { interpolate } from "../../i18n/index.js";
import { axisLabel, formatMeasure, rombergLabels, rombergRows } from "./assessmentFormat.js";
import { SessionComparison } from "./SessionComparison.jsx";
import { DistanceBars, LeanDirectionRose, SwayDensityMap, SwayLineChart } from "./SwayPlots.jsx";

const IMPRESSION_MAX_LENGTH = 500;
// Below this share of the recorded time covered by board packets, the trial is not a complete test.
const BOARD_COVERAGE_REQUIRED = 0.9;

const BOARD_INDICATORS = [
  ["meanSwayAp", "cm"],
  ["meanSwayMl", "cm"],
  ["meanResultantSway", "cm"],
  ["maxResultantSway", "cm"],
  ["pathLength", "cm"],
  ["swayVelocity", "cmPerSecond"],
  ["ellipseArea95", "cm2", 2],
  ["instabilityEvents", "count", 0],
  ["sensorQuality", "percent"],
];
const POSTURE_INDICATORS = [
  ["trunkDeviation", "degrees"],
  ["shoulderAsymmetry", "percent"],
  ["hipAsymmetry", "percent"],
  ["bodyCenterDeviation", "percent"],
];

/**
 * What one trial showed: the score and how it compares, the shape of the sway, the Romberg pair
 * when the visit has the opposite-vision trial, then the suggestions, every indicator and the
 * sway plots. The clinician's own reading is written next to the score and saved with the trial; once it is
 * saved, the visit card says what comes next.
 */
export function ReviewStep({ t, canWrite, patient, config, recording, sessions, previousSession, savedSession, plan, onSave, onOpenReport, onOpenRecord, onStartRehab, onAssess, onRepeat }) {
  const copy = t.assessment;
  const [impression, setImpression] = useState("");
  const [busy, setBusy] = useState(null);
  const { results, recordedSeconds, recordedAt } = recording;
  const session = savedSession ?? buildSession({ patientId: patient.id, config, results, recordedSeconds, recordedAt, clinicianImpression: impression });
  const trackingInsufficient = usesWebcam(results.acquisitionMode) && results.postureSamples.length < recordedSeconds;
  const boardIncomplete = !savedSession && usesBoard(results.acquisitionMode) && (results.boardSeconds ?? 0) < recordedSeconds * BOARD_COVERAGE_REQUIRED;
  const simulated = isSimulated(results.acquisitionMode);
  const comparable = previousSession != null && !simulated;
  const trace = buildSwayTrace(results);

  const run = async (action, handler) => {
    setBusy(action);
    try {
      await handler(session);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <ClinicalCard className="p-6">
        <div className="grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)_20rem]">
          <ScoreRing score={results.totalBalanceScore} size={132} stroke={12} label={copy.totalBalanceScore} unit={copy.outOf100} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-ink">{patient.fullName}</h2>
              <StatusBadge tone="neutral" dot={false}>
                {stabilityClassLabel(t, results.totalBalanceScore)}
              </StatusBadge>
              {simulated ? <span className="rounded-md bg-signal-simulated/25 px-1.5 py-0.5 text-xs font-medium text-signal-simulated-ink">{copy.simulatedBadge}</span> : null}
            </div>
            <p className="mt-1 text-sm text-ink-3">
              {[protocolLabel(t, session), acquisitionModeLabel(t, results.acquisitionMode), formatMeasure(t, session.durationSeconds, "seconds", 0), formatDate(session.createdAt)].join(" · ")}
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-ink">{interpretation(t, results, session)}</p>
          </div>
          {savedSession ? (
            <div className="flex flex-col gap-3 lg:border-l lg:border-line-soft lg:pl-6">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-status-improving">
                <CheckCircle2 size={18} aria-hidden /> {copy.sessionSaved}
              </p>
              {savedSession.clinicianImpression ? <p className="text-sm leading-6 text-ink">{savedSession.clinicianImpression}</p> : null}
              <Button variant="secondary" className="mt-auto" onClick={onOpenRecord}>
                <UserRound size={16} aria-hidden /> {copy.openPatientRecord}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2 lg:border-l lg:border-line-soft lg:pl-6">
              <label className="text-sm font-medium text-ink-2" htmlFor="clinician-impression">
                {copy.impressionLabel}
              </label>
              <textarea id="clinician-impression" rows={3} maxLength={IMPRESSION_MAX_LENGTH} value={impression} onChange={(event) => setImpression(event.target.value)} placeholder={copy.impressionPlaceholder} className="field" />
              <Button onClick={() => run("save", onSave)} disabled={!canWrite || boardIncomplete || busy != null}>
                <Save size={16} aria-hidden /> {busy === "save" ? copy.saving : copy.saveSession}
              </Button>
              {canWrite ? null : <p className="text-center text-xs text-status-follow-up">{copy.saveUnavailableOffline}</p>}
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" size="sm" onClick={onRepeat} disabled={busy != null}>
                  <RotateCcw size={16} aria-hidden /> {copy.repeatTrial}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => run("report", onOpenReport)} disabled={boardIncomplete || busy != null} aria-label={copy.openReport}>
                  <FileText size={16} aria-hidden /> {busy === "report" ? copy.preparingShort : copy.reportShort}
                </Button>
              </div>
            </div>
          )}
        </div>
      </ClinicalCard>

      {savedSession ? <VisitSteps t={t} plan={plan} note={simulated ? t.visitSteps.simulatedNote : null} onAssess={onAssess} onTrain={onStartRehab} onReport={(trial) => onOpenReport(trial)} /> : null}

      {trackingInsufficient ? (
        <Warning title={copy.trackingInsufficientTitle} detail={interpolate(copy.trackingInsufficientDescription, { count: results.postureSamples.length })} />
      ) : null}
      {boardIncomplete ? (
        <Warning title={copy.boardIncompleteTitle} detail={interpolate(copy.boardIncompleteDescription, { seconds: Math.floor(results.boardSeconds ?? 0), duration: Math.round(recordedSeconds) })} />
      ) : null}

      <section className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <ClinicalCard className="p-5">
          <h3 className="text-lg font-bold tracking-tight text-ink">{copy.swayShapeTitle}</h3>
          {trace.samples.length ? (
            <>
              <div className="mx-auto mt-2 max-w-[380px]">
                <SwayShape
                  samples={trace.samples}
                  ellipse={trace.ellipse}
                  extent={plotExtent(trace)}
                  labels={{ title: copy.trajectoryTitle, anterior: copy.anteriorShort, posterior: copy.posteriorShort, ml: axisLabel(t, copy.axisMl, trace.unit), ap: axisLabel(t, copy.axisAp, trace.unit) }}
                />
              </div>
              <dl className="mx-auto mt-4 grid max-w-md grid-cols-3 gap-2 border-t border-line-soft pt-4 text-center">
                <Figure label={copy.indicators.meanSwayAp} value={formatMeasure(t, results.meanSwayAp, trace.unit === "%" ? "percent" : "cm")} />
                <Figure label={copy.indicators.meanSwayMl} value={formatMeasure(t, results.meanSwayMl, trace.unit === "%" ? "percent" : "cm")} />
                <Figure label={copy.indicators.ellipseArea95} value={formatMeasure(t, results.ellipseArea95, "cm2", 1)} />
              </dl>
            </>
          ) : (
            <p className="mt-3 text-sm text-ink-3">{copy.noSamplesTitle}</p>
          )}
        </ClinicalCard>

        <div className="flex flex-col gap-6">
          <RombergCard t={t} session={session} sessions={sessions} />

          <ClinicalCard className={`p-5 ${comparable ? "flex-1" : ""}`}>
            <h3 className="text-lg font-bold tracking-tight text-ink">{copy.comparisonTitle}</h3>
            {comparable ? (
              <SessionComparison t={t} results={results} previousSession={previousSession} />
            ) : (
              <p className="mt-3 text-sm text-ink-3">{copy.noComparison}</p>
            )}
          </ClinicalCard>
          {/* Without an earlier trial to compare, the reading takes the comparison's place. */}
          {comparable ? null : <ClinicalReading t={t} results={results} session={session} cardClassName="flex-1" />}
        </div>
      </section>

      {comparable ? <ClinicalReading t={t} results={results} session={session} className="lg:columns-2 lg:gap-8" /> : null}

      <ClinicalCard className="p-5">
        <h3 className="text-lg font-bold tracking-tight text-ink">{copy.indicatorsTitle}</h3>
        <div className="mt-4 grid gap-8 lg:grid-cols-3">
          <div className="space-y-4">
            <p className="text-sm font-medium text-ink-2">{copy.groupScores}</p>
            {[
              ["totalBalanceScore", results.totalBalanceScore],
              ["postureStabilityScore", results.postureStabilityScore],
              ["boardStabilityScore", results.boardStabilityScore],
            ].map(([key, value]) => (value == null ? null : <MeterBar key={key} label={copy.indicators[key]} value={value} text={formatNumber(value, 0)} />))}
          </div>
          <IndicatorList t={t} title={copy.groupBoard} rows={BOARD_INDICATORS} results={results} />
          <IndicatorList t={t} title={copy.groupPosture} rows={POSTURE_INDICATORS} results={results} />
        </div>
      </ClinicalCard>

      <SwayPlots t={t} trace={trace} />

      <p className="text-xs leading-5 text-ink-3">{copy.estimatedDisclaimer}</p>
    </div>
  );
}

function ClinicalReading({ t, results, session, className = "", cardClassName = "" }) {
  return (
    <ClinicalCard className={`p-5 ${cardClassName}`}>
      <h3 className="text-lg font-bold tracking-tight text-ink">{t.assessment.narrativeTitle}</h3>
      <ul className={`mt-3 ${className}`}>
        {[...(results.postureStabilityScore != null ? postureWarnings(t, results) : []), ...recommendations(t, results, session)].map((item) => (
          <li key={item} className="mb-2 flex break-inside-avoid gap-2.5 text-sm leading-6 text-ink last:mb-0">
            <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
            {item}
          </li>
        ))}
      </ul>
    </ClinicalCard>
  );
}

function Warning({ title, detail }) {
  return (
    <ClinicalCard tone="attention" className="p-4">
      <p className="text-sm font-semibold text-status-follow-up">{title}</p>
      <p className="mt-1 text-sm text-status-follow-up">{detail}</p>
    </ClinicalCard>
  );
}

function Figure({ label, value }) {
  return (
    <div>
      <dt className="text-2xs leading-4 text-ink-3">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function IndicatorList({ t, title, rows, results }) {
  const available = rows.filter(([key]) => results[key] != null);
  if (!available.length) return <div />;
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-ink-2">{title}</p>
      <dl className="divide-y divide-line-soft">
        {available.map(([key, unit, digits]) => (
          <div key={key} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
            <dt className="text-ink-2">{t.assessment.indicators[key]}</dt>
            <dd className="font-semibold tabular-nums text-ink">{formatMeasure(t, results[key], unit, digits ?? 1)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Romberg pair against the opposite-vision trial of the same visit, or how to obtain it. */
function RombergCard({ t, session, sessions }) {
  const copy = t.assessment.romberg;
  const romberg = session.results?.ellipseArea95 == null ? null : rombergQuotients(session, sessions);
  const [open, closed] = romberg ? (session.visualCondition === "eyes_closed" ? [romberg.partner.results, session.results] : [session.results, romberg.partner.results]) : [];
  return (
    <ClinicalCard className="p-5">
      <h3 className="text-lg font-bold tracking-tight text-ink">{copy.title}</h3>
      {romberg ? (
        <div className="mt-4">
          <RombergPair rows={rombergRows(t, { open, closed, area: romberg.area, velocity: romberg.velocity })} labels={rombergLabels(t)} />
          <p className="mt-4 text-xs leading-5 text-ink-3">{copy.interpretation}</p>
        </div>
      ) : (
        <p className="mt-3 text-sm leading-6 text-ink-3">{session.results?.ellipseArea95 == null ? copy.needsBoard : session.id == null ? copy.noPair : copy.noPairSaved}</p>
      )}
    </ClinicalCard>
  );
}

function SwayPlots({ t, trace }) {
  const copy = t.assessment;
  if (!trace.samples.length) {
    return <EmptyState title={copy.noSamplesTitle} description={copy.noSamplesDescription} />;
  }
  const { samples, unit } = trace;
  return (
    <ClinicalCard className="p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-lg font-bold tracking-tight text-ink">{copy.posturographyTitle}</h3>
        <p className="text-xs text-ink-3">{trace.simulated ? copy.simulatedPlotsNotice : unit === "%" ? copy.webcamPlotsNotice : copy.boardPlotsNotice}</p>
      </div>
      <div className="mt-4 grid gap-8 md:grid-cols-3">
        <Plot title={copy.densityTitle}>
          <SwayDensityMap t={t} samples={samples} extent={plotExtent(trace)} />
        </Plot>
        <Plot title={copy.directionTitle}>
          <LeanDirectionRose t={t} samples={samples} />
        </Plot>
        <Plot title={copy.distanceTitle}>
          <DistanceBars t={t} samples={samples} unit={unit} />
        </Plot>
      </div>
      <p className="mb-2 mt-8 text-sm font-medium text-ink-2">{copy.apMlOverTimeTitle}</p>
      <div className="h-64">
        <SwayLineChart
          t={t}
          samples={samples}
          yLabel={axisLabel(t, copy.displacement, unit)}
          series={[
            { dataKey: "ap", name: copy.axisAp, color: TOKENS.series2 },
            { dataKey: "ml", name: copy.axisMl, color: TOKENS.series1 },
          ]}
        />
      </div>
      <div className="mt-2 flex justify-center gap-5 text-xs text-ink-3">
        <Key color={TOKENS.series2} label={copy.axisAp} />
        <Key color={TOKENS.series1} label={copy.axisMl} />
      </div>
    </ClinicalCard>
  );
}

function Plot({ title, children }) {
  return (
    <div className="flex flex-col">
      <p className="mb-3 text-sm font-medium text-ink-2">{title}</p>
      <div className="mx-auto w-full max-w-[22rem] flex-1">{children}</div>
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

import { CheckCircle2, ClipboardCheck, X } from "lucide-react";

import { Button } from "../../components/clinical/Button";
import { COLORS, TOKENS } from "../../clinical/palette.js";
import { formatNumber } from "../../i18n/format.js";
import { isSimulated, usesBoard, usesWebcam } from "../../assessment/modes.js";
import { LiveTracePlot } from "./LiveTracePlot.jsx";
import { axisLabel, clampPercent, formatMeasure } from "./assessmentFormat.js";

const INDICATOR_LIMITS = { cm: 5, "%": 10, degrees: 10 };

export function LiveSidebar({ t, mode, frame: liveFrame, poseState, cameraActive, phase, ready, onEnd, onCancel }) {
  const recording = phase === "recording";
  const readiness = poseState?.readiness;
  // Before recording, the pose model can still guess a body in an empty or partial view: no scores from it.
  const awaitingBody = usesWebcam(mode) && !recording && phase !== "complete" && !readiness?.fullBodyVisible;
  const cameraOnly = usesWebcam(mode) && !usesBoard(mode);
  const frame = awaitingBody ? withoutPose(liveFrame, cameraOnly) : liveFrame;
  const checks = [
    ...(usesWebcam(mode)
      ? [
          [t.assessment.checkCamera, cameraActive],
          [t.assessment.checkPoseModel, Boolean(readiness?.modelActive)],
          [t.assessment.checkFullBody, Boolean(readiness?.fullBodyVisible)],
        ]
      : []),
    ...(usesBoard(mode)
      ? [
          [t.assessment.checkBoardConnected, Boolean(frame?.boardConnected)],
          [t.assessment.checkBoardStreaming, frame?.boardSampleCount > 0],
        ]
      : []),
    ...(isSimulated(mode) ? [[t.assessment.checkSimulated, true]] : []),
  ];
  const scores = [
    [t.assessment.liveBalance, frame?.balance, COLORS.teal],
    ...(usesWebcam(mode) || isSimulated(mode) ? [[t.assessment.livePosture, frame?.posture, COLORS.blue]] : []),
    ...(usesBoard(mode) || isSimulated(mode) ? [[t.assessment.liveBoard, frame?.boardStability, COLORS.green]] : []),
  ];
  const unit = frame?.unit ?? "cm";
  const badge = recording
    ? ["bg-status-declining-bg text-status-declining", t.assessment.statusRecording]
    : ready
      ? ["bg-status-improving-bg text-status-improving", t.assessment.statusReady]
      : ["bg-status-follow-up-bg text-status-follow-up", t.assessment.statusCalibrating];

  return (
    <aside className="flex min-h-0 flex-col overflow-hidden rounded-xl bg-surface shadow-clinical">
      <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-3">
        <h2 className="text-sm font-semibold text-ink">{t.assessment.liveBiomechanics}</h2>
        <span className={`rounded-full px-2.5 py-1 text-2xs font-semibold ${badge[0]}`}>{badge[1]}</span>
      </div>

      <div className="min-h-0 flex-1 divide-y divide-line-soft overflow-y-auto">
        <SidebarSection title={t.assessment.sessionChecks}>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            {checks.map(([label, active]) => (
              <div key={label} className="flex min-w-0 items-center gap-2">
                <CheckCircle2 size={14} className={active ? "shrink-0 text-rehab-teal" : "shrink-0 text-ink-disabled"} />
                <span className={`truncate text-xs ${active ? "text-ink" : "text-ink-3"}`}>{label}</span>
              </div>
            ))}
          </div>
        </SidebarSection>

        <SidebarSection title={t.assessment.liveScores}>
          <HeroScore label={scores[0][0]} value={scores[0][1]} color={scores[0][2]} />
          {scores.length > 1 ? (
            <div className="mt-4 space-y-3">
              {scores.slice(1).map(([label, value, color]) => (
                <CompactScore key={label} label={label} value={value} color={color} />
              ))}
            </div>
          ) : null}
        </SidebarSection>

        {usesWebcam(mode) ? (
          <SidebarSection title={t.assessment.liveTrace}>
            <div className="h-40">
              {frame?.trace.length ? (
                <LiveTracePlot t={t} trace={frame.trace} unit={unit} label={t.assessment.liveTrace} />
              ) : (
                <p className="grid h-full place-items-center rounded-lg border border-dashed border-line text-center text-xs font-semibold text-ink-3">{t.assessment.liveTraceEmpty}</p>
              )}
            </div>
          </SidebarSection>
        ) : null}

        <SidebarSection title={t.assessment.bodyControl}>
          <div className="space-y-2">
            <ControlIndicator label={axisLabel(t, t.assessment.axisAp, unit)} value={frame?.ap} limit={INDICATOR_LIMITS[unit]} display={formatMeasure(t, frame?.ap, unit === "%" ? "percent" : "cm")} />
            <ControlIndicator label={axisLabel(t, t.assessment.axisMl, unit)} value={frame?.ml} limit={INDICATOR_LIMITS[unit]} display={formatMeasure(t, frame?.ml, unit === "%" ? "percent" : "cm")} />
            {frame?.trunkInclination != null ? (
              <ControlIndicator label={t.assessment.trunkAlignment} value={frame.trunkInclination} limit={INDICATOR_LIMITS.degrees} display={formatMeasure(t, frame.trunkInclination, "degrees")} />
            ) : null}
          </div>
        </SidebarSection>
      </div>

      <div className="border-t border-line bg-surface p-3">
        {recording || phase === "complete" ? (
          <Button className="min-h-11 w-full justify-center" onClick={onEnd} disabled={phase === "complete"}>
            <ClipboardCheck size={16} /> {t.assessment.endAssessment}
          </Button>
        ) : (
          <Button variant="secondary" className="min-h-11 w-full justify-center" onClick={onCancel}>
            <X size={16} /> {t.assessment.backToSetup}
          </Button>
        )}
      </div>
    </aside>
  );
}

/** The frame without what the camera measures; the sway trace goes too when it is the camera's own. */
function withoutPose(frame, cameraOnly) {
  if (!frame) return frame;
  const hidden = { ...frame, balance: null, posture: null, trunkInclination: null };
  return cameraOnly ? { ...hidden, ap: null, ml: null, trace: [] } : hidden;
}

function SidebarSection({ title, children }) {
  return (
    <section className="px-4 py-4">
      <p className="mb-3 text-xs font-medium text-ink-3">{title}</p>
      {children}
    </section>
  );
}

function HeroScore({ label, value, color }) {
  return (
    <div>
      <p className="flex items-baseline gap-2">
        <span className="text-4xl font-semibold tabular-nums text-ink">{formatNumber(value, 0)}</span>
        <span className="text-sm text-ink-3">/ 100</span>
      </p>
      <p className="mt-0.5 text-sm font-medium text-ink-2">{label}</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line-soft">
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${clampPercent(value)}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

function CompactScore({ label, value, color }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-ink-2">{label}</span>
        <span className="font-semibold tabular-nums text-ink">{formatNumber(value, 0)}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line-soft">
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${clampPercent(value)}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

function ControlIndicator({ label, value, limit, display }) {
  const numeric = Number(value ?? 0);
  const position = 50 + Math.max(-45, Math.min(45, (numeric / limit) * 45));
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
        <span className="text-ink-2">{label}</span>
        <span className="text-ink-3 tabular-nums">{display}</span>
      </div>
      <div className="relative h-1.5 rounded-full bg-line-soft">
        <span className="absolute inset-y-0 left-1/2 w-[30%] -translate-x-1/2 rounded-full" style={{ backgroundColor: TOKENS.accentSubtle }} aria-hidden />
        <span className="absolute inset-y-[-3px] left-1/2 w-px bg-line-strong" aria-hidden />
        {value == null ? null : <span className="absolute top-1/2 h-3.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink" style={{ left: `${position}%` }} />}
      </div>
    </div>
  );
}

import { MeterBar } from "../../components/clinical/viz/MeterBar.jsx";
import { formatNumber } from "../../i18n/format.js";
import { interpolate } from "../../i18n/index.js";
import { indicatorsFor, reactionLimitMs } from "./engine/index.js";
import { formatMilliseconds, formatPercent, formatSeconds } from "./text.js";

const QUALITY_FIELDS = { accuracy: "accuracy", stability: "stability", smoothness: "smoothness", reaction: "reactionTimeMs" };

export function ScorePanel({ copy, result }) {
  const spec = indicatorsFor(result.gameType);
  const bars = [
    [copy.metrics.success, result.successRate],
    ...spec.quality.filter((name) => name !== "reaction").map((name) => [copy.metrics[name], result[QUALITY_FIELDS[name]]]),
  ].filter(([, value]) => value != null);
  const details = [
    [copy.metrics.reaction, result.reactionTimeMs, formatMilliseconds(copy, result.reactionTimeMs)],
    [copy.metrics.heldTime, spec.counts ? null : result.heldSeconds, formatSeconds(copy, Math.round(result.heldSeconds ?? 0))],
    [copy.metrics.tracking, result.trackingQuality, formatPercent(copy, result.trackingQuality)],
    [copy.metrics.zoneExits, result.exits, formatNumber(result.exits, 0)],
    [copy.metrics.targetsHit, result.targetsHit, formatNumber(result.targetsHit, 0)],
    [copy.metrics.targetsMissed, result.targetsMissed, formatNumber(result.targetsMissed, 0)],
  ].filter(([, value]) => value != null);

  return (
    <div>
      <div className="mt-4 space-y-4">
        {bars.map(([label, value]) => (
          <MeterBar key={label} label={label} value={value} text={formatPercent(copy, value)} />
        ))}
      </div>
      {details.length ? (
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line-soft pt-4">
          {details.map(([label, , text]) => (
            <div key={label}>
              <dt className="text-xs text-ink-3">{label}</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{text}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <ScoreExplanation copy={copy} result={result} />
      <p className="mt-3 text-xs leading-5 text-ink-3">{copy.review.diagnosticLimit}</p>
    </div>
  );
}

/** The formula and what each indicator of this exercise means, one sentence each. */
export function ScoreExplanation({ copy, result }) {
  const spec = indicatorsFor(result.gameType);
  const how = copy.review.how;
  const limitMs = reactionLimitMs(result.gameType, result.difficulty);
  const qualityText = (name) => {
    if (name === "reaction") return interpolate(how.quality.reaction, { limit: formatNumber((limitMs ?? 0) / 1000, 1) });
    if (name === "stability" && result.gameType === "squat_trainer") return how.quality.stabilitySideways;
    return how.quality[name];
  };
  return (
    <details className="mt-4 rounded-lg border border-line bg-surface-muted p-3 text-xs leading-5 text-ink-2">
      <summary className="cursor-pointer text-sm font-medium text-ink">{how.title}</summary>
      <p className="mt-2">{how.formula}</p>
      <p className="mt-1">{how.success[spec.unit]}</p>
      <p className="mt-1">{how.qualityIntro}</p>
      <ul className="ml-4 list-disc">
        {spec.quality.map((name) => (
          <li key={name}>{qualityText(name)}</li>
        ))}
      </ul>
    </details>
  );
}

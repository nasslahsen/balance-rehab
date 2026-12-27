import { useEffect, useState } from "react";

import { ellipseOutline } from "../../analysis/predictionEllipse.js";
import { buildSwayTrace, plotExtent } from "../../analysis/swayTrace.js";
import { TOKENS, scoreColor, scoreFill } from "../../clinical/palette.js";
import { ClinicalCard } from "../../components/clinical/ClinicalCard";
import { formatDate, formatNumber } from "../../i18n/format.js";
import { interpolate } from "../../i18n/index.js";

const MAX_VISITS = 8;
const RADIUS = 50;

/**
 * The path of the board at each visit, all drawn at one scale, so that a steadier patient shows as
 * a smaller shape. `trials` are the reference trials, oldest first; the session list carries no
 * samples, so `onLoadSession` reads them.
 */
export function SwayByVisit({ t, trials, onLoadSession, onOpenReport }) {
  const copy = t.progressPage.swayByVisit;
  const measured = trials.filter((trial) => trial.results?.ellipseArea95 != null).slice(-MAX_VISITS);
  const recorded = measured.length > 1 ? measured : [];
  const key = recorded.map((trial) => trial.id).join(",");
  const [loaded, setLoaded] = useState({ key: null, traces: {} });

  useEffect(() => {
    let cancelled = false;
    const ids = key ? key.split(",").map(Number) : [];
    Promise.all(
      ids.map((id) =>
        onLoadSession(id)
          .then((session) => [id, buildSwayTrace(session.results)])
          .catch(() => [id, null]),
      ),
    ).then((entries) => {
      if (!cancelled) setLoaded({ key, traces: Object.fromEntries(entries) });
    });
    return () => {
      cancelled = true;
    };
  }, [key, onLoadSession]);

  if (!recorded.length) return null;
  const traces = loaded.key === key ? loaded.traces : {};
  const drawn = Object.values(traces).filter((trace) => trace?.source === "board");
  const extent = drawn.length ? Math.max(...drawn.map(plotExtent)) : 1;

  return (
    <ClinicalCard className="p-5">
      <h3 className="text-lg font-bold tracking-tight text-ink">{copy.title}</h3>
      <p className="mt-1 text-sm text-ink-3">{copy.description}</p>
      <ol className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {recorded.map((trial) => (
          <li key={trial.id}>
            <button
              type="button"
              onClick={() => onOpenReport(trial)}
              aria-label={interpolate(copy.openReport, { date: formatDate(trial.createdAt) })}
              className="w-full rounded-2xl border border-line bg-surface p-3 text-left transition-colors hover:border-line-strong hover:bg-surface-muted"
            >
              <span className="flex items-baseline justify-between gap-2 text-sm">
                <span className="text-ink-2">{formatDate(trial.createdAt, { day: "numeric", month: "short" })}</span>
                <span className="text-lg font-bold tabular-nums" style={{ color: scoreColor(trial.totalScore) }}>
                  {formatNumber(trial.totalScore, 0)}
                </span>
              </span>
              <Shape trace={traces[trial.id]} extent={extent} color={scoreFill(trial.totalScore)} />
              <span className="block text-center text-xs font-semibold tabular-nums text-ink">
                {interpolate(t.patientsPage.units.cm2, { value: formatNumber(trial.results.ellipseArea95, 0) })}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </ClinicalCard>
  );
}

function Shape({ trace, extent, color }) {
  const scale = RADIUS / extent;
  const path = (points) => points.map(({ ap, ml }, index) => `${index ? "L" : "M"}${(ml * scale).toFixed(1)} ${(-ap * scale).toFixed(1)}`).join("");
  return (
    <svg viewBox="-54 -54 108 108" className="mx-auto my-1 block w-full max-w-[11rem]" aria-hidden>
      <path d="M-50 0H50M0 -50V50" stroke={TOKENS.line} />
      {trace?.ellipse ? <path d={`${path(ellipseOutline(trace.ellipse))}Z`} fill={color} fillOpacity="0.35" stroke={color} strokeWidth="1.2" /> : null}
      {trace?.samples.length > 1 ? <path d={path(trace.samples)} fill="none" stroke={TOKENS.ink} strokeWidth="1" strokeLinejoin="round" /> : null}
    </svg>
  );
}

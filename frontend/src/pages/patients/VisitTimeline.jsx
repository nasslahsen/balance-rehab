import { useLayoutEffect, useRef, useState } from "react";

import { TOKENS, scoreFill } from "../../clinical/palette.js";
import { formatDate, formatNumber } from "../../i18n/format.js";
import { REFERENCE_PROTOCOL } from "../../clinical/visits.js";

const HEIGHT = 64;
const PAD = 10;
const VISIT_Y = 22;
const REHAB_Y = 46;
const DAY_MS = 86_400_000;

/**
 * The programme on one line: a dot per visit, coloured by its reference score, and a tick per
 * rehabilitation session below, from the first visit to today. Gaps in care show as gaps.
 */
export function VisitTimeline({ t, visits, rehabSessions, onSelectVisit }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(800);
  useLayoutEffect(() => {
    const element = ref.current;
    if (element?.clientWidth) setWidth(Math.max(200, element.clientWidth));
    if (!element || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(200, entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const copy = t.patientsPage.record;
  const times = [...visits.map((visit) => new Date(visit.date).getTime()), ...rehabSessions.map((session) => new Date(session.createdAt).getTime())];
  if (!times.length) return null;
  const start = Math.min(...times) - DAY_MS;
  const end = Math.max(Date.now(), ...times) + DAY_MS;
  const x = (date) => PAD + ((new Date(date).getTime() - start) / (end - start)) * (width - PAD * 2);
  const months = monthStarts(start, end);

  return (
    <div ref={ref} className="w-full">
      <svg width={width} height={HEIGHT} role="img" aria-label={copy.timelineLabel} className="block overflow-visible">
        <line x1={PAD} x2={width - PAD} y1={VISIT_Y} y2={VISIT_Y} stroke={TOKENS.line} />
        <line x1={PAD} x2={width - PAD} y1={REHAB_Y} y2={REHAB_Y} stroke={TOKENS.lineSoft} />
        {months.map((month) => (
          <text key={month.getTime()} x={x(month)} y={HEIGHT - 2} fontSize="10" fill={TOKENS.ink3}>
            {formatDate(month, { month: "short" })}
          </text>
        ))}
        {rehabSessions.map((session) => (
          <line key={session.id} x1={x(session.createdAt)} x2={x(session.createdAt)} y1={REHAB_Y - 5} y2={REHAB_Y + 5} stroke={TOKENS.series6} strokeWidth="2" strokeLinecap="round">
            <title>{formatDate(session.createdAt)}</title>
          </line>
        ))}
        {visits.map((visit) => {
          const score = visit.trials[REFERENCE_PROTOCOL]?.totalScore ?? null;
          return (
            <g key={visit.key} className={onSelectVisit ? "cursor-pointer" : undefined} onClick={onSelectVisit ? () => onSelectVisit(visit) : undefined}>
              <circle cx={x(visit.date)} cy={VISIT_Y} r="6" fill={scoreFill(score)} stroke={TOKENS.surface} strokeWidth="2" />
              <title>{`${formatDate(visit.date)}${score == null ? "" : ` · ${formatNumber(score, 0)}/100`}`}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function monthStarts(start, end) {
  const months = [];
  const date = new Date(start);
  date.setDate(1);
  date.setMonth(date.getMonth() + 1);
  while (date.getTime() < end) {
    months.push(new Date(date));
    date.setMonth(date.getMonth() + 1);
  }
  return months;
}

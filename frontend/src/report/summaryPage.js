import { interpretation, stabilityClass, stabilityClassLabel } from "../clinical/narrative.js";
import { protocolId } from "../clinical/visits.js";
import { formatDateTime, formatNumber } from "../i18n/format.js";
import { interpolate } from "../i18n/index.js";
import { acquisitionModeLabel, conditionLabel, goalLabel, pathologyLabel, sexLabel, sideLabel, supportRingLabel, testTypeLabel } from "../i18n/clinicalValues.js";
import { infoGrid, noticeBox, panel, ringSegment, sectionTitle, setFont, titledParagraph, write } from "./primitives.js";
import { colorTiles } from "./progressPage.js";
import { CONTENT_W, FILL, INK, MARGIN, TINTS, severityColor, tint } from "./theme.js";
import { hasBoardIndicators, hasValue, signed, trackingQualityPercent, withUnit } from "./values.js";

export function drawSummaryPage(ctx, { t, patient, session, sessionDate, isDemo, visits }) {
  const results = session.results;
  if (isDemo) noticeBox(ctx, { title: t.reportDemoTitle, body: t.reportDemoBody, tone: TINTS.warning });

  scoreHero(ctx, { t, session, visits });

  sectionTitle(ctx, t.reportSessionSummary);
  infoGrid(ctx, [
    [t.reportPatient, patient.fullName],
    [t.reportPatientCode, patient.patientCode],
    [t.reportAgeSex, `${withUnit(t, patient.age, "years", 0)} · ${sexLabel(t, patient.sex)}`],
    [t.reportPathology, pathologyLabel(t, patient.pathology)],
    [t.reportClinicalGoal, goalLabel(t, patient.clinicalGoal)],
    [t.reportDominantSide, sideLabel(t, patient.dominantSide)],
    [t.reportAssessmentDate, formatDateTime(sessionDate)],
    [t.reportTestType, testTypeLabel(t, session.testType)],
    [t.reportVisualCondition, conditionLabel(t, session.visualCondition)],
    [t.reportDuration, withUnit(t, session.durationSeconds, "seconds", 0)],
    [t.reportSupportRing, supportRingLabel(t, session.supportRing)],
    [t.reportAcquisitionMode, acquisitionModeLabel(t, session.acquisitionMode)],
  ]);

  titledParagraph(ctx, t.reportInterpretation, interpretation(t, results, session));
  if (session.clinicianImpression) titledParagraph(ctx, t.reportClinicianImpression, session.clinicianImpression);
  if (session.notes) titledParagraph(ctx, t.reportSessionNotes, session.notes);
}

const HERO_H = 62;
const GAUGE_W = 66;
const FOLLOW_UP_BELOW = 65;

/** The score in a ring beside what it is made of, then four sway or posture measures as tiles. */
function scoreHero(ctx, { t, session, visits }) {
  const { doc } = ctx;
  const { results } = session;
  const score = results.totalBalanceScore;
  const own = protocolId(session.testType, session.visualCondition);
  const [first, previous] = visits.length > 1 ? [visits[0], visits.at(-2)].map((visit) => visit.trials[own].results) : [];

  panel(doc, { x: MARGIN, y: ctx.y, width: GAUGE_W, height: HERO_H, title: t.reportTotalScore });
  gauge(doc, { t, score, x: MARGIN + GAUGE_W / 2, y: ctx.y + 31 });
  if (hasValue(first?.totalBalanceScore) && hasValue(score)) {
    setFont(doc, { size: 8, color: INK.muted });
    write(doc, interpolate(t.reportSinceFirst, { change: signed(Math.round(score) - Math.round(first.totalBalanceScore), 0) }), MARGIN + GAUGE_W / 2, ctx.y + HERO_H - 3.2, { align: "center" });
  }

  const partsX = MARGIN + GAUGE_W + 5;
  const partsW = CONTENT_W - GAUGE_W - 5;
  panel(doc, { x: partsX, y: ctx.y, width: partsW, height: HERO_H, title: t.reportScoreParts, color: FILL.orange });
  const parts = [
    { label: t.reportBoardScore, value: results.boardStabilityScore, color: FILL.green, unit: "score", limit: true },
    { label: t.reportPostureScore, value: results.postureStabilityScore, color: FILL.blue, unit: "score", limit: true },
    { label: t.reportSensorQuality, value: results.sensorQuality, color: FILL.yellow, unit: "percent" },
    { label: t.reportTrackingQuality, value: hasValue(results.postureStabilityScore) ? trackingQualityPercent(results.trackingQuality) : null, color: FILL.orange, unit: "percent" },
  ].filter(({ value }) => hasValue(value));
  const step = Math.min(14, 44 / Math.max(1, parts.length));
  parts.forEach(({ label, value, color, unit, limit }, index) => {
    const y = ctx.y + 14 + index * step;
    const barX = partsX + 6;
    const barW = partsW - 12;
    setFont(doc, { size: 8.5 });
    write(doc, label, barX, y);
    setFont(doc, { size: 9.5, bold: true });
    write(doc, withUnit(t, value, unit, 0), barX + barW, y, { align: "right" });
    doc.setFillColor(...tint(color, 0.22));
    doc.roundedRect(barX, y + 1.8, barW, 3.4, 1.7, 1.7, "F");
    doc.setFillColor(...color);
    doc.roundedRect(barX, y + 1.8, Math.max(3.4, (barW * Math.min(100, value)) / 100), 3.4, 1.7, 1.7, "F");
    if (!limit) return;
    doc.setDrawColor(...INK.text);
    doc.setLineWidth(0.4);
    doc.line(barX + barW * (FOLLOW_UP_BELOW / 100), y + 1.2, barX + barW * (FOLLOW_UP_BELOW / 100), y + 5.8);
    doc.setLineWidth(0.2);
  });
  if (parts.some(({ limit }) => limit)) {
    setFont(doc, { size: 7, color: INK.muted });
    write(doc, t.reportFollowUpLimit, partsX + 6, ctx.y + HERO_H - 3.2);
  }
  ctx.y += HERO_H + 5;

  const measure = (label, key, unit, color, digits = 2) => {
    const change = hasValue(previous?.[key]) && hasValue(results[key]) ? signed(results[key] - previous[key], digits) : null;
    return { label, value: withUnit(t, results[key], unit, digits), note: change && interpolate(t.reportSinceLast, { change }), color, ink: color === FILL.blue ? INK.white : INK.text };
  };
  colorTiles(
    ctx,
    hasBoardIndicators(results)
      ? [
          measure(t.reportMeanSwayAp, "meanSwayAp", "cm", FILL.blue),
          measure(t.reportMeanSwayMl, "meanSwayMl", "cm", FILL.green),
          measure(t.reportAreaNow, "ellipseArea95", "cm2", FILL.yellow, 0),
          measure(t.reportInstabilityEvents, "instabilityEvents", "count", FILL.orange, 0),
        ]
      : [
          measure(t.reportTrunkDeviation, "trunkDeviation", "degrees", FILL.blue),
          measure(t.reportShoulderAsymmetry, "shoulderAsymmetry", "percent", FILL.green),
          measure(t.reportHipAsymmetry, "hipAsymmetry", "percent", FILL.yellow),
          measure(t.reportBodyCenterDeviation, "bodyCenterDeviation", "percent", FILL.orange),
        ],
  );
}

function gauge(doc, { t, score, x, y }) {
  const ring = { x, y, radius: 18.5, thickness: 5 };
  doc.setFillColor(...INK.grid);
  ringSegment(doc, { ...ring, from: 0, to: 1 });
  if (hasValue(score)) {
    doc.setFillColor(...severityColor(stabilityClass(score)));
    ringSegment(doc, { ...ring, from: 0, to: Math.min(1, Math.max(0.01, score / 100)) });
  }
  setFont(doc, { size: 30, bold: true });
  write(doc, formatNumber(score, 0), x, y + 3.6, { align: "center" });
  setFont(doc, { size: 8, color: INK.muted });
  write(doc, "/100", x, y + 8.4, { align: "center" });
  setFont(doc, { size: 9.5, bold: true });
  write(doc, stabilityClassLabel(t, score), x, y + 23.8, { align: "center" });
}

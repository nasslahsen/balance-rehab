import { usesWebcam } from "../assessment/modes.js";
import { recommendations, stabilityClassLabel } from "../clinical/narrative.js";
import { formatDateTime } from "../i18n/format.js";
import { ensureSpace, noticeBox, numberedList, sectionTitle, setFont, table, tableHeight, write } from "./primitives.js";
import { CONTENT_W, FILL, INK, MARGIN, TINTS } from "./theme.js";
import { hasValue, trackingQualityPercent, withUnit } from "./values.js";

export function drawIndicatorsPage(ctx, { t, session, romberg, clinician, generatedAt }) {
  const results = session.results;
  indicatorTables(ctx, t, results, romberg);

  sectionTitle(ctx, t.reportRecommendations);
  numberedList(ctx, recommendations(t, results, session));

  noticeBox(ctx, { title: t.reportDisclaimerTitle, body: t.reportDisclaimer, tone: TINTS.info });
  signatureBlock(ctx, { t, clinician, generatedAt });
}

function indicatorTables(ctx, t, results, romberg) {
  const [scores, board, rombergRows, webcam] = indicatorGroups(t, results, romberg);
  const [left, right] = board.length ? [[...scores, ...webcam], [...board, ...rombergRows]] : [scores, webcam];
  const columns = [t.reportIndicatorColumn, t.reportValueColumn];
  const width = (CONTENT_W - 8) / 2;
  const height = Math.max(tableHeight(left), tableHeight(right));
  sectionTitle(ctx, t.reportIndicators, height);
  table(ctx.doc, { x: MARGIN, y: ctx.y, width, columns, rows: left });
  if (right.length) table(ctx.doc, { x: MARGIN + width + 8, y: ctx.y, width, columns, rows: right, color: FILL.yellow });
  ctx.y += height + 10;
}

function indicatorGroups(t, results, romberg) {
  const metric = (label, value, unit, digits) => ({ label, recorded: hasValue(value), text: withUnit(t, value, unit, digits) });
  const webcamUsed = usesWebcam(results.acquisitionMode) || hasValue(results.postureStabilityScore);
  const score = results.totalBalanceScore;
  const groups = [
    [
      t.reportGroupScores,
      [
        metric(t.reportTotalScore, score, "score", 0),
        { label: t.reportClassification, recorded: hasValue(score), text: stabilityClassLabel(t, score) },
        metric(t.reportBoardScore, results.boardStabilityScore, "score", 0),
        metric(t.reportPostureScore, results.postureStabilityScore, "score", 0),
      ],
    ],
    [
      t.reportGroupBoard,
      [
        metric(t.reportMeanSwayAp, results.meanSwayAp, "cm"),
        metric(t.reportMeanSwayMl, results.meanSwayMl, "cm"),
        metric(t.reportMaxSwayAp, results.maxSwayAp, "cm"),
        metric(t.reportMaxSwayMl, results.maxSwayMl, "cm"),
        metric(t.reportMeanResultantSway, results.meanResultantSway, "cm"),
        metric(t.reportMaxResultantSway, results.maxResultantSway, "cm"),
        metric(t.reportRmsSway, results.rmsSway, "cm"),
        metric(t.reportPathLength, results.pathLength, "cm"),
        metric(t.reportSwayVelocity, results.swayVelocity, "cmPerSecond"),
        metric(t.reportEllipseArea, results.ellipseArea95, "cm2"),
        metric(t.reportInstabilityEvents, results.instabilityEvents, "count", 0),
        metric(t.reportSensorQuality, results.sensorQuality, "percent", 0),
      ],
    ],
    [
      t.reportGroupRomberg,
      [
        metric(t.reportRombergArea, romberg?.area, "ratio"),
        metric(t.reportRombergVelocity, romberg?.velocity, "ratio"),
        { label: t.reportRombergPairedTrial, recorded: Boolean(romberg), text: romberg ? formatDateTime(romberg.partner.createdAt) : "" },
      ],
    ],
    [
      t.reportGroupWebcam,
      webcamUsed
        ? [
            metric(t.reportTrunkDeviation, results.trunkDeviation, "degrees"),
            metric(t.reportShoulderAsymmetry, results.shoulderAsymmetry, "percent"),
            metric(t.reportHipAsymmetry, results.hipAsymmetry, "percent"),
            metric(t.reportBodyCenterDeviation, results.bodyCenterDeviation, "percent"),
            metric(t.reportTrackingQuality, trackingQualityPercent(results.trackingQuality), "percent", 0),
            metric(t.reportFramesAnalysed, results.sampleCount, "count", 0),
          ]
        : [],
    ],
  ];

  return groups.map(([heading, items]) => {
    const recorded = items.filter((item) => item.recorded);
    return recorded.length ? [{ heading }, ...recorded.map((item) => [item.label, item.text])] : [];
  });
}

function signatureBlock(ctx, { t, clinician, generatedAt }) {
  ensureSpace(ctx, 26);
  const { doc } = ctx;
  const y = ctx.y;
  doc.setFillColor(...INK.soft);
  doc.setDrawColor(...INK.line);
  doc.roundedRect(MARGIN, y, CONTENT_W, 26, 3, 3, "FD");
  setFont(doc, { size: 10, bold: true });
  write(doc, clinician.name, MARGIN + 6, y + 8.5);
  setFont(doc, { size: 9.5, color: INK.muted });
  write(doc, clinician.role, MARGIN + 6, y + 15);
  write(doc, `${t.reportReportDate} ${formatDateTime(generatedAt)}`, MARGIN + 6, y + 21.5);
  doc.setDrawColor(...INK.text);
  doc.line(MARGIN + 104, y + 16, MARGIN + 172, y + 16);
  setFont(doc, { size: 8, color: INK.muted });
  write(doc, t.reportSignature, MARGIN + 104, y + 21.5);
  ctx.y += 32;
}

import { CONTENT_BOTTOM, CONTENT_W, FILL, INK, MARGIN, RAINBOW, tint } from "./theme.js";

// The built-in PDF fonts only cover Windows-1252; French number and date formatting uses
// narrow no-break spaces, which would otherwise print as garbage.
function pdfSafe(value) {
  return String(value).replace(/[\u202F\u2009]/g, "\u00A0");
}

export function write(doc, text, x, y, options) {
  const safe = Array.isArray(text) ? text.map(pdfSafe) : pdfSafe(text);
  doc.text(safe, x, y, options);
}

export function setFont(doc, { size, bold = false, color = INK.text }) {
  doc.setFont("helvetica", bold ? "bold" : "normal");
  doc.setFontSize(size);
  doc.setTextColor(...color);
}

export function wrap(doc, text, width, size) {
  doc.setFontSize(size);
  return doc.splitTextToSize(pdfSafe(text), width);
}

/** A closed shape through `points`, filled ("F"), outlined ("S") or both ("FD"). */
export function polygon(doc, points, style = "F") {
  path(doc, points, style, true);
}

/** An open line through `points`. */
export function polyline(doc, points) {
  if (points.length > 1) path(doc, points, "S", false);
}

function path(doc, points, style, closed) {
  const steps = points.slice(1).map(([x, y], index) => [x - points[index][0], y - points[index][1]]);
  doc.setLineJoin("round");
  doc.lines(steps, points[0][0], points[0][1], [1, 1], style, closed);
}

/** Part of a ring; angles in turns, clockwise from the top. */
export function ringSegment(doc, { x, y, radius, thickness, from, to }) {
  const count = Math.max(2, Math.ceil((to - from) * 120));
  const arc = (r) => Array.from({ length: count + 1 }, (_, index) => {
    const angle = (from + ((to - from) * index) / count) * 2 * Math.PI;
    return [x + r * Math.sin(angle), y - r * Math.cos(angle)];
  });
  polygon(doc, [...arc(radius), ...arc(radius - thickness).reverse()]);
}

/** White panel with a title, the frame of every chart. */
export function panel(doc, { x, y, width, height, title, color = FILL.blue }) {
  doc.setFillColor(...INK.white);
  doc.setDrawColor(...INK.line);
  doc.roundedRect(x, y, width, height, 3, 3, "FD");
  if (!title) return;
  doc.setFillColor(...color);
  doc.circle(x + 5.5, y + 5.6, 1.3, "F");
  setFont(doc, { size: 9, bold: true });
  write(doc, title, x + 8.5, y + 6.7);
}

/* Blocks below draw from `ctx.y` (the top of the next block) and move it past their own bottom gap. */

export function ensureSpace(ctx, height) {
  if (ctx.y + height > CONTENT_BOTTOM) ctx.newPage();
}

/** `keepWith` is the height of the content that must stay on the same page as the title. */
export function sectionTitle(ctx, title, keepWith = 16) {
  ensureSpace(ctx, 13 + keepWith);
  const { doc } = ctx;
  RAINBOW.slice(0, 6).forEach((color, index) => {
    doc.setFillColor(...color);
    doc.rect(MARGIN + (index % 2) * 2.4, ctx.y + 1.2 + Math.floor(index / 2) * 2.4, 2.1, 2.1, "F");
  });
  setFont(doc, { size: 15, bold: true });
  write(doc, title, MARGIN + 7.5, ctx.y + 7);
  ctx.y += 13;
}

/** A section title with a shaded paragraph, kept on the same page. */
export function titledParagraph(ctx, title, text) {
  const { doc } = ctx;
  const lines = wrap(doc, text, CONTENT_W - 10, 10);
  const height = lines.length * 5.2 + 7;
  sectionTitle(ctx, title, height);
  doc.setFillColor(...INK.soft);
  doc.roundedRect(MARGIN, ctx.y, CONTENT_W, height, 3, 3, "F");
  setFont(doc, { size: 10 });
  write(doc, lines, MARGIN + 5, ctx.y + 7, { lineHeightFactor: 1.5 });
  ctx.y += height + 6;
}

export function numberedList(ctx, items) {
  const { doc } = ctx;
  items.forEach((item, index) => {
    const lines = wrap(doc, item, CONTENT_W - 14, 10);
    const height = Math.max(8, lines.length * 5.2 + 2);
    ensureSpace(ctx, height);
    const color = [FILL.blue, FILL.green, FILL.yellow, FILL.orange, FILL.coral][index % 5];
    doc.setFillColor(...color);
    doc.circle(MARGIN + 4, ctx.y + 2.6, 3, "F");
    setFont(doc, { size: 9, bold: true, color: color === FILL.blue ? INK.white : INK.text });
    write(doc, String(index + 1), MARGIN + 4, ctx.y + 3.7, { align: "center" });
    setFont(doc, { size: 10 });
    write(doc, lines, MARGIN + 10, ctx.y + 3.7, { lineHeightFactor: 1.5 });
    ctx.y += height;
  });
  ctx.y += 6;
}

export function noticeBox(ctx, { title, body, tone }) {
  const { doc } = ctx;
  const bodyLines = wrap(doc, body, CONTENT_W - 10, 8.5);
  const height = (title ? 7 : 3) + bodyLines.length * 3.9 + 5;
  ensureSpace(ctx, height);
  doc.setFillColor(...tone.fill);
  doc.setDrawColor(...tone.border);
  doc.roundedRect(MARGIN, ctx.y, CONTENT_W, height, 2.5, 2.5, "FD");
  let textY = ctx.y + (title ? 6 : 7);
  if (title) {
    setFont(doc, { size: 9.5, bold: true, color: tone.text });
    write(doc, title, MARGIN + 5, textY);
    textY += 5.5;
  }
  setFont(doc, { size: 8.5, color: tone.text });
  write(doc, bodyLines, MARGIN + 5, textY, { lineHeightFactor: 1.3 });
  ctx.y += height + 6;
}

/** Labelled values in a grid of `columns` cells per row. */
export function infoGrid(ctx, items, columns = 3) {
  const { doc } = ctx;
  const rowH = 11;
  const cellW = CONTENT_W / columns;
  const rows = Math.ceil(items.length / columns);
  ensureSpace(ctx, rows * rowH);
  items.forEach(([label, value], index) => {
    const row = Math.floor(index / columns);
    const x = MARGIN + (index % columns) * cellW;
    const y = ctx.y + row * rowH;
    doc.setFillColor(...(row % 2 === 0 ? INK.white : INK.soft));
    doc.setDrawColor(...INK.line);
    doc.rect(x, y, cellW, rowH, "FD");
    setFont(doc, { size: 7, bold: true, color: INK.muted });
    write(doc, label.toUpperCase(), x + 3.5, y + 4.5);
    setFont(doc, { size: 9, bold: true });
    write(doc, value, x + 3.5, y + 9, { maxWidth: cellW - 6 });
  });
  ctx.y += rows * rowH + 8;
}

const TABLE_ROW_H = 6.5;

export function tableHeight(rows) {
  return (rows.length + 1) * TABLE_ROW_H;
}

/**
 * Two-column table (label, value) drawn at `x`, `y`; returns its height.
 * Rows are `[label, value]` pairs or `{ heading }` group rows spanning the table.
 */
export function table(doc, { x, y, width, columns, rows, color = FILL.blue }) {
  const headInk = color === FILL.blue ? INK.white : INK.text;
  const valueX = x + width * 0.6;
  const drawRow = (fill, index) => {
    const rowY = y + index * TABLE_ROW_H;
    doc.setFillColor(...fill);
    doc.rect(x, rowY, width, TABLE_ROW_H, "F");
    doc.setDrawColor(...INK.line);
    doc.line(x, rowY + TABLE_ROW_H, x + width, rowY + TABLE_ROW_H);
    return rowY + 4.5;
  };

  let baseline = drawRow(color, 0);
  setFont(doc, { size: 8.5, bold: true, color: headInk });
  write(doc, columns[0], x + 3, baseline);
  write(doc, columns[1], valueX, baseline);

  rows.forEach((row, index) => {
    if (row.heading) {
      baseline = drawRow(tint(color, 0.22), index + 1);
      setFont(doc, { size: 7.5, bold: true });
      write(doc, row.heading.toUpperCase(), x + 3, baseline, { maxWidth: width - 6 });
      return;
    }
    baseline = drawRow(index % 2 === 0 ? INK.white : INK.soft, index + 1);
    setFont(doc, { size: 8.5 });
    write(doc, row[0], x + 3, baseline, { maxWidth: valueX - x - 5 });
    setFont(doc, { size: 8.5, bold: true });
    write(doc, row[1], valueX, baseline);
  });
  return tableHeight(rows);
}

import logoSrc from "../assets/balancerehab-logo.png";
import { COLORS } from "../clinical/palette.js";

// jsPDF needs the logo as a data URL synchronously, so it is rasterised once at import time. The
// report code is only loaded with the first download, which therefore waits for `logoReady`.
const LOGO_WAIT_MS = 1500;
let logoDataUrl = null;
let logoAspect = 1;
export const logoReady = new Promise((resolve) => {
  if (typeof Image === "undefined") {
    resolve();
    return;
  }
  const image = new Image();
  setTimeout(resolve, LOGO_WAIT_MS);
  image.onerror = resolve;
  image.onload = () => {
    logoAspect = image.naturalHeight / image.naturalWidth;
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d").drawImage(image, 0, 0);
    logoDataUrl = canvas.toDataURL("image/png");
    resolve();
  };
  image.src = logoSrc;
});

export function drawLogo(doc, x, y, size) {
  if (logoDataUrl) doc.addImage(logoDataUrl, "PNG", x, y + (size * (1 - logoAspect)) / 2, size, size * logoAspect);
  else drawVectorLogo(doc, x, y, size);
}

/** Vector copy of the logo (40-unit viewBox), used if the image has not loaded yet. */
function drawVectorLogo(doc, x, y, size) {
  const scale = size / 40;
  const path = (points) => points.slice(1).map((point, index) => [(point[0] - points[index][0]) * scale, (point[1] - points[index][1]) * scale]);

  const pivot = Array.from({ length: 19 }, (_, index) => {
    const angle = Math.PI * (1 - index / 18);
    return [20 + 9 * Math.cos(angle), 27 + 7 * Math.sin(angle)];
  });
  doc.setFillColor(COLORS.blue);
  doc.lines(path(pivot), x + pivot[0][0] * scale, y + pivot[0][1] * scale, [1, 1], "F", true);

  const board = [[8.75, 24.33], [29.79, 17.89], [31.25, 22.68], [10.21, 29.11]];
  doc.setFillColor(COLORS.teal);
  doc.lines(path(board), x + board[0][0] * scale, y + board[0][1] * scale, [1, 1], "F", true);

  doc.setDrawColor(COLORS.teal);
  doc.setLineWidth(3 * scale);
  doc.setLineCap(1);
  doc.lines([[10 * scale, -11.33 * scale, 20 * scale, -14 * scale, 30 * scale, -8 * scale]], x + 5 * scale, y + 24 * scale, [1, 1], "S", false);
  doc.setLineCap(0);
  doc.setLineWidth(0.2);
}

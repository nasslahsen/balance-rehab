import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

/** Draws each page of a PDF at the given widths and hands it over as { number, images } when ready. */
export async function renderPages(blob, widths, onPage, isCancelled) {
  const task = getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
  try {
    const pdf = await task.promise;
    for (let number = 1; number <= pdf.numPages && !isCancelled(); number += 1) {
      const page = await pdf.getPage(number);
      const images = [];
      for (const width of widths) {
        const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        await page.render({ canvas, viewport }).promise;
        images.push(canvas.toDataURL("image/png"));
      }
      onPage({ number, images });
    }
  } finally {
    await task.destroy();
  }
}

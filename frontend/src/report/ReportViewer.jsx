import { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";

import { Button } from "../components/clinical/Button";
import { interpolate } from "../i18n/index.js";

const PAGE_WIDTH = 1240; // pixels drawn per page: sharp on a laptop, light enough for a tablet
const THUMBNAIL_WIDTH = 240;

/** The finished report, page by page, over the app: read it first, then save the PDF. */
export function ReportViewer({ t, report, onDownload, onClose }) {
  const copy = t.reportViewer;
  const closeButton = useRef(null);
  const pageRefs = useRef([]);
  const [pages, setPages] = useState([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import("./renderPages.js")
      .then(({ renderPages }) => renderPages(report.blob, [PAGE_WIDTH, THUMBNAIL_WIDTH], (page) => !cancelled && setPages((current) => [...current, page]), () => cancelled))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      setPages([]);
    };
  }, [report]);

  useEffect(() => {
    const opener = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="report-viewer-title" className="fixed inset-0 z-50 flex flex-col bg-canvas">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1">
          <h2 id="report-viewer-title" className="truncate text-lg font-bold tracking-tight text-ink">{copy.title}</h2>
          <p className="truncate text-sm text-ink-3">{report.subtitle}</p>
        </div>
        <Button onClick={onDownload}>
          <Download size={16} aria-hidden /> {copy.download}
        </Button>
        <button ref={closeButton} type="button" onClick={onClose} aria-label={t.close} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line-strong bg-surface text-ink hover:bg-surface-muted sm:h-10 sm:w-10">
          <X size={18} aria-hidden />
        </button>
      </header>
      <div className="flex min-h-0 flex-1">
        <nav aria-label={copy.pages} className="hidden w-44 shrink-0 space-y-4 overflow-y-auto border-r border-line bg-surface p-5 lg:block">
          {pages.map(({ number, images }) => (
            <button key={number} type="button" onClick={() => pageRefs.current[number]?.scrollIntoView({ behavior: "smooth", block: "start" })} aria-label={interpolate(copy.goToPage, { number })} className="block w-full text-center text-xs text-ink-3 hover:text-ink">
              <img src={images[1]} alt="" className="w-full rounded border border-line" />
              <span className="mt-1 block tabular-nums">{number}</span>
            </button>
          ))}
        </nav>
        <div className="min-w-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-8">
          {failed ? <p className="mx-auto max-w-md text-center text-sm text-ink-2">{copy.failed}</p> : null}
          {!failed && !pages.length ? <p role="status" className="text-center text-sm text-ink-3">{copy.preparing}</p> : null}
          {pages.map(({ number, images }) => (
            <img
              key={number}
              ref={(element) => {
                pageRefs.current[number] = element;
              }}
              src={images[0]}
              alt={interpolate(copy.pageAlt, { number })}
              className="mx-auto block w-full max-w-[56rem] rounded-lg border border-line bg-white shadow-card"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

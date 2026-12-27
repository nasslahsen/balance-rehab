import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { translations } from "../i18n/index.js";
import { renderPages } from "./renderPages.js";
import { ReportViewer } from "./ReportViewer.jsx";

vi.mock("./renderPages.js", () => ({ renderPages: vi.fn() }));

const t = translations.en;
const report = { blob: new Blob(["%PDF"]), fileName: "BR-0007_2026-09-30.pdf", subtitle: "Test Patient" };

function renderViewer() {
  const handlers = { onDownload: vi.fn(), onClose: vi.fn() };
  render(<ReportViewer t={t} report={report} {...handlers} />);
  return handlers;
}

describe("ReportViewer", () => {
  it("shows every page, saves the PDF and closes with Escape", async () => {
    renderPages.mockImplementation(async (blob, widths, onPage) => [1, 2].forEach((number) => onPage({ number, images: ["data:,page", "data:,thumbnail"] })));
    const user = userEvent.setup();
    const { onDownload, onClose } = renderViewer();
    expect(await screen.findByRole("img", { name: "Page 2 of the report" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: t.reportViewer.download }));
    expect(onDownload).toHaveBeenCalledTimes(1);
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("still offers the file when the pages cannot be drawn", async () => {
    renderPages.mockRejectedValue(new Error("no canvas"));
    renderViewer();
    expect(await screen.findByText(t.reportViewer.failed)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.reportViewer.download })).toBeEnabled();
  });
});

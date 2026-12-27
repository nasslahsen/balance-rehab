import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { translations } from "../i18n/index.js";
import { AppShell } from "./AppShell.jsx";

function renderShell(connection, language = "en", focus = {}) {
  // The shell only reads the translations; switching language happens in Settings.
  return render(
    <AppShell
      activePage="dashboard"
      onPageChange={() => {}}
      t={translations[language]}
      clinician={{ name: "Dr. ERRAMI Noureddine", role: "Physiotherapist" }}
      connection={connection}
      focused={false}
      {...focus}
    >
      <p>content</p>
    </AppShell>,
  );
}

describe("AppShell", () => {
  it("marks the offline snapshot with a neutral demo chip that carries the explanation", () => {
    renderShell("snapshot");
    // One in the sidebar, one in the phone header: the stylesheet shows one of them.
    const [chip, ...others] = screen.getAllByRole("status");
    expect(others).toHaveLength(1);
    expect(chip).toHaveTextContent("Demo data");
    expect(chip).toHaveAttribute("title", translations.en.offlineSnapshotBody);
    expect(chip).toHaveTextContent(translations.en.offlineSnapshotBody);
  });

  it("translates the demo chip", () => {
    renderShell("snapshot", "fr");
    expect(screen.getAllByRole("status")[0]).toHaveTextContent("Données démo");
  });

  it("shows no marker when the server is online, and a warning when the connection drops", () => {
    const { rerender } = renderShell("online");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    rerender(
      <AppShell
        activePage="dashboard"
        onPageChange={() => {}}
        t={translations.en}
        clinician={{ name: "Dr. ERRAMI Noureddine", role: "Physiotherapist" }}
        connection="disconnected"
        focused={false}
      >
        <p>content</p>
      </AppShell>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(translations.en.connectionLostTitle);
    expect(screen.queryByText("Demo data")).not.toBeInTheDocument();
  });

  it("has no language toggle in the header: the language is a setting", () => {
    renderShell("snapshot");
    expect(screen.queryByRole("group", { name: translations.en.language })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "FR" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "EN" })).not.toBeInTheDocument();
  });

  it("hides every navigation while a workflow runs full screen", () => {
    renderShell("online", "en", { focused: true });
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.getByText("content")).toBeInTheDocument();
  });

  it("keeps the page mounted when a workflow enters or leaves full screen", async () => {
    function Counter() {
      const [count, setCount] = useState(0);
      return (
        <button type="button" onClick={() => setCount(count + 1)}>
          count {count}
        </button>
      );
    }
    const shell = (focused) => (
      <AppShell activePage="dashboard" onPageChange={() => {}} t={translations.en} clinician={{ name: "Dr. A", role: "Physio" }} connection="online" focused={focused}>
        <Counter />
      </AppShell>
    );
    const { rerender } = render(shell(false));
    await userEvent.click(screen.getByRole("button", { name: "count 0" }));
    rerender(shell(true));
    expect(screen.getByRole("button", { name: "count 1" })).toBeInTheDocument();
    rerender(shell(false));
    expect(screen.getByRole("button", { name: "count 1" })).toBeInTheDocument();
  });
});

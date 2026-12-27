import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App.jsx";
import snapshot from "./offline/snapshot.json";

const SNAPSHOT_PATIENTS = snapshot.responses["/patients"].length;

describe("App without a server", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    window.location.hash = "#/dashboard";
    Object.defineProperty(navigator, "language", { value: "en-US", configurable: true });
  });

  it("shows the read-only demo snapshot with a demo mode marker", async () => {
    render(<App />);
    expect((await screen.findAllByText("Demo data")).length).toBeGreaterThan(0);
    await waitFor(() => expect(document.body).toHaveTextContent(new RegExp(`Total patients\\s*${SNAPSHOT_PATIENTS}`)));
    expect(await screen.findByText("Recent visits")).toBeInTheDocument();
    // Default clinician profile, shown in the sidebar and signed on PDF reports.
    expect(screen.getByRole("complementary")).toHaveTextContent("Dr. ERRAMI Noureddine");
    expect(screen.getByRole("complementary")).toHaveTextContent("Physiotherapist");
    expect(document.body.textContent).not.toMatch(/undefined|NaN/);
  });

  it.each(["dashboard", "patients", "balanceAssessment", "rehabGames", "progressAnalytics", "about", "settings"])("renders the %s page", async (page) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    window.location.hash = `#/${page}`;
    render(<App />);
    await screen.findAllByText("Demo data");
    await waitFor(() => expect(screen.queryByText("Loading clinic data…")).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("main").textContent.length).toBeGreaterThan(400));
    expect(screen.queryByText("Something went wrong on this page")).not.toBeInTheDocument();
    expect(console.error).not.toHaveBeenCalledWith("Page render error:", expect.anything(), expect.anything());
  });

  it("opens the patient list", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findAllByText("Demo data");

    const navigation = screen.getAllByRole("navigation", { name: "Main navigation" })[0];
    await user.click(within(navigation).getByRole("button", { name: /Patients/ }));
    await waitFor(() => expect(window.location.hash).toBe("#/patients"));
    expect(await screen.findAllByText("Nadia Benali")).not.toHaveLength(0);
  });

  it("opens the patient list filtered from a dashboard status", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Patient status");
    await user.click(screen.getByRole("button", { name: /^Declining\s*\d+$/ }));
    await waitFor(() => expect(window.location.hash).toBe("#/patients?status=Declining"));
    const filters = await screen.findByRole("group", { name: "Filter by status" });
    expect(within(filters).getByRole("button", { name: /^Declining/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("comes back from a patient record to the list as it was left, by the app's Back and the browser's", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/patients?status=Declining";
    render(<App />);
    const filters = await screen.findByRole("group", { name: "Filter by status" });
    const rows = screen.getAllByRole("button", { name: /Declining/ }).filter((button) => !filters.contains(button));

    await user.click(rows[0]);
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/patients\/\d+$/));
    await user.click(within(await screen.findByRole("main")).getByRole("button", { name: "Patients" }));
    await waitFor(() => expect(window.location.hash).toBe("#/patients?status=Declining"));
    expect(within(await screen.findByRole("group", { name: "Filter by status" })).getByRole("button", { name: /^Declining/ })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getAllByRole("button", { name: /Declining/ }).filter((button) => !button.closest("[role=group]"))[0]);
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/patients\/\d+$/));
    window.history.back();
    await waitFor(() => expect(window.location.hash).toBe("#/patients?status=Declining"));
    expect(await screen.findByRole("group", { name: "Filter by status" })).toBeInTheDocument();
  });

  it.each([
    ["#/balanceAssessment/review", "#/balanceAssessment"],
    ["#/balanceAssessment/live", "#/balanceAssessment"],
    ["#/rehabGames/exercise", "#/rehabGames"],
    ["#/rehabGames/training", "#/rehabGames"],
  ])("falls back from %s, which has nothing to show after a reload, to %s", async (from, to) => {
    window.location.hash = from;
    render(<App />);
    await screen.findAllByText("Demo data");
    await waitFor(() => expect(window.location.hash).toBe(to));
  });

  it("starts the assessment on the first condition the patient has not done today", async () => {
    const user = userEvent.setup();
    const nadia = snapshot.responses["/patients"].find((patient) => patient.full_name === "Nadia Benali");
    window.location.hash = `#/patients/${nadia.id}`;
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Start assessment" }));
    await waitFor(() => expect(window.location.hash).toBe("#/balanceAssessment"));
    const conditions = await screen.findByRole("group", { name: "What to record" });
    expect(within(conditions).getAllByRole("button", { pressed: true })).toHaveLength(1);
    expect(within(conditions).getByRole("button", { pressed: true })).toHaveTextContent(/Static\s*Eyes open/);
    // Changing the patient goes back to the first step.
    await user.click(screen.getByRole("button", { name: "Change" }));
    expect(await screen.findByRole("group", { name: "Filter patients" })).toBeInTheDocument();
  });

  it("opens Progress analytics on the patient named in the address", async () => {
    window.location.hash = `#/progressAnalytics/${snapshot.responses["/patients"].find((patient) => patient.full_name === "Salma Idrissi").id}`;
    render(<App />);
    expect(await screen.findByRole("heading", { level: 2, name: /Salma Idrissi/ })).toBeInTheDocument();
    expect(screen.getByText("Balance score by protocol")).toBeInTheDocument();
  });

  it("lists a patient's visits with one column per protocol", async () => {
    const salma = snapshot.responses["/patients"].find((patient) => patient.full_name === "Salma Idrissi");
    window.location.hash = `#/patients/${salma.id}/sessions`;
    render(<App />);
    const table = await screen.findByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Static · Eyes open" })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "Static · Eyes closed" })).toBeInTheDocument();
    const visits = new Set(snapshot.responses["/sessions"].filter((session) => session.patient_id === salma.id).map((session) => session.created_at.slice(0, 10)));
    expect(within(table).getAllByRole("row")).toHaveLength(visits.size + 1);
  });

  it("switches the language from Settings, app-wide and across reloads", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/settings";
    const { unmount } = render(<App />);
    await screen.findAllByText("Demo data");
    expect(screen.queryByRole("group", { name: "Language" })).toBeInTheDocument();
    expect(screen.getByRole("banner")).not.toHaveTextContent(/\bFR\b/);

    await user.click(within(screen.getByRole("group", { name: "Language" })).getByRole("button", { name: "Français" }));
    expect((await screen.findAllByText("Données démo")).length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Paramètres");
    expect(within(screen.getAllByRole("navigation", { name: "Navigation principale" })[0]).getByRole("button", { name: /Tableau de bord/ })).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem("balancerehab.language"))).toBe("fr");

    unmount();
    render(<App />);
    expect((await screen.findAllByText("Données démo")).length).toBeGreaterThan(0);
    expect(within(screen.getByRole("group", { name: "Langue" })).getByRole("button", { name: "Français" })).toHaveAttribute("aria-pressed", "true");
    window.localStorage.removeItem("balancerehab.language");
  });
});

describe("App with a failing server", () => {
  it("explains that the data could not be loaded and retries on demand", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) =>
      String(url).endsWith("/health")
        ? new Response(JSON.stringify({ status: "ok", database: "active", esp32: "not_connected" }))
        : new Response(JSON.stringify({ detail: "database is locked" }), { status: 500 }),
    );
    window.location.hash = "#/patients";
    render(<App />);

    expect(await screen.findByText("The clinic data could not be loaded")).toBeInTheDocument();
    const callsBeforeRetry = fetchMock.mock.calls.length;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(callsBeforeRetry));
    expect(await screen.findByText("The clinic data could not be loaded")).toBeInTheDocument();
  });
});

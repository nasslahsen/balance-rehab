import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../api/client.js";
import { translations } from "../i18n/index.js";
import { SettingsPage } from "./Settings.jsx";

describe("SettingsPage", () => {
  it("draws the board's front, rear, left and right sensors before it is connected", () => {
    const t = { ...translations.en, ...translations.en.settings };
    render(<SettingsPage t={t} canWrite={false} language="en" clinicianProfile={{ name: "", role: "" }} clinician={{ name: "", role: "" }} />);
    expect(screen.getByText("Front")).toBeInTheDocument();
    expect(screen.getByText("Rear")).toBeInTheDocument();
    expect(screen.queryByText("Front L")).not.toBeInTheDocument();
  });
});

describe("board over Wi-Fi", () => {
  const t = { ...translations.en, ...translations.en.settings };
  const idle = { connected: false, status: "disconnected", port: null, baseline: {}, latest_packet: null, error: null };
  const waiting = { ...idle, status: "waiting", port: "mqtt://broker.emqx.io:1883/my-board" };
  const live = {
    ...waiting,
    connected: true,
    status: "connected",
    baseline: { front: 10, rear: 10, left: 10, right: 10 },
    latest_packet: {
      raw: { front: 8, rear: 12, left: 10, right: 10 },
      quality: { front: "ok", rear: "ok", left: "ok", right: "ok" },
      anterior_posterior_sway: 4,
      medial_lateral_sway: 1,
    },
  };
  const open = () =>
    render(<SettingsPage t={t} canWrite language="en" clinicianProfile={{ name: "", role: "" }} clinician={{ name: "", role: "" }} />);

  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(api, "fallRiskStatus").mockResolvedValue({ trained: false });
  });
  afterEach(() => vi.restoreAllMocks());

  it("listens for the board with the chosen ID, then waits for it", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "esp32Status").mockResolvedValue(idle);
    const connect = vi.spyOn(api, "esp32Connect").mockResolvedValue(waiting);
    open();
    await user.click(screen.getByRole("button", { name: "Wi-Fi" }));
    const id = screen.getByLabelText("Board ID");
    await user.clear(id);
    await user.type(id, "a/#");
    expect(screen.getByRole("button", { name: "Connect" })).toBeDisabled();
    await user.clear(id);
    await user.type(id, "my-board");
    await user.click(screen.getByRole("button", { name: "Connect" }));
    expect(connect).toHaveBeenCalledWith({ port: "mqtt://broker.emqx.io:1883/my-board" });
    expect(await screen.findByText("Waiting for the board")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Disconnect" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Zero baseline" })).toBeDisabled();
  });

  it("shows the distances and leans the dot towards the lower side", async () => {
    vi.spyOn(api, "esp32Status").mockResolvedValue(live);
    open();
    await waitFor(() => expect(screen.getByText("8")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Wi-Fi" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("tilt-dot").style.transform).toBe("translate(7px, -28px)");
  });
});

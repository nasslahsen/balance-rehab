import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { parseRoute, useRoute } from "./routing.js";

const PAGES = ["dashboard", "patients", "settings"];

describe("parseRoute", () => {
  it("reads the page, its segments and its query", () => {
    expect(parseRoute("patients/12/sessions?status=Declining&q=ben", PAGES)).toEqual({
      page: "patients",
      segments: ["12", "sessions"],
      query: { status: "Declining", q: "ben" },
    });
  });

  it("falls back to the first page for an unknown or empty path", () => {
    expect(parseRoute("nowhere/3", PAGES)).toEqual({ page: "dashboard", segments: [], query: {} });
    expect(parseRoute("", PAGES)).toEqual({ page: "dashboard", segments: [], query: {} });
  });
});

describe("useRoute", () => {
  it("starts a new screen at its top and keeps the scroll position between tabs", () => {
    window.location.hash = "#/dashboard";
    const { result } = renderHook(() => useRoute(PAGES));
    document.documentElement.scrollTop = 400;
    act(() => result.current.navigate("patients/12"));
    expect(document.documentElement.scrollTop).toBe(0);

    document.documentElement.scrollTop = 250;
    act(() => result.current.navigate("patients/12/sessions"));
    expect(document.documentElement.scrollTop).toBe(250);
  });
});

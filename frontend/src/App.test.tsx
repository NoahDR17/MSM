import { screen } from "@testing-library/react";

import { AUTH, BUSINESS, LOGGED_IN, LOGGED_OUT, mockApi } from "./test/mockApi";
import { renderApp } from "./test/renderApp";

describe("protected routes", () => {
  it("sends a logged-out visitor to the login page", async () => {
    mockApi({ [`GET ${AUTH}/session`]: [401, LOGGED_OUT] });
    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
  });

  it("sends a new user without a business to the setup wizard", async () => {
    mockApi({
      [`GET ${AUTH}/session`]: [200, LOGGED_IN],
      "GET /api/business/": [404, { detail: "No business set up yet." }],
      "GET /api/presets/": [200, []],
    });
    renderApp("/");

    expect(
      await screen.findByRole("heading", { name: "Set up your business" }),
    ).toBeInTheDocument();
  });

  it("sends a user who stopped halfway back to the setup wizard", async () => {
    mockApi({
      [`GET ${AUTH}/session`]: [200, LOGGED_IN],
      "GET /api/business/": [200, { ...BUSINESS, setup_completed: false }],
      "GET /api/business/hours/": [200, []],
      "GET /api/presets/": [200, []],
    });
    renderApp("/");

    expect(
      await screen.findByRole("heading", { name: "Set up your business" }),
    ).toBeInTheDocument();
  });

  it("shows the home page once setup is finished", async () => {
    mockApi({
      [`GET ${AUTH}/session`]: [200, LOGGED_IN],
      "GET /api/business/": [200, BUSINESS],
    });
    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Shine On Valeting" })).toBeInTheDocument();
  });

  it("sends a logged-in user away from the login page", async () => {
    mockApi({
      [`GET ${AUTH}/session`]: [200, LOGGED_IN],
      "GET /api/business/": [200, BUSINESS],
    });
    renderApp("/login");

    expect(await screen.findByRole("heading", { name: "Shine On Valeting" })).toBeInTheDocument();
  });

  it("says so when the server can't be reached", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    renderApp("/");

    expect(await screen.findByText(/Can't reach the server/)).toBeInTheDocument();
  });
});

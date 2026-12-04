import { fireEvent, screen } from "@testing-library/react";

import { AUTH, BUSINESS, LOGGED_IN, VALETING_PRESET, mockApi } from "../test/mockApi";
import { renderApp } from "../test/renderApp";

function setupApi() {
  let business: Record<string, unknown> | null = null;
  return mockApi({
    [`GET ${AUTH}/session`]: [200, LOGGED_IN],
    "GET /api/presets/": [200, [VALETING_PRESET]],
    "GET /api/business/": () => (business ? [200, business] : [404, { detail: "None" }]),
    "POST /api/business/": (body) => {
      const { name } = body as { name: string };
      business = { ...BUSINESS, name, setup_completed: false };
      return [201, business];
    },
    "GET /api/business/hours/": [200, []],
    "PUT /api/business/hours/": (body) => [200, body],
    "PATCH /api/business/": (body) => {
      business = { ...business, ...(body as object) };
      return [200, business];
    },
  });
}

describe("setup wizard", () => {
  it("creates the business, saves the hours and finishes setup", async () => {
    const api = setupApi();
    renderApp("/setup");

    // Step 1: business
    fireEvent.change(await screen.findByLabelText("Your name"), { target: { value: "Dan" } });
    fireEvent.change(screen.getByLabelText("Business name"), {
      target: { value: "Shine On Valeting" },
    });
    expect(await screen.findByLabelText(/Mobile car valeting/)).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Next: working hours" }));

    // Step 2: hours, pre-filled from the valeting preset (Mon-Fri 08:00-17:00)
    expect(await screen.findByLabelText("Monday start")).toHaveValue("08:00");
    expect(screen.getByLabelText("Sunday")).not.toBeChecked();
    fireEvent.click(screen.getByLabelText("Friday")); // take Fridays off
    fireEvent.click(screen.getByRole("button", { name: "Next: travel time" }));

    // Step 3: travel time
    fireEvent.change(await screen.findByLabelText("Time between jobs"), {
      target: { value: "30" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Finish setup" }));

    expect(await screen.findByRole("heading", { name: "Shine On Valeting" })).toBeInTheDocument();
    expect(api.calls("POST /api/business/")).toEqual([
      { owner_name: "Dan", name: "Shine On Valeting", trade_preset: "valeting" },
    ]);
    expect(api.calls("PUT /api/business/hours/")).toEqual([
      [0, 1, 2, 3].map((weekday) => ({ weekday, start_time: "08:00", end_time: "17:00" })),
    ]);
    expect(api.calls("PATCH /api/business/")).toEqual([
      { travel_buffer_mins: 30, setup_completed: true },
    ]);
  });

  it("won't save a day that finishes before it starts", async () => {
    const api = setupApi();
    renderApp("/setup");

    fireEvent.change(await screen.findByLabelText("Your name"), { target: { value: "Dan" } });
    fireEvent.change(screen.getByLabelText("Business name"), { target: { value: "Shine" } });
    await screen.findByLabelText(/Mobile car valeting/);
    fireEvent.click(screen.getByRole("button", { name: "Next: working hours" }));

    fireEvent.change(await screen.findByLabelText("Tuesday finish"), {
      target: { value: "07:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Next: travel time" }));

    expect(await screen.findByText(/Tuesday: the finish time must be after/)).toBeInTheDocument();
    expect(api.calls("PUT /api/business/hours/")).toEqual([]);
  });

  it("shows the server's error for a missing business name", async () => {
    mockApi({
      [`GET ${AUTH}/session`]: [200, LOGGED_IN],
      "GET /api/presets/": [200, [VALETING_PRESET]],
      "GET /api/business/": [404, { detail: "None" }],
      "POST /api/business/": [400, { name: ["This field may not be blank."] }],
    });
    renderApp("/setup");

    fireEvent.change(await screen.findByLabelText("Your name"), { target: { value: "Dan" } });
    await screen.findByLabelText(/Mobile car valeting/);
    fireEvent.click(screen.getByRole("button", { name: "Next: working hours" }));

    expect(await screen.findByText("This field may not be blank.")).toBeInTheDocument();
  });
});

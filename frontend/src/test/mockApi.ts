/**
 * Fake the Django API in tests by replacing fetch.
 *
 *   const api = mockApi({
 *     "GET /api/auth/browser/v1/auth/session": [401, LOGGED_OUT],
 *     "POST /api/business/": (body) => [201, { ...body }],
 *   });
 *   ...
 *   expect(api.calls("POST /api/business/")[0]).toEqual({ name: "Shine" });
 *
 * GET /api/csrf/ is answered automatically. Anything not listed fails the request
 * with a 599 so a missing mock is obvious.
 */

import { vi } from "vitest";

type Reply = [status: number, body?: unknown];
type Handler = Reply | ((body: unknown) => Reply);

export function mockApi(routes: Record<string, Handler>) {
  const log: { key: string; body: unknown }[] = [];

  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = (init.method ?? "GET").toUpperCase();
    const key = `${method} ${url}`;
    const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    log.push({ key, body });

    if (key === "GET /api/csrf/") {
      document.cookie = "csrftoken=test-token; path=/";
      return new Response(null, { status: 204 });
    }
    const handler = routes[key];
    if (!handler) {
      return new Response(JSON.stringify({ detail: `No mock for ${key}` }), { status: 599 });
    }
    const [status, replyBody] = typeof handler === "function" ? handler(body) : handler;
    if (replyBody === undefined) return new Response(null, { status });
    return new Response(JSON.stringify(replyBody), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });

  return {
    /** Bodies sent to one route, in order. */
    calls: (key: string) => log.filter((entry) => entry.key === key).map((entry) => entry.body),
  };
}

export const AUTH = "/api/auth/browser/v1/auth";

export const LOGGED_OUT = {
  status: 401,
  data: { flows: [{ id: "login" }, { id: "signup" }] },
  meta: { is_authenticated: false },
};

export const VERIFY_PENDING = {
  status: 401,
  data: { flows: [{ id: "login" }, { id: "verify_email", is_pending: true }] },
  meta: { is_authenticated: false },
};

export const LOGGED_IN = {
  status: 200,
  data: {
    user: { id: 1, email: "dan@example.com", display: "dan", has_usable_password: true },
    methods: [],
  },
  meta: { is_authenticated: true },
};

export const BUSINESS = {
  name: "Shine On Valeting",
  slug: "shine-on-valeting",
  trade_preset: "valeting",
  trade_preset_name: "Mobile car valeting",
  timezone: "Europe/London",
  travel_buffer_mins: 20,
  slot_interval_mins: 30,
  min_notice_hours: 24,
  max_days_ahead: 60,
  deposit_type: "none",
  deposit_value: 0,
  cancel_notice_hours: 24,
  setup_completed: true,
};

export const VALETING_PRESET = {
  key: "valeting",
  name: "Mobile car valeting",
  asset_kind: "Vehicle",
  asset_label: "Registration",
  asset_detail_fields: ["make", "model", "colour"],
  sizes: [
    { key: "small", label: "Small", hint: "" },
    { key: "medium", label: "Medium", hint: "" },
    { key: "large", label: "Large", hint: "" },
    { key: "van", label: "Van", hint: "" },
  ],
  default_hours: [0, 1, 2, 3, 4].map((weekday) => ({
    weekday,
    start_time: "08:00",
    end_time: "17:00",
  })),
  default_travel_buffer_mins: 20,
};

export const SAM = {
  id: 7,
  name: "Sam Jones",
  phone: "+447700900123",
  email: "",
  address_line1: "1 High Street",
  address_line2: "",
  town: "Liverpool",
  postcode: "L1 8JQ",
  notes: "Gate code 1234",
  do_not_contact: false,
  source: "manual",
  archived: false,
  archived_at: null,
  assets: [
    {
      id: 3,
      kind: "vehicle",
      label: "AB12CDE",
      size: "medium",
      details: { colour: "Blue", make: "Ford" },
      notes: "",
    },
  ],
  created_at: "2026-12-04T12:00:00Z",
  updated_at: "2026-12-04T12:00:00Z",
};

/** Logged in, set up, with the valeting preset: what every client screen needs. */
export const LOGGED_IN_ROUTES: Record<string, [number, unknown]> = {
  [`GET ${AUTH}/session`]: [200, LOGGED_IN],
  "GET /api/business/": [200, BUSINESS],
  "GET /api/presets/": [200, [VALETING_PRESET]],
};

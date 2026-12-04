import { ApiError, apiFetch } from "./client";

export type DepositType = "none" | "fixed" | "percent";

export type Business = {
  name: string;
  slug: string;
  trade_preset: string;
  trade_preset_name: string;
  timezone: string;
  travel_buffer_mins: number;
  slot_interval_mins: number;
  min_notice_hours: number;
  max_days_ahead: number;
  deposit_type: DepositType;
  deposit_value: number;
  cancel_notice_hours: number;
  setup_completed: boolean;
};

/** One working window. weekday: 0 = Monday ... 6 = Sunday. Times are "HH:MM". */
export type WorkingWindow = { weekday: number; start_time: string; end_time: string };

export type TradePreset = {
  key: string;
  name: string;
  asset_kind: string;
  asset_label: string;
  asset_detail_fields: string[];
  sizes: { key: string; label: string; hint: string }[];
  default_hours: WorkingWindow[];
  default_travel_buffer_mins: number;
};

/** Field name -> first error message, from a DRF 400 response. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || typeof error.body !== "object" || error.body === null) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [field, messages] of Object.entries(error.body)) {
    if (Array.isArray(messages) && typeof messages[0] === "string") result[field] = messages[0];
    else if (typeof messages === "string") result[field] = messages;
  }
  return result;
}

/** The user's business, or null if they haven't done setup step 1 yet. */
export async function getBusiness(): Promise<Business | null> {
  try {
    return await apiFetch<Business>("/business/");
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export const createBusiness = (data: { name: string; trade_preset: string; owner_name: string }) =>
  apiFetch<Business>("/business/", { method: "POST", body: JSON.stringify(data) });

export const updateBusiness = (data: Partial<Business>) =>
  apiFetch<Business>("/business/", { method: "PATCH", body: JSON.stringify(data) });

export const getWorkingHours = () => apiFetch<WorkingWindow[]>("/business/hours/");

export const saveWorkingHours = (week: WorkingWindow[]) =>
  apiFetch<WorkingWindow[]>("/business/hours/", { method: "PUT", body: JSON.stringify(week) });

export const getPresets = () => apiFetch<TradePreset[]>("/presets/");

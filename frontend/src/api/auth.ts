/**
 * django-allauth headless API (browser client), served by Django under /api/auth/.
 *
 * allauth answers every call with JSON that carries its own `status`. A 401 is not an
 * error here: it means "not logged in yet" and lists what can happen next in `flows`
 * (for example a pending `verify_email` after sign-up). So these helpers return the
 * body for any allauth answer and only throw when the server can't be reached.
 */

import { ApiError, apiFetch } from "./client";

const BASE = "/auth/browser/v1";
const TOO_MANY_MESSAGE = "Too many attempts. Please wait a few minutes and try again.";

export type AuthUser = {
  id: number;
  email: string;
  display: string;
  has_usable_password: boolean;
};

export type AuthFlow = { id: string; is_pending?: boolean };

export type AuthErrorItem = { message: string; code: string; param?: string };

export type AuthResponse = {
  status: number;
  data?: { user?: AuthUser; flows?: AuthFlow[] };
  meta?: { is_authenticated?: boolean };
  errors?: AuthErrorItem[];
};

function isAuthResponse(body: unknown): body is AuthResponse {
  return typeof body === "object" && body !== null && "status" in body;
}

async function authRequest(path: string, init: RequestInit = {}): Promise<AuthResponse> {
  try {
    return await apiFetch<AuthResponse>(`${BASE}${path}`, init);
  } catch (error) {
    if (error instanceof ApiError && isAuthResponse(error.body)) return error.body;
    if (error instanceof ApiError && error.status === 429) {
      return { status: 429, errors: [{ code: "too_many", message: TOO_MANY_MESSAGE }] };
    }
    throw error;
  }
}

const post = (path: string, body: unknown) =>
  authRequest(path, { method: "POST", body: JSON.stringify(body) });

export const getSession = () => authRequest("/auth/session");
export const logout = () => authRequest("/auth/session", { method: "DELETE" });
export const login = (email: string, password: string) =>
  post("/auth/login", { email, password });
export const signup = (email: string, password: string) =>
  post("/auth/signup", { email, password });
export const verifyEmail = (key: string) => post("/auth/email/verify", { key });
export const requestPasswordReset = (email: string) => post("/auth/password/request", { email });
export const resetPassword = (key: string, password: string) =>
  post("/auth/password/reset", { key, password });

export function isAuthenticated(response: AuthResponse | undefined): boolean {
  return response?.meta?.is_authenticated === true;
}

export function hasPendingFlow(response: AuthResponse, flowId: string): boolean {
  return Boolean(response.data?.flows?.some((flow) => flow.id === flowId && flow.is_pending));
}

/** Split allauth errors into per-field messages and messages for the whole form. */
export function authErrors(response: AuthResponse): {
  fields: Record<string, string>;
  form: string[];
} {
  const fields: Record<string, string> = {};
  const form: string[] = [];
  if (response.status === 429) form.push(TOO_MANY_MESSAGE);
  for (const error of response.errors ?? []) {
    if (error.param && !fields[error.param]) fields[error.param] = error.message;
    else if (!error.param && !form.includes(error.message)) form.push(error.message);
  }
  return { fields, form };
}

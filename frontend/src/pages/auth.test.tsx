import { fireEvent, screen } from "@testing-library/react";

import {
  AUTH,
  BUSINESS,
  LOGGED_IN,
  LOGGED_OUT,
  VERIFY_PENDING,
  mockApi,
} from "../test/mockApi";
import { renderApp } from "../test/renderApp";

/** Wait for the field (pages show "Loading…" while the session is checked), then type. */
async function fillIn(label: string, value: string) {
  fireEvent.change(await screen.findByLabelText(label), { target: { value } });
}

describe("sign up", () => {
  it("asks the user to check their inbox", async () => {
    const api = mockApi({
      [`GET ${AUTH}/session`]: [401, LOGGED_OUT],
      [`POST ${AUTH}/signup`]: [401, VERIFY_PENDING],
    });
    renderApp("/signup");

    await fillIn("Email", "dan@example.com");
    await fillIn("Password", "correct-horse-battery-9");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "Check your inbox" })).toBeInTheDocument();
    expect(screen.getByText("dan@example.com")).toBeInTheDocument();
    expect(api.calls(`POST ${AUTH}/signup`)).toEqual([
      { email: "dan@example.com", password: "correct-horse-battery-9" },
    ]);
  });

  it("shows a password error next to the field", async () => {
    mockApi({
      [`GET ${AUTH}/session`]: [401, LOGGED_OUT],
      [`POST ${AUTH}/signup`]: [
        400,
        {
          status: 400,
          errors: [
            {
              message: "This password is too common.",
              code: "password_too_common",
              param: "password",
            },
          ],
        },
      ],
    });
    renderApp("/signup");

    await fillIn("Email", "dan@example.com");
    await fillIn("Password", "password");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("This password is too common.")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true");
  });
});

describe("log in", () => {
  it("logs in and goes to the app", async () => {
    let loggedIn = false;
    mockApi({
      [`GET ${AUTH}/session`]: () => (loggedIn ? [200, LOGGED_IN] : [401, LOGGED_OUT]),
      [`POST ${AUTH}/login`]: () => {
        loggedIn = true;
        return [200, LOGGED_IN];
      },
      "GET /api/business/": [200, BUSINESS],
    });
    renderApp("/login");

    await fillIn("Email", "dan@example.com");
    await fillIn("Password", "correct-horse-battery-9");
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { name: "Shine On Valeting" })).toBeInTheDocument();
  });

  it("tells an unverified user to check their email", async () => {
    mockApi({
      [`GET ${AUTH}/session`]: [401, LOGGED_OUT],
      [`POST ${AUTH}/login`]: [401, VERIFY_PENDING],
    });
    renderApp("/login");

    await fillIn("Email", "dan@example.com");
    await fillIn("Password", "correct-horse-battery-9");
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText(/Please verify your email first/)).toBeInTheDocument();
  });

  it("shows allauth's message for a wrong password", async () => {
    mockApi({
      [`GET ${AUTH}/session`]: [401, LOGGED_OUT],
      [`POST ${AUTH}/login`]: [
        400,
        {
          status: 400,
          errors: [
            {
              message: "The email address and/or password you specified are not correct.",
              code: "email_password_mismatch",
            },
          ],
        },
      ],
    });
    renderApp("/login");

    await fillIn("Email", "dan@example.com");
    await fillIn("Password", "wrong");
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/are not correct/);
  });
});

describe("verify email", () => {
  it("logs the user in and starts setup", async () => {
    const api = mockApi({
      [`POST ${AUTH}/email/verify`]: [200, LOGGED_IN],
      [`GET ${AUTH}/session`]: [200, LOGGED_IN],
      "GET /api/business/": [404, { detail: "No business set up yet." }],
      "GET /api/presets/": [200, []],
    });
    renderApp("/verify-email/abc:123");

    expect(
      await screen.findByRole("heading", { name: "Set up your business" }),
    ).toBeInTheDocument();
    expect(api.calls(`POST ${AUTH}/email/verify`)).toEqual([{ key: "abc:123" }]);
  });

  it("explains an expired link", async () => {
    mockApi({
      [`POST ${AUTH}/email/verify`]: [
        400,
        {
          status: 400,
          errors: [{ message: "Invalid or expired key.", code: "invalid", param: "key" }],
        },
      ],
    });
    renderApp("/verify-email/old-key");

    expect(await screen.findByText(/expired or has already been used/)).toBeInTheDocument();
  });
});

describe("password reset", () => {
  it("doesn't reveal whether the account exists", async () => {
    mockApi({
      [`GET ${AUTH}/session`]: [401, LOGGED_OUT],
      [`POST ${AUTH}/password/request`]: [200, { status: 200 }],
    });
    renderApp("/forgot-password");

    await fillIn("Email", "nobody@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Email me a reset link" }));

    expect(await screen.findByText(/If there's an account for/)).toBeInTheDocument();
  });

  it("sends the user to log in after choosing a new password", async () => {
    mockApi({
      [`GET ${AUTH}/session`]: [401, LOGGED_OUT],
      [`POST ${AUTH}/password/reset`]: [401, LOGGED_OUT],
    });
    renderApp("/reset-password/1-abc");

    await fillIn("New password", "a-brand-new-password-42");
    fireEvent.click(screen.getByRole("button", { name: "Save new password" }));

    expect(await screen.findByText(/Your password has been changed/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Log in" })).toBeInTheDocument();
  });
});

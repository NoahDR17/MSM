import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";

import App from "./App";

function renderApp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function mockFetch(status: number, body: unknown) {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

describe("App", () => {
  it("shows the API as connected when the health check passes", async () => {
    mockFetch(200, { status: "ok", database: "ok" });
    renderApp();

    expect(await screen.findByText("API connected")).toBeInTheDocument();
  });

  it("shows a clear message when the API is down", async () => {
    mockFetch(503, { status: "error", database: "unreachable" });
    renderApp();

    expect(await screen.findByText(/API unreachable/)).toBeInTheDocument();
  });
});

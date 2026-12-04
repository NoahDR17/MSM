import { fireEvent, screen, within } from "@testing-library/react";

import { LOGGED_IN_ROUTES, SAM, mockApi } from "../../test/mockApi";
import { renderApp } from "../../test/renderApp";

async function type(label: string, value: string) {
  fireEvent.change(await screen.findByLabelText(label), { target: { value } });
}

describe("clients list", () => {
  it("shows clients with their phone and registration", async () => {
    mockApi({ ...LOGGED_IN_ROUTES, "GET /api/clients/": [200, [SAM]] });
    renderApp("/clients");

    const link = await screen.findByRole("link", { name: /Sam Jones/ });
    expect(link).toHaveTextContent("07700 900123 · AB12 CDE");
    expect(link).toHaveAttribute("href", "/clients/7");
  });

  it("searches as you type", async () => {
    const api = mockApi({
      ...LOGGED_IN_ROUTES,
      "GET /api/clients/": [200, [SAM]],
      "GET /api/clients/?search=zz99": [200, []],
    });
    renderApp("/clients");

    await type("Search clients", "zz99");

    expect(await screen.findByText(/No clients match "zz99"/)).toBeInTheDocument();
    expect(api.calls("GET /api/clients/?search=zz99")).toHaveLength(1);
  });
});

describe("add client", () => {
  it("saves the client and their car in one go", async () => {
    const api = mockApi({
      ...LOGGED_IN_ROUTES,
      "POST /api/clients/": [201, SAM],
      "GET /api/clients/7/": [200, SAM],
    });
    renderApp("/clients/new");

    await type("Name", "Sam Jones");
    await type("Phone", "07700 900123");
    await type("Registration", "ab12 cde");
    fireEvent.click(await screen.findByLabelText("Medium"));
    fireEvent.click(screen.getByRole("button", { name: "Save client" }));

    expect(await screen.findByRole("heading", { name: "Sam Jones" })).toBeInTheDocument();
    expect(api.calls("POST /api/clients/")).toEqual([
      {
        name: "Sam Jones",
        phone: "07700 900123",
        first_asset: { label: "AB12 CDE", size: "medium", details: {} },
      },
    ]);
  });

  it("doesn't send a car when no registration is typed", async () => {
    const api = mockApi({
      ...LOGGED_IN_ROUTES,
      "POST /api/clients/": [201, { ...SAM, assets: [] }],
      "GET /api/clients/7/": [200, { ...SAM, assets: [] }],
    });
    renderApp("/clients/new");

    await type("Name", "Sam Jones");
    await type("Phone", "07700 900123");
    fireEvent.click(screen.getByRole("button", { name: "Save client" }));

    expect(await screen.findByRole("heading", { name: "Sam Jones" })).toBeInTheDocument();
    expect(api.calls("POST /api/clients/")).toEqual([
      { name: "Sam Jones", phone: "07700 900123", first_asset: null },
    ]);
  });

  it("warns when the phone number is already saved", async () => {
    mockApi({
      ...LOGGED_IN_ROUTES,
      "GET /api/clients/?phone=07700+900123&archived=all": [200, [SAM]],
    });
    renderApp("/clients/new");

    await type("Phone", "07700 900123");
    fireEvent.blur(screen.getByLabelText("Phone"));

    const warning = await screen.findByText(/already saved for/);
    expect(within(warning).getByRole("link", { name: "Sam Jones" })).toHaveAttribute(
      "href",
      "/clients/7",
    );
  });

  it("shows the server's error next to the phone field", async () => {
    mockApi({
      ...LOGGED_IN_ROUTES,
      "POST /api/clients/": [400, { phone: ["Enter a valid phone number, e.g. 07700 900123."] }],
    });
    renderApp("/clients/new");

    await type("Name", "Sam");
    await type("Phone", "123");
    fireEvent.click(screen.getByRole("button", { name: "Save client" }));

    expect(await screen.findByText(/Enter a valid phone number/)).toBeInTheDocument();
    expect(screen.getByLabelText("Phone")).toHaveAttribute("aria-invalid", "true");
  });
});

describe("client detail", () => {
  it("has call, text, WhatsApp and map links", async () => {
    mockApi({ ...LOGGED_IN_ROUTES, "GET /api/clients/7/": [200, SAM] });
    renderApp("/clients/7");

    expect(await screen.findByRole("link", { name: "Call" })).toHaveAttribute(
      "href",
      "tel:+447700900123",
    );
    expect(screen.getByRole("link", { name: "Text" })).toHaveAttribute("href", "sms:+447700900123");
    expect(screen.getByRole("link", { name: "WhatsApp" })).toHaveAttribute(
      "href",
      "https://wa.me/447700900123",
    );
    expect(screen.getByRole("link", { name: "Open in Maps" })).toHaveAttribute(
      "href",
      expect.stringContaining("L1%208JQ"),
    );
    expect(screen.getByText("AB12 CDE")).toBeInTheDocument();
    expect(await screen.findByText("Medium · Blue · Ford")).toBeInTheDocument();
  });

  it("adds another car", async () => {
    const api = mockApi({
      ...LOGGED_IN_ROUTES,
      "GET /api/clients/7/": [200, SAM],
      "POST /api/assets/": [201, { id: 4, label: "XY34ZZZ" }],
    });
    renderApp("/clients/7");

    fireEvent.click(await screen.findByRole("button", { name: "Add a vehicle" }));
    await type("Registration", "xy34 zzz");
    fireEvent.click(screen.getByLabelText("Van"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await screen.findByRole("button", { name: "Add a vehicle" }); // form closes when saved
    expect(api.calls("POST /api/assets/")).toEqual([
      { label: "XY34 ZZZ", size: "van", details: {}, client: 7 },
    ]);
  });

  it("asks twice before deleting", async () => {
    const api = mockApi({
      ...LOGGED_IN_ROUTES,
      "GET /api/clients/7/": [200, SAM],
      "DELETE /api/clients/7/": [204],
      "GET /api/clients/": [200, []],
    });
    renderApp("/clients/7");

    fireEvent.click(await screen.findByRole("button", { name: "Delete client" }));
    expect(api.calls("DELETE /api/clients/7/")).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Tap again to delete for good" }));

    expect(await screen.findByRole("heading", { name: "Clients" })).toBeInTheDocument();
    expect(api.calls("DELETE /api/clients/7/")).toHaveLength(1);
  });

  it("says so when the client doesn't exist", async () => {
    mockApi({ ...LOGGED_IN_ROUTES, "GET /api/clients/99/": [404, { detail: "Not found." }] });
    renderApp("/clients/99");

    expect(await screen.findByText("That client doesn't exist.")).toBeInTheDocument();
  });
});

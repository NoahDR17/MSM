import { formatPhone, formatRegistration, mapsHref, whatsappHref } from "./format";

describe("formatPhone", () => {
  it.each([
    ["+447700900123", "07700 900123"],
    ["+442079460018", "020 7946 0018"],
    ["+441511234567", "0151 123 4567"],
    ["+14155550100", "+14155550100"],
  ])("shows %s as %s", (stored, shown) => {
    expect(formatPhone(stored)).toBe(shown);
  });
});

describe("formatRegistration", () => {
  it("adds the space to a current UK plate", () => {
    expect(formatRegistration("AB12CDE")).toBe("AB12 CDE");
  });

  it("leaves other plates alone", () => {
    expect(formatRegistration("A123BCD")).toBe("A123BCD");
  });
});

describe("links", () => {
  it("builds a WhatsApp link without the plus", () => {
    expect(whatsappHref("+447700900123")).toBe("https://wa.me/447700900123");
  });

  it("encodes the address for Google Maps", () => {
    expect(mapsHref("1 High St, L1 8JQ")).toContain("query=1%20High%20St%2C%20L1%208JQ");
  });
});

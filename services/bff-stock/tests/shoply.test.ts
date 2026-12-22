// Which calls Shoply may make through the server.
import { describe, expect, it } from "vitest";
import { shoplyTarget } from "../src/shoply.ts";

const id = "11111111-1111-4111-8111-111111111111";

describe("shoplyTarget", () => {
  it("opens the store admin's own parts of the core API with their query", () => {
    expect(shoplyTarget("/api/bff/shoply/api/v1/admin/storefront/orders?limit=100", "GET")).toBe("/api/v1/admin/storefront/orders?limit=100");
    expect(shoplyTarget("/api/bff/shoply/api/v1/admin/storefront/launches/" + id + "/cancel", "POST")).toBe(`/api/v1/admin/storefront/launches/${id}/cancel`);
    expect(shoplyTarget("/api/bff/shoply/api/v1/admin/payment-providers/paystack/credentials/TEST/activate", "POST")).toContain("/paystack/credentials/TEST/activate");
    expect(shoplyTarget(`/api/bff/shoply/api/v1/catalog/products/${id}`, "PUT")).toBe(`/api/v1/catalog/products/${id}`);
    expect(shoplyTarget(`/api/bff/shoply/api/v1/catalog/variants/by-product/${id}`, "GET")).toContain("/variants/by-product/");
    expect(shoplyTarget("/api/bff/shoply/api/v1/media/upload", "POST")).toBe("/api/v1/media/upload");
    expect(shoplyTarget("/api/bff/shoply/api/v1/storefront/shop", "GET")).toBe("/api/v1/storefront/shop");
    expect(shoplyTarget("/api/bff/shoply/api/v1/storefront/quote", "POST")).toBe("/api/v1/storefront/quote");
  });

  it("refuses everything else, by method as well as by address", () => {
    for (const [url, method] of [
      ["/api/bff/shoply/api/v1/auth/login", "POST"],
      ["/api/bff/shoply/api/v1/users", "GET"],
      ["/api/bff/shoply/api/v1/workflows/pos/menu", "GET"],
      ["/api/bff/shoply/api/v1/catalog/products", "GET"],
      [`/api/bff/shoply/api/v1/catalog/products/${id}`, "DELETE"],
      [`/api/bff/shoply/api/v1/catalog/variants/${id}`, "DELETE"],
      ["/api/bff/shoply/api/v1/media/upload", "GET"],
      ["/api/bff/shoply/api/v1/storefront/checkout", "POST"],
      ["/api/bff/shoply/api/v1/storefront/shop", "DELETE"],
      ["/api/bff/tickets/rpc", "POST"],
      ["/api/v1/admin/storefront/orders", "GET"],
    ] as const)
      expect(shoplyTarget(url, method), `${method} ${url}`).toBeNull();
  });

  it("refuses an address that tries to climb out of an open one", () => {
    for (const url of [
      "/api/bff/shoply/api/v1/admin/storefront/../../auth/login",
      "/api/bff/shoply/api/v1/admin/storefront/%2e%2e/auth",
      "/api/bff/shoply/api/v1/admin/storefront%2f..%2fx",
      "/api/bff/shoply/api/v1/admin/storefront\\..\\x",
      "/api/bff/shoply/api/v1/admin/storefront/orders%00",
    ])
      expect(shoplyTarget(url, "GET"), url).toBeNull();
  });
});

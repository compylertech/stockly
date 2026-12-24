import { expect, test } from "vitest";
import { landingFor } from "../../shell/src/landing";

const table = { "portal.elysiumsuites.com": "#/frontdesk" };

test("Elysium's portal opens on Frontdesk when no address, or Stockly's dashboard, was asked for", () => {
  for (const hash of ["", "#", "#/", "#/app", "#/app/", "#/app/dashboard", "#/app/dashboard/"]) {
    expect(landingFor("portal.elysiumsuites.com", hash, table), hash).toBe("#/frontdesk");
  }
  expect(landingFor("Portal.ElysiumSuites.com", "#/app/dashboard", table)).toBe("#/frontdesk");
});

test("any other address, or any other host, is left as it was", () => {
  expect(landingFor("portal.elysiumsuites.com", "#/app/stock", table)).toBeUndefined();
  expect(landingFor("portal.elysiumsuites.com", "#/pos", table)).toBeUndefined();
  expect(landingFor("portal.elysiumsuites.com", "#/frontdesk/bookings", table)).toBeUndefined();
  expect(landingFor("stockly.example.com", "#/app/dashboard", table)).toBeUndefined();
  expect(landingFor("localhost", "", table)).toBeUndefined();
});

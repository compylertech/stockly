// Puts Elysium Suites & Apartments into the core API as a property with its room types and rooms, from what https://elysiumsuites.com/rooms-and-suites lists
// (scripts/elysium-rooms.json, taken from the site's own room list).
// The hotel is a property (Commercial / Hotels & Rentals / Hotel); each kind of room is a ROOM_TYPE unit under it (rate, beds, guests, amenities);
// each room is a unit under its type. Safe to run again: whatever already exists, by code, is left alone.
//   TENANT=elysium EMAIL=... PASSWORD=... node scripts/seed-elysium.mjs [--dry]      (BACKEND_URL defaults to http://127.0.0.1:8083)
import { readFileSync } from "node:fs";

const BASE = (process.env.BACKEND_URL ?? "http://127.0.0.1:8083").replace(/[/]+$/, "");
const { TENANT, EMAIL, PASSWORD } = process.env;
const DRY = process.argv.includes("--dry");
const ROOM_TYPES = JSON.parse(readFileSync(new URL("./elysium-rooms.json", import.meta.url), "utf8"));

const PROPERTY = {
  code: "ELYSIUM",
  name: "Elysium Suites & Apartments",
  shortDescription: "Serviced suites and apartments at GM-109-8164, Pantang West, Accra.",
  description: "Elysium Suites & Apartments, GM-109-8164, Pantang West, Accra. Reservations: reservations@elysiumsuites.com, +233 54 609 1276, +233 (0)30 251 1751.",
  propertyCategory: "COMMERCIAL",
  propertyType: "HOTELS_AND_RENTALS",
  propertySubtype: "HOTEL",
  status: "ACTIVE",
  currency: "GHS",
  priceUnit: "NIGHT",
};

/** What each kind of room is: its unit type, and the bedrooms where the site's name gives a number. */
const KIND = {
  RS005: { unitType: "STUDIO", bedrooms: 0 },
  RS003: { unitType: "ONE_BED", bedrooms: 1 },
  RS001: { unitType: "ONE_BED", bedrooms: 1 },
  RS002: { unitType: "ONE_BED", bedrooms: 1 },
  RS004: { unitType: "TWO_BED", bedrooms: 2 },
  RS006: { unitType: "PENTHOUSE" },
};

const slug = (text) => text.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "");
/** "Chara I & Chara II" is two rooms; "Penthouse" is one. */
const roomsOf = (type) => type.tier.split("&").map((t) => t.trim()).filter(Boolean);

async function call(method, path, { token, body, allow = [] } = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers: { "content-type": "application/json", "x-tenant-id": TENANT ?? "", ...(token && { authorization: "Bearer " + token }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await response.json().catch(() => null);
  if (!response.ok && !allow.includes(response.status)) throw new Error(`${method} ${path} -> ${response.status} ${json?.error?.message ?? json?.message ?? ""}`);
  return { status: response.status, data: json && typeof json === "object" && "success" in json ? json.data : json };
}

if (DRY) {
  console.log(`property ${PROPERTY.code}: ${PROPERTY.name} (${PROPERTY.propertyCategory} / ${PROPERTY.propertyType} / ${PROPERTY.propertySubtype})`);
  for (const t of ROOM_TYPES) {
    console.log(`  room type ${t.code}: ${t.name}, GHS ${t.price}/night, ${t.bed} x1, up to ${t.maxGuests} (${KIND[t.code].unitType})`);
    for (const r of roomsOf(t)) console.log(`    room ${slug(r)}: ${r}`);
  }
  process.exit(0);
}
if (!TENANT || !EMAIL || !PASSWORD) {
  console.error("Set TENANT, EMAIL and PASSWORD (and BACKEND_URL if not local). Use --dry to see what would be created.");
  process.exit(1);
}

const login = await call("POST", "/api/v1/auth/login", { body: { email: EMAIL, password: PASSWORD } });
const token = login.data?.accessToken;
if (!token) throw new Error("Sign-in did not give a token.");

let property = (await call("GET", "/api/v1/properties/by-code/" + PROPERTY.code, { token, allow: [404] })).data;
if (!property?.id) {
  property = (await call("POST", "/api/v1/properties", { token, body: PROPERTY })).data;
  console.log("created property", property.id);
} else console.log("property exists", property.id);

const existing = (await call("GET", "/api/v1/property-units/by-property/" + property.id, { token })).data ?? [];
const have = new Map(existing.map((u) => [u.code, u]));
const make = async (unit) => {
  if (have.has(unit.code)) return have.get(unit.code);
  const made = (await call("POST", "/api/v1/property-units", { token, body: { propertyId: property.id, status: "AVAILABLE", currency: "GHS", priceUnit: "NIGHT", ...unit } })).data;
  have.set(unit.code, made);
  console.log("created", unit.unitType === "ROOM_TYPE" ? "room type" : "room", unit.code);
  return made;
};

let sort = 0;
for (const type of ROOM_TYPES) {
  const kind = KIND[type.code];
  const shared = { basePrice: type.price, maxGuests: type.maxGuests, bedConfiguration: { [type.bed]: 1 }, ...(kind.bedrooms !== undefined && { bedrooms: kind.bedrooms }) };
  const parent = await make({
    code: type.code,
    name: type.name,
    description: type.description,
    unitType: "ROOM_TYPE",
    bookable: false,
    sortOrder: ++sort,
    ...shared,
    attributes: { tier: type.tier, slogan: type.slogan, amenities: type.amenities, highlights: type.highlights, source: "https://elysiumsuites.com/rooms-and-suites" },
  });
  for (const name of roomsOf(type)) await make({ code: slug(name), name, unitType: kind.unitType, parentUnitId: parent.id, bookable: true, sortOrder: ++sort, ...shared });
}
console.log("done");

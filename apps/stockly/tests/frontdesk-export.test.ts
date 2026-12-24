import { expect, test } from "vitest";
import { crc32, passwordHash, workbook } from "../../frontdesk/src/xlsx";
import { dailyReport, rangeReport, reportDays, stayRows } from "../../frontdesk/src/dailyReport";

/** Reads the stored zip back: the files by name, each checked against its recorded CRC. */
function unzip(bytes: Uint8Array): Record<string, string> {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: Record<string, string> = {};
  const end = bytes.length - 22;
  expect(v.getUint32(end, true)).toBe(0x06054b50);
  const count = v.getUint16(end + 10, true);
  let at = v.getUint32(end + 16, true);
  for (let i = 0; i < count; i++) {
    expect(v.getUint32(at, true)).toBe(0x02014b50);
    const crc = v.getUint32(at + 16, true);
    const size = v.getUint32(at + 20, true);
    const nameLength = v.getUint16(at + 28, true);
    const local = v.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.slice(at + 46, at + 46 + nameLength));
    const start = local + 30 + v.getUint16(local + 26, true);
    const data = bytes.slice(start, start + size);
    expect(crc32(data)).toBe(crc);
    out[name] = new TextDecoder().decode(data);
    at += 46 + nameLength;
  }
  return out;
}

const room = (id: string, number: string, status: string, extra = {}) => ({ id, number, type: "Studio", floor: 1, status, ...extra }) as never;
const booking = (id: string, roomId: string, checkIn: string, checkOut: string, status = "Confirmed") =>
  ({ id, bookingId: "b" + id, name: "Guest " + id, room: "Chara", roomNumber: "-", checkIn, checkOut, amount: "GH₵100.00", source: "Walk-in", status, guestId: "g", roomId, roomTypes: ["Studio"] }) as never;

test("a workbook is a sound zip of the files Excel expects, and every sheet is protected against editing", () => {
  const files = unzip(workbook([{ name: "Day: 1/2", rows: [[{ v: "Head", style: "head" }, "a & b <c>"], [1, { v: 2.5, style: "money" }]] }]));
  expect(Object.keys(files).sort()).toEqual(["[Content_Types].xml", "_rels/.rels", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml"]);
  expect(files["xl/workbook.xml"]).toContain('<sheet name="Day  1 2"');
  expect(files["xl/workbook.xml"]).toContain("lockStructure");
  expect(files["xl/workbook.xml"]).toContain("readOnlyRecommended");
  const sheet = files["xl/worksheets/sheet1.xml"];
  expect(sheet).toMatch(/<sheetProtection sheet="1" objects="1" scenarios="1" password="[0-9A-F]{4}"\/>/);
  expect(sheet).toContain("a &amp; b &lt;c&gt;");
  expect(sheet).toContain('<c r="A2"><v>1</v></c>');
  expect(sheet.indexOf("</sheetData>")).toBeLessThan(sheet.indexOf("<sheetProtection"));
});

test("the sheet password hash is Excel's own (the known value for 'password')", () => {
  expect(passwordHash("password")).toBe("83AF");
});

test("a day's report lists who arrives, leaves and stays, each room's state, and the money received", () => {
  const bookings = [booking("1", "r1", "2027-03-10", "2027-03-12"), booking("2", "r2", "2027-03-08", "2027-03-10"), booking("3", "r9", "2027-03-09", "2027-03-11"), booking("4", "r1", "2027-03-10", "2027-03-11", "Cancelled")];
  const rooms = [room("r1", "Chara I", "available"), room("r2", "Chara II", "available"), room("r3", "Chara III", "maintenance")];
  expect(Object.fromEntries(Object.entries(stayRows(bookings, "2027-03-10")).map(([k, v]) => [k, v.map((b) => b.id)]))).toEqual({ arrivals: ["1"], departures: ["2"], inHouse: ["1", "3"] });
  const payments = [
    { number: "P1", bookingNumber: "1", guest: "Guest 1", method: "Cash", status: "Received", value: 150, amount: "GH₵150.00", date: "2027-03-10", note: "" },
    { number: "P2", bookingNumber: "2", guest: "Guest 2", method: "Cash", status: "Failed", value: 999, amount: "x", date: "2027-03-10", note: "" },
    { number: "P3", bookingNumber: "3", guest: "Guest 3", method: "Cash", status: "Received", value: 50, amount: "x", date: "2027-03-09", note: "" },
  ] as never[];
  const sheets = dailyReport({ hotel: "Elysium", date: "2027-03-10", today: "2027-03-15", rooms, bookings, payments });
  expect(sheets.map((s) => s.name)).toEqual(["Summary", "Arrivals", "Departures", "In house", "Rooms", "Payments"]);
  const summary = Object.fromEntries(sheets[0].rows.filter((r) => r.length === 2 && typeof r[0] === "string").map((r) => [r[0], typeof r[1] === "object" && r[1] ? (r[1] as { v: number }).v : r[1]]));
  expect(summary).toMatchObject({ Arrivals: 1, Departures: 1, "Guests staying (in the house)": 2, "Rooms occupied": 1, "Rooms available": 1, "Rooms out of service": 1, "Payments received": 1, "Money received": 150 });
  expect(sheets[4].rows.slice(1).map((r) => [r[0], r[3]])).toEqual([["Chara I", "Occupied"], ["Chara II", "Available"], ["Chara III", "Out of service (as today)"]]);
});

test("a report over several days keeps only the chosen weekdays, one summary line a day, and each stay with its day", () => {
  // 2027-03-08 is a Monday; Monday to Friday leaves out the weekend.
  expect(reportDays("2027-03-08", "2027-03-14", [1, 2, 3, 4, 5])).toEqual(["2027-03-08", "2027-03-09", "2027-03-10", "2027-03-11", "2027-03-12"]);
  expect(reportDays("2027-03-13", "2027-03-14", [1, 2, 3, 4, 5])).toEqual([]);
  expect(reportDays("2027-03-10", "2027-03-08", [1, 2, 3])).toEqual([]);
  const bookings = [booking("1", "r1", "2027-03-10", "2027-03-12"), booking("2", "r2", "2027-03-08", "2027-03-10"), booking("4", "r1", "2027-03-10", "2027-03-11", "Cancelled")];
  const payments = [{ number: "P1", bookingNumber: "1", guest: "Guest 1", method: "Cash", status: "Received", value: 150, amount: "x", date: "2027-03-10", note: "" }] as never[];
  const days = reportDays("2027-03-09", "2027-03-11", [0, 1, 2, 3, 4, 5, 6]);
  const sheets = rangeReport({ hotel: "Elysium", today: "2027-03-15", days, rooms: [], bookings, payments });
  expect(sheets.map((s) => s.name)).toEqual(["Summary", "Arrivals", "Departures", "In house", "Payments"]);
  const line = (day: string) => sheets[0].rows.find((r) => r[0] === day)!.slice(0, 7).map((c) => (typeof c === "object" && c ? (c as { v: unknown }).v : c));
  expect(line("2027-03-09")).toEqual(["2027-03-09", "Tue", 0, 0, 1, 0, 0]);
  expect(line("2027-03-10")).toEqual(["2027-03-10", "Wed", 1, 1, 1, 1, 150]);
  expect(sheets[1].rows.slice(1).map((r) => [r[0], r[2]])).toEqual([["2027-03-10", "1"]]);
  expect(sheets[2].rows.slice(1).map((r) => [r[0], r[2]])).toEqual([["2027-03-10", "2"]]);
});

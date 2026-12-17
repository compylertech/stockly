/** Date ranges the reports are asked for, as YYYY-MM-DD days, and the CSV a report is saved as. */

export type Preset = "this-week" | "this-month" | "last-month" | "this-quarter" | "this-year";

export const PRESETS: { value: Preset; label: string }[] = [
  { value: "this-week", label: "This Week" },
  { value: "this-month", label: "This Month" },
  { value: "last-month", label: "Last Month" },
  { value: "this-quarter", label: "This Quarter" },
  { value: "this-year", label: "This Year" },
];

const day = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));

/** The range a preset means on a given day (Monday starts the week). */
export function rangeOf(preset: Preset, today: Date = new Date()): { from: string; to: string } {
  const y = today.getFullYear();
  const m = today.getMonth();
  switch (preset) {
    case "this-week": {
      const back = (today.getDay() + 6) % 7;
      return { from: day(utc(y, m, today.getDate() - back)), to: day(utc(y, m, today.getDate() - back + 6)) };
    }
    case "last-month":
      return { from: day(utc(y, m - 1, 1)), to: day(utc(y, m, 0)) };
    case "this-quarter": {
      const q = Math.floor(m / 3) * 3;
      return { from: day(utc(y, q, 1)), to: day(utc(y, q + 3, 0)) };
    }
    case "this-year":
      return { from: day(utc(y, 0, 1)), to: day(utc(y, 11, 31)) };
    default:
      return { from: day(utc(y, m, 1)), to: day(utc(y, m + 1, 0)) };
  }
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** "Dec 1 - Dec 31, 2026" */
export function describe(from: string, to: string): string {
  const f = (iso: string, year: boolean) => {
    const d = new Date(iso + "T00:00:00Z");
    return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}${year ? `, ${d.getUTCFullYear()}` : ""}`;
  };
  return from.slice(0, 4) === to.slice(0, 4) ? `${f(from, false)} - ${f(to, true)}` : `${f(from, true)} - ${f(to, true)}`;
}

/** Quotes a value for a CSV cell; a leading = + - @ is made text so a spreadsheet does not run it as a formula. */
export function cell(value: string | number): string {
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) text = "'" + text;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const csv = (rows: (string | number)[][]): string => rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

/** Saves rows as a CSV file through the browser. */
export function download(name: string, rows: (string | number)[][]): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["﻿" + csv(rows)], { type: "text/csv;charset=utf-8" }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

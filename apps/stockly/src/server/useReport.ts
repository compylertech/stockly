import { useEffect, useState } from "react";
import { type StockReport, server } from "./api";

/**
 * The period's sums from the server, or null while they load or when they cannot be had: the caller then falls back to what it
 * can add up from the movements it already holds. A newer request replaces an older one, so a slow answer never shows for a range
 * the person has left.
 */
export function useReport(on: boolean, from: number, to: number, department: string, zone: string): StockReport | null {
  const [report, setReport] = useState<{ key: string; data: StockReport } | null>(null);
  const key = `${from}|${to}|${department}|${zone}`;
  useEffect(() => {
    if (!on) return;
    let current = true;
    server
      .report(new Date(from).toISOString(), new Date(to).toISOString(), department, zone)
      .then((data) => current && setReport({ key, data }))
      .catch(() => current && setReport(null));
    return () => {
      current = false;
    };
  }, [on, key, from, to, department, zone]);
  return on && report?.key === key ? report.data : null;
}

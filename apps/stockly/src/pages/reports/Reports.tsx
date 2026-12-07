import { Copy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button, Field, Input, Notice, Select, Tabs } from "../../components/ui";
import { fd, isoDay, roleOf } from "../../lib/domain";
import { buckets, dayKey, daysIn, peopleStats, periodRange, previous, type PeriodChoice } from "../../lib/metrics";
import { useStore, useWs } from "../../lib/store";
import { AppLayout } from "../../layouts/AppLayout";
import { Audit } from "./Audit";
import { toCsv, type Table } from "./csv";
import { DepartmentTable, TeamReport } from "./Departments";
import { auditEntries, auditTable, departmentTable, peopleTable, stockTable, summaryTable, teamTable } from "./exports";
import { PeopleTable, PersonReport } from "./People";
import { type Filters } from "./shared";
import { StockValue } from "./StockValue";
import { useReport } from "../../server/useReport";
import { Summary } from "./Summary";

type Tab = "summary" | "teams" | "people" | "stock" | "audit";

export function Reports() {
  const { s, me, can, toast, L } = useWs();
  const tz = s.cfg.timezone;
  const today = dayKey(Date.now(), tz);
  const oversight = can("approval.decide") || can("settings.manage");
  // People who don't lead a team report on their own department only.
  const lockedDept = s.cfg.departments.includes(me.dept) && !roleOf(s, me.role).lead ? me.dept : "";

  const [choice, setChoice] = useState<PeriodChoice>("30");
  const [from, setFrom] = useState(() => isoDay(Date.parse(today) - 29 * 864e5));
  const [to, setTo] = useState(today);
  const [dept, setDept] = useState(lockedDept);
  const [tab, setTab] = useState<Tab>("summary");
  const [team, setTeam] = useState<string | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  const [auditQuery, setAuditQuery] = useState("");
  const [fallback, setFallback] = useState("");

  const range = periodRange(choice, from, to, Date.now(), tz);

  // On the server, the reports are worked out from the movements of the period asked for (and the one before it, for the
  // comparison), loaded for the purpose, not from whatever newest few thousand the screens opened with.
  const { onServer, history, historyLoading, loadHistory } = useStore();
  const [historyError, setHistoryError] = useState("");
  useEffect(() => {
    if (!onServer || !range) return;
    setHistoryError("");
    loadHistory({ from: previous(range).t0, to: range.t1, limit: 50_000 }).catch(() =>
      setHistoryError("The history for this period couldn't be loaded. The figures below may be incomplete."),
    );
    // The range object is rebuilt each render; its ends are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onServer, range?.t0, range?.t1]);
  // Back to the newest few thousand when leaving, so every refresh after this isn't carrying a whole year.
  useEffect(() => () => void loadHistory(null).catch(() => {}), [loadHistory]);
  const partial = !!history && history.movements < history.movementsTotal;
  // The Summary's sums are added up by the server over the whole period, whatever part of the history is held here.
  const sums = useReport(onServer && !!range, range?.t0 ?? 0, range?.t1 ?? 0, dept, s.cfg.timezone);
  const filters = useMemo<Filters | null>(() => {
    if (!range) return null;
    const everyone = peopleStats(s, range);
    const inDept = (id: string, home: string) =>
      !dept || home === dept || s.mv.some((m) => m.actor === id && m.ts >= range.t0 && m.ts < range.t1 && s.items.find((i) => i.id === m.item)?.dept === dept);
    return {
      range,
      buckets: buckets(range, tz),
      dept,
      prevLabel: `vs previous ${daysIn(range)} days`,
      oversight,
      people: everyone.filter((p) => (oversight || p.user.id === me.id) && inDept(p.user.id, p.user.dept)),
    };
    // The range object is rebuilt each render; its ends are what matter.
  }, [s, range?.t0, range?.t1, dept, oversight, me.id, tz]);

  const shownTeam = lockedDept && team && team !== lockedDept ? lockedDept : team;
  const shownPerson = oversight ? person : me.id;
  const openDept = (name: string) => {
    setTab("teams");
    setTeam(name);
  };
  const openPerson = (id: string) => {
    if (!oversight && id !== me.id) return;
    setTab("people");
    setPerson(id);
  };

  const table = (f: Filters): Table => {
    if (tab === "summary") return summaryTable(s, f);
    if (tab === "teams") return shownTeam ? teamTable(s, f, shownTeam) : departmentTable(s, f);
    if (tab === "stock") return stockTable(s, f);
    if (tab === "audit") return auditTable(s, auditEntries(s, f, me.id, auditQuery));
    // One person's export is their activity; the list exports everyone shown.
    return shownPerson
      ? auditTable(
          s,
          auditEntries(s, f, me.id).filter((e) => e.actor === shownPerson),
        )
      : peopleTable(s, f);
  };

  const copy = async () => {
    const csv = toCsv(table(filters!));
    try {
      await navigator.clipboard.writeText(csv);
      toast("Copied. Paste it into Excel or Google Sheets.");
      setFallback("");
    } catch {
      setFallback(csv);
      toast("Copy was blocked. Select the text below and copy it.", "err");
    }
  };
  const reset = () => setFallback("");

  return (
    <AppLayout title="Reports & audit" eyebrow="Management reporting">
      <div className="space-y-6">
        {onServer && historyLoading && (
          <p role="status" className="text-sm text-muted-foreground">
            Loading this period's history…
          </p>
        )}
        {historyError && <Notice tone="warning">{historyError}</Notice>}
        {onServer && !historyLoading && partial && (
          <Notice tone="warning">
            This period has {history!.movementsTotal.toLocaleString()} movements and the figures below cover the newest {history!.movements.toLocaleString()}.
            {tab === "summary" && sums
              ? " The totals, losses and charts on this tab are added up by the server and cover all of them."
              : " Choose a shorter period for exact figures."}
          </Notice>
        )}
        <div className="card-elevated-sm flex flex-wrap items-end gap-4 p-5">
          <div className="w-full sm:w-44">
            <Field label="Period" htmlFor="report-period">
              <Select
                id="report-period"
                value={choice}
                onChange={(e) => {
                  setChoice(e.target.value as PeriodChoice);
                  reset();
                }}
              >
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
                <option value="month">This month</option>
                <option value="custom">Custom dates</option>
              </Select>
            </Field>
          </div>
          {choice === "custom" && (
            <>
              <div className="w-full sm:w-40">
                <Field label="From" htmlFor="report-from">
                  <Input id="report-from" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
                </Field>
              </div>
              <div className="w-full sm:w-40">
                <Field label="To" htmlFor="report-to">
                  <Input id="report-to" type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} />
                </Field>
              </div>
            </>
          )}
          <div className="w-full sm:w-56">
            <Field label={L.department} htmlFor="report-dept">
              <Select
                id="report-dept"
                value={dept}
                disabled={!!lockedDept}
                onChange={(e) => {
                  setDept(e.target.value);
                  setTeam(null);
                  reset();
                }}
              >
                <option value="">All {L.departments.toLowerCase()}</option>
                {s.cfg.departments.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </Select>
            </Field>
          </div>
          {filters && (
            <div className="pb-1 text-xs text-muted-foreground">
              {fd(filters.range.t0)} – {fd(filters.range.t1 - 1)}
              <br />
              compared with the {daysIn(filters.range)} days before
            </div>
          )}
          <Button variant="outline" className="ml-auto" disabled={!filters} onClick={copy}>
            <Copy className="h-4 w-4" /> Copy as CSV
          </Button>
        </div>
        {fallback && (
          <textarea
            aria-label="CSV to copy"
            readOnly
            value={fallback}
            rows={6}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-md border border-border bg-white p-3 font-mono text-xs"
          />
        )}

        <Tabs
          value={tab}
          onChange={(next) => {
            setTab(next);
            setPerson(null);
            setTeam(null);
            reset();
          }}
          items={[
            ["summary", "Summary"],
            ["teams", L.departments],
            ["people", oversight ? "People" : "My report"],
            ["stock", "Stock & value"],
            ["audit", "Audit trail"],
          ]}
        />

        {!filters ? (
          <Notice tone="warning">Choose a “From” date on or before the “To” date, from 2000 onwards and no more than five years apart.</Notice>
        ) : (
          <div role="tabpanel" className="space-y-6">
            {tab === "summary" && <Summary f={filters} sums={sums} openDept={openDept} openPerson={openPerson} />}
            {tab === "teams" &&
              (shownTeam ? (
                <TeamReport f={filters} dept={shownTeam} onBack={() => setTeam(null)} openPerson={openPerson} />
              ) : (
                <DepartmentTable f={filters} onOpen={setTeam} />
              ))}
            {tab === "people" &&
              (shownPerson ? (
                <PersonReport key={shownPerson} f={filters} userId={shownPerson} onBack={oversight ? () => setPerson(null) : undefined} />
              ) : (
                <PeopleTable f={filters} onOpen={setPerson} />
              ))}
            {tab === "stock" && <StockValue f={filters} />}
            {tab === "audit" && <Audit f={filters} query={auditQuery} onQuery={setAuditQuery} />}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

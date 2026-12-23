import { BarsChart } from "@stockly/ui/BarsChart";
import { Pending, useHousekeepingReport, useInventoryReport } from "../data/frontdesk";
import { ExportButton, INDIGO, Metric, Panel, plain, ticksFor } from "./parts";
import { download } from "./range";

function Heading({ title, note, children }: { title: string; note: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-gray-900">{title}</h2>
        <p className="text-sm text-gray-500">{note}</p>
      </div>
      <div className="flex items-center gap-3">{children}</div>
    </div>
  );
}

const table = "w-full text-sm";
const th = "py-2 text-left font-normal text-gray-500";

/** Where cleaning stands today: rooms by state and priority, housekeeping tasks, and maintenance jobs. */
export function HousekeepingReport() {
  const live = useHousekeepingReport();
  const r = live.data[0];
  const day = new Date().toISOString().slice(0, 10);
  return (
    <div className="min-h-full bg-white p-6">
      <Heading title="Housekeeping Report" note="Rooms, cleaning tasks and maintenance as they stand now">
        <ExportButton
          disabled={!r}
          onClick={() =>
            r &&
            download(`housekeeping-${day}.csv`, [
              ["Room state", "Rooms"], ...r.states.map((s) => [s.name, s.value]), [],
              ["Priority", "Rooms"], ...r.priorities.map((s) => [s.name, s.value]), [],
              ["Housekeeping tasks", "Open", "Done"], ...r.tasks.byAssignee.map((a) => [a.name, a.open, a.done]),
            ])
          }
        />
      </Heading>
      <Pending live={live} what="the report">
        {r && (
          <>
            <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              <Metric title="Rooms" value={plain(r.rooms)} note={`${r.withNotes} with a note for the cleaner`} />
              <Metric title="Out of Service" value={plain(r.outOfService)} note="Rooms blocked today" />
              <Metric title="Cleaning Tasks Open" value={plain(r.tasks.open + r.tasks.inProgress)} note={`${r.tasks.overdue} overdue`} />
              <Metric title="Maintenance Open" value={plain(r.maintenance.open + r.maintenance.onHold + r.maintenance.inProgress)} note={`${r.maintenance.done} done`} />
            </div>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Panel title="Rooms by Cleaning State">
                <BarsChart data={r.states.map((s) => ({ label: s.name, value: s.value }))} labelKey="label" color={INDIGO} ticks={ticksFor(r.states.map((s) => s.value))} barSize={32} />
              </Panel>
              <Panel title="Rooms by Cleaning Priority">
                <BarsChart data={r.priorities.map((s) => ({ label: s.name, value: s.value }))} labelKey="label" color={INDIGO} ticks={ticksFor(r.priorities.map((s) => s.value))} barSize={32} />
              </Panel>
            </div>
            <div className="mt-6 rounded-lg border border-gray-200 bg-white p-6">
              <h3 className="mb-4 text-gray-900">Housekeeping Tasks by Person</h3>
              {r.tasks.byAssignee.length === 0 ? (
                <p className="text-sm text-gray-500">No housekeeping tasks yet.</p>
              ) : (
                <table className={table}>
                  <thead><tr className="border-b border-gray-200"><th className={th}>Assigned to</th><th className={th}>Open</th><th className={th}>Done</th></tr></thead>
                  <tbody>
                    {r.tasks.byAssignee.map((a) => (
                      <tr key={a.name} className="border-b border-gray-100"><td className="py-3">{a.name}</td><td className="py-3">{a.open}</td><td className="py-3">{a.done}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </Pending>
    </div>
  );
}

/** What the stores hold, at cost, and what needs ordering. Read from the stock module the hotel's stores use. */
export function InventoryReport() {
  const live = useInventoryReport();
  const r = live.data[0];
  const day = new Date().toISOString().slice(0, 10);
  return (
    <div className="min-h-full bg-white p-6">
      <Heading title="Inventory Report" note="Stock on hand, valued at cost">
        <ExportButton disabled={!r?.allowed} onClick={() => r && download(`inventory-${day}.csv`, [["Item", "On hand", "Reorder level", "Unit"], ...r.lowItems.map((i) => [i.name, i.onHand, i.reorder, i.unit])])} />
      </Heading>
      <Pending live={live} what="the report">
        {r && !r.allowed && <p role="alert" className="text-sm text-gray-500">Your role doesn't include reading stock, so this report is not shown. Ask an administrator for access to the stores.</p>}
        {r?.allowed && (
          <>
            <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              <Metric title="Items" value={plain(r.items)} />
              <Metric title="Stock Value" value={r.valueText} note="On hand times cost" />
              <Metric title="At or Below Reorder" value={plain(r.low)} note="Items to order" />
            </div>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Panel title="Stock Value by Department" empty={r.byDepartment.length ? undefined : "No stock has a cost yet."}>
                <BarsChart data={r.byDepartment.map((d) => ({ label: d.name, value: d.value }))} labelKey="label" color={INDIGO} ticks={ticksFor(r.byDepartment.map((d) => d.value))} barSize={32} />
              </Panel>
              <Panel title="Highest Value Items" empty={r.topItems.length ? undefined : "No stock has a cost yet."}>
                <BarsChart data={r.topItems.map((d) => ({ label: d.name, value: d.value }))} labelKey="label" color={INDIGO} ticks={ticksFor(r.topItems.map((d) => d.value))} barSize={32} />
              </Panel>
            </div>
            <div className="mt-6 rounded-lg border border-gray-200 bg-white p-6">
              <h3 className="mb-4 text-gray-900">Items to Order</h3>
              {r.lowItems.length === 0 ? (
                <p className="text-sm text-gray-500">Nothing is at or below its reorder level.</p>
              ) : (
                <table className={table}>
                  <thead><tr className="border-b border-gray-200"><th className={th}>Item</th><th className={th}>On hand</th><th className={th}>Reorder level</th></tr></thead>
                  <tbody>
                    {r.lowItems.map((i) => (
                      <tr key={i.name} className="border-b border-gray-100"><td className="py-3">{i.name}</td><td className="py-3">{`${plain(i.onHand)} ${i.unit}`}</td><td className="py-3">{`${plain(i.reorder)} ${i.unit}`}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </Pending>
    </div>
  );
}

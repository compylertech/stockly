// global imports
import { useEffect, useState } from "react";

// local imports
import { UnauthorizedError, fetchSubscribers } from "../../api";
import { useAdminData } from "../../data";
import { brandSlug } from "../../brand";
import { usePaged } from "../../hooks";
import { Card, Empty, FilterField, Notice, Pagination, StatePill, Td, Th, btn, fmtDate, inputBare } from "../../ui";
import type { Subscriber } from "../../types";

const WHERE: Record<string, string> = { FOOTER: "Website sign-up box", CHECKOUT: "Checkout", ACCOUNT: "Their account", CAMPAIGN: "Campaign page" };
const where = (s: Subscriber) => (WHERE[s.source] ?? s.source) + (s.campaign ? ` (${s.campaign})` : "");
/** What a person is counted under: their campaign when they signed up on a campaign page, otherwise where they signed up. */
const groupOf = (s: Subscriber) => (s.campaign ? { key: `c:${s.campaign}`, label: s.campaign } : { key: `s:${s.source}`, label: WHERE[s.source] ?? s.source });
const who = (s: Subscriber) => [s.firstName, s.lastName].filter(Boolean).join(" ");

/** A leading =, +, - or @ would be run as a formula by a spreadsheet, and anyone can type an address into the sign-up box. */
const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;

function download(rows: Subscriber[]) {
    const csv = ["name,email,phone,signed up,where,status", ...rows.map((s) => [who(s), s.email, s.phone ?? "", s.subscribedAt.slice(0, 10), where(s), s.subscribed ? "Subscribed" : "Unsubscribed"].map(cell).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${brandSlug()}-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

/** Everyone who asked to hear from the shop: who they are, where they signed up and whether they still want it. */
export function Subscribers() {
    const { token, unauthorized } = useAdminData();
    const [rows, setRows] = useState<Subscriber[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [q, setQ] = useState("");
    const [group, setGroup] = useState("");

    useEffect(() => {
        let live = true;
        fetchSubscribers(token).then((r) => live && setRows(r)).catch((err) => {
            if (err instanceof UnauthorizedError) return unauthorized();
            if (live) setError((err as Error).message);
        });
        return () => { live = false; };
    }, [token, unauthorized]);

    const groups = [...(rows ?? []).reduce((m, s) => {
        const g = groupOf(s);
        m.set(g.key, { label: g.label, campaign: !!s.campaign, count: (m.get(g.key)?.count ?? 0) + 1 });
        return m;
    }, new Map<string, { label: string; campaign: boolean; count: number }>())].sort((a, b) => b[1].count - a[1].count);
    const filtered = (rows ?? []).filter((s) => (!group || groupOf(s).key === group) && `${s.email} ${who(s)} ${s.phone ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
    const paged = usePaged(filtered, `${q}|${group}`);
    const current = (rows ?? []).filter((s) => s.subscribed).length;

    if (error) return <Notice tone="error">Couldn’t load subscribers: {error}</Notice>;
    return (
        <>
            <div className="mb-5"><Notice>People who asked to hear from you. {rows && <><strong>{current}</strong> subscribed now. </>}A custom email sent to “Everyone who opted in” goes to them; anyone who has unsubscribed is left out.</Notice></div>
            {groups.length > 1 && (
                <div role="group" aria-label="Filter by campaign or where they signed up" className="mb-5 flex flex-wrap gap-2">
                    {[["", { label: "Everyone", campaign: false, count: rows?.length ?? 0 }] as const, ...groups].map(([key, g]) => (
                        <button key={key} type="button" aria-pressed={group === key} onClick={() => setGroup(key)} className={group === key ? "a-btn-solid" : "a-btn"} title={g.campaign ? "Campaign" : "Where they signed up"}>
                            {g.campaign && <span className="opacity-60">Campaign </span>}{g.label} <span className="tabular-nums opacity-60">{g.count}</span>
                        </button>
                    ))}
                </div>
            )}
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <FilterField label="Search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or phone" className={`${inputBare} w-[220px]`} /></FilterField>
                <button className={btn} disabled={!filtered.length} onClick={() => download(filtered)}>Export CSV</button>
            </div>
            <Card flush>
                {filtered.length ? (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[760px] border-collapse">
                                <thead><tr><Th>Name</Th><Th>Email</Th><Th>Phone</Th><Th>Signed up</Th><Th>Where</Th><Th>Status</Th></tr></thead>
                                <tbody>{paged.rows.map((s) => (
                                    <tr key={s.email} className="border-t border-[var(--a-border-soft)]">
                                        <Td>{who(s) || <span className="text-black/35">—</span>}</Td>
                                        <Td className="font-medium">{s.email}</Td>
                                        <Td>{s.phone || <span className="text-black/35">—</span>}</Td>
                                        <Td className="text-black/55">{fmtDate(s.subscribedAt)}</Td>
                                        <Td>{where(s)}</Td>
                                        <Td><StatePill label={s.subscribed ? "Subscribed" : "Unsubscribed"} color={s.subscribed ? "var(--a-st-done)" : "var(--a-st-ref)"} /></Td>
                                    </tr>))}</tbody>
                            </table>
                        </div>
                        <Pagination p={paged} always />
                    </>
                ) : <Empty>{rows === null ? "Loading…" : rows.length ? "No addresses match." : "No one has subscribed yet."}</Empty>}
            </Card>
        </>
    );
}

import { useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { Pending, useAccount, useLoyalty, useLoyaltyMembers, type LoyaltyProgram } from "../data/frontdesk";
import { useNavigate } from "../compat/router";
import { pillClass } from "../proto/lib/status-tone";
import { Button } from "../proto/components/ui/button";

const card = "rounded-lg border border-line bg-white p-6";
const num = (n: number) => n.toLocaleString("en-US");

/** The hotel's one loyalty programme: how guests earn points, the tiers they climb, the rewards they spend, and who has joined. */
export default function Program() {
  const live = useLoyalty();
  const account = useAccount();
  const navigate = useNavigate();
  const admin = Boolean(account.data[0]?.admin);
  const [tab, setTab] = useState<"Details" | "Members">("Details");
  const program = live.data[0];
  return (
    <Pending live={live} what="the loyalty programme">
      {program && !program.set && (
        <div className="p-6">
          <div className={`${card} text-center`}>
            <h2 className="mb-2 text-gray-900">No loyalty programme yet</h2>
            <p className="mb-4 text-sm text-gray-600">
              {admin ? "Set one up: how guests earn points for a stay, the tiers they reach and the rewards they can spend at the desk." : "An administrator has not set one up yet."}
            </p>
            {admin && <Button className="cursor-pointer bg-brand text-white hover:bg-brand/90" onClick={() => navigate("/add-new-program")}>Set up the programme</Button>}
          </div>
        </div>
      )}
      {program?.set && (
        <div className="min-h-full bg-surface-subtle">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-8 py-4">
            <div>
              <h2 className="text-[18px] font-medium text-ink">{program.name}</h2>
              <p className="text-sm text-ink-muted">Points for stays, tiers and rewards</p>
            </div>
            {admin && (
              <Button variant="outline" className="cursor-pointer" onClick={() => navigate("/add-new-program")}>
                <Pencil className="mr-2 h-4 w-4" />Edit programme
              </Button>
            )}
          </div>
          <div className="border-b border-gray-200 bg-white px-8">
            <div className="flex gap-6">
              {(["Details", "Members"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setTab(t)} className={`cursor-pointer border-b-2 px-1 py-3 ${tab === t ? "border-teal-700 text-gray-900" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-6 p-6">{tab === "Details" ? <Details program={program} /> : <Members />}</div>
        </div>
      )}
    </Pending>
  );
}

function Details({ program }: { program: LoyaltyProgram }) {
  return (
    <>
      <section className={card} aria-label="Programme overview">
        <h3 className="mb-4 text-gray-900">Programme Overview</h3>
        <div className="mb-4 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <p className="mb-2 text-sm text-gray-600">Programme Name</p>
            <p className="text-gray-900">{program.name}</p>
          </div>
          <div>
            <p className="mb-2 text-sm text-gray-600">Status</p>
            <span className={pillClass(program.active ? "success" : "neutral")}>{program.active ? "Active" : "Inactive"}</span>
          </div>
        </div>
        <p className="mb-2 text-sm text-gray-600">How points are earned</p>
        <p className="text-gray-900">{program.earningLine || "No earning rate is set, so no points are given for stays."}</p>
        {!program.active && <p className="mt-2 text-sm text-gray-500">The programme is switched off: no points are given for stays until it is switched on.</p>}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className={card} aria-label="Tier levels">
          <h3 className="mb-4 text-gray-900">Tier Levels</h3>
          {program.tiers.length === 0 ? (
            <p className="text-sm text-gray-500">No tiers yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="px-4 py-3 text-left text-sm font-normal text-gray-600">Tier Name</th>
                    <th className="px-4 py-3 text-left text-sm font-normal text-gray-600">Points Required</th>
                    <th className="px-4 py-3 text-left text-sm font-normal text-gray-600">Points Multiplier</th>
                    <th className="px-4 py-3 text-left text-sm font-normal text-gray-600">Perks/Benefits</th>
                  </tr>
                </thead>
                <tbody>
                  {program.tiers.map((t) => (
                    <tr key={t.id} className="border-b last:border-b-0">
                      <td className="px-4 py-3 text-sm text-gray-900">{t.name}</td>
                      <td className="px-4 py-3 text-sm text-gray-900">{num(t.threshold)}</td>
                      <td className="px-4 py-3 text-sm text-gray-900">{t.multiplier}×</td>
                      <td className="px-4 py-3 text-sm text-gray-900">{t.perks || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className={card} aria-label="Rewards offered">
          <h3 className="mb-4 text-gray-900">Rewards Offered</h3>
          {program.rewards.length === 0 ? (
            <p className="text-sm text-gray-500">No rewards yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="px-4 py-3 text-left text-sm font-normal text-gray-600">Reward</th>
                    <th className="px-4 py-3 text-left text-sm font-normal text-gray-600">Points Required</th>
                    <th className="px-4 py-3 text-left text-sm font-normal text-gray-600">Takes off the bill</th>
                  </tr>
                </thead>
                <tbody>
                  {program.rewards.map((r) => (
                    <tr key={r.id} className="border-b last:border-b-0">
                      <td className="px-4 py-3 text-sm text-gray-900">{r.name}</td>
                      <td className="px-4 py-3 text-sm text-gray-900">{num(r.cost)} points</td>
                      <td className="px-4 py-3 text-sm text-gray-900">{r.worthText}{r.expiresOn ? ` · until ${r.expiresOn}` : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <div className="rounded-lg bg-brand p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total Members" value={num(program.stats.members)} />
          <Stat label="Points Given" value={num(program.stats.issued)} />
          <Stat label="Total Points Redeemed" value={num(program.stats.redeemed)} />
          <Stat label="Most Popular Reward" value={program.stats.popular || "None redeemed yet"} small />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className={card} aria-label="Earning points">
          <h3 className="mb-4 text-gray-900">Earning Points</h3>
          <p className="text-sm text-gray-900">{program.earningText || program.earningLine || "Not described yet."}</p>
        </section>
        <section className={card} aria-label="Terms and conditions">
          <h3 className="mb-4 text-gray-900">Terms & Conditions</h3>
          <p className="whitespace-pre-line text-sm text-gray-900">{program.terms || "No terms written yet."}</p>
        </section>
      </div>
    </>
  );
}

function Stat({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="rounded-lg bg-white/15 p-4">
      <p className="mb-2 text-sm text-white">{label}</p>
      <p className={`text-white ${small ? "text-sm" : "text-3xl"}`}>{value}</p>
    </div>
  );
}

function Members() {
  const live = useLoyaltyMembers(true);
  const [query, setQuery] = useState("");
  const shown = useMemo(() => live.data.filter((m) => `${m.name} ${m.email} ${m.tier}`.toLowerCase().includes(query.trim().toLowerCase())), [live.data, query]);
  return (
    <Pending live={live} what="the members">
      <section className={card} aria-label="Members">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-gray-900">Members</h3>
          <input aria-label="Search members" placeholder="Search..." value={query} onChange={(e) => setQuery(e.target.value)} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm sm:w-64" />
        </div>
        {live.data.length === 0 ? (
          <p className="text-sm text-gray-500">Nobody has joined yet. A guest joins when they check out of their first stay.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  {["Guest", "Tier", "Points", "Points earned in all", "Status"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-sm font-normal text-gray-600">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((m) => (
                  <tr key={m.id} className="border-b last:border-b-0">
                    <td className="px-4 py-3 text-sm text-gray-900">{m.name}<span className="block text-xs text-gray-500">{m.email}</span></td>
                    <td className="px-4 py-3 text-sm text-gray-900">{m.tier}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{num(m.points)}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{num(m.lifetime)}</td>
                    <td className="px-4 py-3 text-sm"><span className={pillClass(m.status === "Active" ? "success" : "neutral")}>{m.status}</span></td>
                  </tr>
                ))}
                {shown.length === 0 && (
                  <tr><td colSpan={5} className="py-6 text-center text-sm text-gray-500">No members match.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Pending>
  );
}

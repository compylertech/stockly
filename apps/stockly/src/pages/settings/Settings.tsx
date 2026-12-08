import { useSearchParams } from "react-router-dom";
import { ServerPayments } from "../../server/ServerPayments";
import { ServerRoles } from "../../server/ServerRoles";
import { ServerStaff } from "../../server/ServerStaff";
import { ServerTax } from "../../server/ServerTax";
import { Notice, OrgMark, Pill, Tabs } from "../../components/ui";
import { activeUsers, type Modules } from "../../lib/domain";
import { useWs } from "../../lib/store";
import { AppLayout } from "../../layouts/AppLayout";
import { TEMPLATES } from "../../templates";
import { Checklists } from "./Checklists";
import { DangerZone, General } from "./General";
import { MovementRules } from "./MovementRules";
import { PlacesAndLists } from "./PlacesAndLists";
import { Roles } from "./Roles";
import { Team } from "./Team";

const TABS = ["general", "places", "checklists", "rules", "roles", "team"] as const;
type Tab = (typeof TABS)[number];

export function Settings() {
  const { s } = useWs();
  return s.cfg.remote ? <ServerSettings /> : <DemoSettings />;
}

// What can be changed on the server so far: how the workspace looks and is named, and who works in it.
function ServerSettings() {
  const { s } = useWs();
  const [params, setParams] = useSearchParams();
  const asked = params.get("tab");
  const tab = asked === "team" || asked === "places" || asked === "roles" || asked === "rules" || asked === "payments" || asked === "tax" ? asked : "general";
  return (
    <AppLayout title="Workspace settings" eyebrow={s.cfg.name}>
      <div className="card-elevated">
        <div className="px-4 pt-3 sm:px-6">
          <Tabs
            value={tab}
            onChange={(next) => setParams({ tab: next }, { replace: true })}
            items={[
              ["general", "General"],
              ["places", "Places and lists"],
              ["rules", "Movement rules"],
              ["roles", "Roles"],
              ["team", "Staff"],
              ["tax", "Tax"],
              ["payments", "Payments"],
            ]}
          />
        </div>
        <div role="tabpanel" className="p-4 sm:p-6">
          {tab === "general" ? (
            <General />
          ) : tab === "places" ? (
            <PlacesAndLists />
          ) : tab === "rules" ? (
            <MovementRules />
          ) : tab === "roles" ? (
            <ServerRoles />
          ) : tab === "tax" ? (
            <ServerTax />
          ) : tab === "payments" ? (
            <ServerPayments />
          ) : (
            <ServerStaff bare />
          )}
        </div>
      </div>
    </AppLayout>
  );
}

function DemoSettings() {
  const { s, can, L } = useWs();
  const [params, setParams] = useSearchParams();
  const asked = params.get("tab") as Tab;
  const tab: Tab = TABS.includes(asked) ? asked : "general";
  const admin = can("settings.manage");
  const cfg = s.cfg;
  const modules: [keyof Modules, string][] = [
    ["reusables", L.reusableNav],
    ["checklists", L.checklistsNav],
    ["assets", L.assetsNav],
    ["recipes", L.recipesNav],
  ];

  return (
    <AppLayout title="Workspace settings" eyebrow={cfg.name}>
      <div className="space-y-8">
        <div className="card-elevated flex flex-wrap items-center gap-4 p-6">
          <OrgMark short={cfg.short} size={52} />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl leading-tight">{cfg.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {TEMPLATES.find((t) => t.key === cfg.template)?.label} template · {cfg.currency} · {cfg.timezone}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {modules.map(([key, label]) => (
              <Pill key={key} tone={cfg.modules[key] ? "success" : "neutral"}>
                {label}
                {!cfg.modules[key] && " (off)"}
              </Pill>
            ))}
          </div>
        </div>

        {!admin && (
          <Notice>
            You can view these settings. Only a system administrator can change them
            {can("space.manage") ? `, apart from ${L.spaces.toLowerCase()} and checklists` : ""}.
          </Notice>
        )}

        <div className="card-elevated">
          <div className="px-4 pt-3 sm:px-6">
            <Tabs
              value={tab}
              onChange={(next) => setParams({ tab: next }, { replace: true })}
              items={[
                ["general", "General"],
                ["places", "Places and lists"],
                ["checklists", "Checklists"],
                ["rules", "Movement rules"],
                ["roles", "Roles", cfg.roles.length],
                ["team", "Team", activeUsers(s).length],
              ]}
            />
          </div>
          <div role="tabpanel" className="p-4 sm:p-6">
            {tab === "general" && <General />}
            {tab === "places" && <PlacesAndLists />}
            {tab === "checklists" && <Checklists />}
            {tab === "rules" && <MovementRules />}
            {tab === "roles" && <Roles />}
            {tab === "team" && <Team />}
          </div>
        </div>

        {admin && <DangerZone />}
      </div>
    </AppLayout>
  );
}

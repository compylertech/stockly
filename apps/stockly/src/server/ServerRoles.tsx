// Who may do what in this workspace. Each column is a role; each tick is something people holding it may do.
import { Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button, Checkbox, Field, FormError, Input, Select, Td, Th } from "../components/ui";
import { PERMISSIONS, type Permission } from "../lib/domain";
import { useWs } from "../lib/store";
import { server, type RoleView, type ServerError } from "./api";

// Holding one of these takes the other with it, so it can't be ticked off on its own.
const HELD_UP: Record<string, string> = { "stock.all_depts": "approval.decide", "issue.report": "issue.manage", "checklist.view": "checklist.submit" };

export function ServerRoles() {
  const { toast, can, L } = useWs();
  const [roles, setRoles] = useState<RoleView[] | null>(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [copy, setCopy] = useState("");
  const readOnly = !can("settings.manage");

  const load = useCallback(
    () =>
      server
        .roles()
        .then((r) => (setRoles(r), setError("")))
        .catch((e: ServerError) => setError(e.message)),
    [],
  );
  useEffect(() => void load(), [load]);

  const attempt = async (work: () => Promise<unknown>, done: string) => {
    try {
      await work();
      toast(done);
      setError("");
      await load();
      return true;
    } catch (e) {
      setError((e as ServerError).message);
      return false;
    }
  };

  return (
    <div className="space-y-6">
      {!readOnly && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await attempt(() => server.addRole(name, copy || null), `Role “${name.trim()}” added. Tick what it may do below.`)) {
              setName("");
              setCopy("");
            }
          }}
        >
          <div className="w-60">
            <Field label="New role" htmlFor="role-name">
              <Input id="role-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Night auditor" />
            </Field>
          </div>
          <div className="w-60">
            <Field label="Start from" htmlFor="role-copy">
              <Select id="role-copy" value={copy} onChange={(e) => setCopy(e.target.value)}>
                <option value="">Only report issues</option>
                {(roles ?? []).map((r) => (
                  <option key={r.key} value={r.key}>
                    Copy of {r.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Button type="submit" variant="outline" disabled={!name.trim()}>
            <Plus className="h-4 w-4" /> Add role
          </Button>
        </form>
      )}
      {error && <FormError>{error}</FormError>}
      {roles && (
        <div tabIndex={0} className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[960px]">
            <thead className="bg-[#FCFCFD]">
              <tr>
                <Th>Permission</Th>
                {roles.map((r) => (
                  <Th key={r.key} className="normal-case tracking-normal">
                    <div className="text-center">
                      <div className="text-xs font-medium text-foreground">{r.label}</div>
                      <div className="text-[11px] font-normal">
                        {r.people} {r.people === 1 ? "person" : "people"}
                      </div>
                      {!readOnly && r.people === 0 && (
                        <button
                          type="button"
                          className="mt-1 text-[11px] font-normal text-danger hover:underline"
                          onClick={() => attempt(() => server.removeRole(r.key), "Role removed.")}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </Th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(Object.keys(PERMISSIONS) as Permission[]).map((perm) => (
                <tr key={perm}>
                  <Td className="whitespace-nowrap font-medium">{PERMISSIONS[perm]}</Td>
                  {roles.map((r) => {
                    const on = r.abilities.includes(perm);
                    const holder = HELD_UP[perm];
                    const heldUp = on && holder !== undefined && r.abilities.includes(holder);
                    return (
                      <Td key={r.key} className="text-center">
                        <Checkbox
                          aria-label={`${r.label}: ${PERMISSIONS[perm]}`}
                          disabled={readOnly || heldUp}
                          title={heldUp ? `Needed for “${PERMISSIONS[holder as Permission]}”` : undefined}
                          checked={on}
                          onChange={() =>
                            attempt(
                              () => server.setAbilities(r.key, on ? r.abilities.filter((a) => a !== perm) : [...r.abilities, perm]),
                              on ? "Removed." : "Granted.",
                            )
                          }
                        />
                      </Td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        “Act on every {L.department.toLowerCase()}'s stock” lifts the rule that staff only record movements for their own {L.department.toLowerCase()}.
        Approvers always act on every one. Approvers can never approve their own requests.
      </p>
    </div>
  );
}

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button, Checkbox, Field, Input, Select, Td, Th } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { PERMISSIONS, activeUsers, type Permission } from "../../lib/domain";
import { useWs } from "../../lib/store";

export function Roles() {
  const { s, a, can, L } = useWs();
  const run = useRun();
  const readOnly = !can("settings.manage");
  const [name, setName] = useState("");
  const [copy, setCopy] = useState("");

  return (
    <div className="space-y-6">
      {!readOnly && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (run(a.addRole(name, copy || undefined))) {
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
                <option value="">No permissions</option>
                {s.cfg.roles.map((r) => (
                  <option key={r.key} value={r.key}>
                    Copy of {r.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Button type="submit" variant="outline">
            <Plus className="h-4 w-4" /> Add role
          </Button>
        </form>
      )}
      <div tabIndex={0} className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[960px]">
          <thead className="bg-[#FCFCFD]">
            <tr>
              <Th>Permission</Th>
              {s.cfg.roles.map((r) => {
                const people = activeUsers(s).filter((u) => u.role === r.key).length;
                const held = s.users.some((u) => u.role === r.key);
                return (
                  <Th key={r.key} className="normal-case tracking-normal">
                    <div className="text-center">
                      <div className="text-xs font-medium text-foreground">{r.label}</div>
                      <div className="text-[11px] font-normal">
                        {people} {people === 1 ? "person" : "people"}
                      </div>
                      {!readOnly && !held && (
                        <button type="button" className="mt-1 text-[11px] font-normal text-danger hover:underline" onClick={() => run(a.removeRole(r.key))}>
                          Remove
                        </button>
                      )}
                    </div>
                  </Th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(Object.keys(PERMISSIONS) as Permission[]).map((perm) => (
              <tr key={perm}>
                <Td className="whitespace-nowrap font-medium">{PERMISSIONS[perm]}</Td>
                {s.cfg.roles.map((r) => (
                  <Td key={r.key} className="text-center">
                    <Checkbox
                      aria-label={`${r.label}: ${PERMISSIONS[perm]}`}
                      disabled={readOnly}
                      checked={r.perms.includes(perm)}
                      onChange={() => run(a.togglePerm(r.key, perm))}
                    />
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        “Act on every {L.department.toLowerCase()}'s stock” lifts the rule that staff only record movements for their own {L.department.toLowerCase()}.
        Approvers can never approve their own requests.
      </p>
    </div>
  );
}

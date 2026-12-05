import { type WorkspaceState } from "./domain";

/** Brings stored state up to the current shape. Called on every load and on new samples. */
export function migrate(s: WorkspaceState): WorkspaceState {
  // Early states had reusable items without a parent type.
  if (!s.rtypes) {
    const types: WorkspaceState["rtypes"] = [];
    for (const item of s.ritems) {
      let type = types.find((t) => t.name === item.name);
      if (!type) {
        type = { id: "rt-" + item.id, name: item.name };
        types.push(type);
      }
      item.type = type.id;
    }
    s.rtypes = types;
  }
  s.recipes ||= [];
  if (s.cfg.modules.recipes === undefined) s.cfg.modules.recipes = true;
  for (const role of s.cfg.roles)
    if (s.cfg.template === "hospitality" && role.key === "rec" && !role.perms.includes("checklist.view")) role.perms.push("checklist.view");
  s.cfg.labels.recipesNav ||= s.cfg.template === "warehouse" ? "Kits & bundles" : "Recipes & kits";
  s.cfg.locale ||= "en-GB";
  return s;
}

import { type TemplateKey, type WorkspaceState } from "../lib/domain";
import { buildHospitality } from "./hospitality";
import { buildWarehouse } from "./warehouse";

export const TEMPLATES: {
  key: TemplateKey;
  label: string;
  description: string;
  build: (id: string, name: string, short: string) => WorkspaceState;
}[] = [
  {
    key: "hospitality",
    label: "Hospitality",
    description: "Hotels and apartments: bar and kitchen stock, linen custody, room inspections and in-room equipment.",
    build: buildHospitality,
  },
  {
    key: "warehouse",
    label: "Warehouse & distribution",
    description: "Distributors and 3PLs: bins and zones, dispatch with approval limits, pallets and crates, fleet and safety checks.",
    build: buildWarehouse,
  },
];

export interface WorkspaceRef {
  id: string;
  name: string;
  short: string;
  template: TemplateKey;
}

export const DEMO_WORKSPACES: WorkspaceRef[] = [
  { id: "elysium", name: "Elysium Suites & Apartments", short: "ES", template: "hospitality" },
  { id: "volta", name: "Volta Distribution Ltd", short: "VD", template: "warehouse" },
];

export const isDemoWorkspace = (id: string): boolean => DEMO_WORKSPACES.some((d) => d.id === id);

/** Bump to refresh demo workspaces already stored in a browser. */
export const SAMPLE_REVISION = 7;

export function buildWorkspace(ref: WorkspaceRef): WorkspaceState {
  const template = TEMPLATES.find((t) => t.key === ref.template) ?? TEMPLATES[0];
  const state = template.build(ref.id, ref.name, ref.short);
  state.sampleRev = SAMPLE_REVISION;
  return state;
}

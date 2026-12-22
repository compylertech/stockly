/**
 * The fixed-layout pages the shop can edit (About, Partnerships): which fields and lists each page has. A page starts empty
 * and shows a field's saved value once the shop has saved the page. The names must match the ones the backend accepts for the page.
 */

export type FieldType = "line" | "text" | "lines" | "image";
export interface FieldDef { key: string; label: string; type: FieldType; hint?: string }
export interface ListDef { key: string; label: string; titled: boolean; titleLabel?: string; bodyLabel: string; addLabel: string; itemName: string }
export interface ListItem { title: string; body: string }
export interface FieldGroup { title: string; fields: FieldDef[]; list?: ListDef }
export interface StructuredDef {
    slug: string;
    title: string;
    blurb: string;
    groups: FieldGroup[];
    fields: Record<string, string>;
    lists: Record<string, ListItem[]>;
}

const PARAS = "A blank line starts a new paragraph.";

export const ABOUT: StructuredDef = {
    slug: "about-us",
    title: "About Us",
    blurb: "Story, founder and values, in bands",
    groups: [
        { title: "Opening", fields: [
            { key: "introImage", label: "Picture", type: "image" },
            { key: "tagline", label: "Big words beside the picture", type: "lines", hint: "One word or phrase per line." },
            { key: "introText", label: "Text", type: "text", hint: PARAS },
        ] },
        { title: "Founder and the meaning of the name", fields: [
            { key: "portraitImage", label: "Founder's picture", type: "image" },
            { key: "founderName", label: "Founder's name", type: "line" },
            { key: "founderRole", label: "Founder's role", type: "line" },
            { key: "nameHeading", label: "Small heading", type: "line" },
            { key: "nameLead", label: "Large opening line", type: "text" },
            { key: "nameText", label: "Text", type: "text", hint: PARAS },
        ] },
        { title: "Our design philosophy", fields: [
            { key: "philosophyHeading", label: "Small heading", type: "line" },
            { key: "philosophyLead", label: "Large opening line", type: "text" },
            { key: "philosophyText", label: "Text", type: "text", hint: PARAS + " Shown in two columns." },
        ] },
        { title: "Who it is for (highlighted band)", fields: [
            { key: "womanHeading", label: "Small heading", type: "line" },
            { key: "womanLead", label: "Large opening line", type: "text" },
            { key: "womanText", label: "Text", type: "text", hint: PARAS },
            { key: "womanClosing", label: "Closing line", type: "line" },
        ] },
        { title: "Our commitment", fields: [
            { key: "commitmentHeading", label: "Heading", type: "line" },
        ], list: { key: "commitments", label: "Commitments", titled: false, bodyLabel: "Text", addLabel: "Add a commitment", itemName: "Commitment" } },
        { title: "Closing line", fields: [
            { key: "closingLine", label: "Line across the bottom", type: "text" },
        ] },
    ],
    fields: {},
    lists: { commitments: [] },
};

export const PARTNERSHIPS: StructuredDef = {
    slug: "partnerships",
    title: "Partnerships & Collaborations",
    blurb: "Banner, introduction and who can collaborate",
    groups: [
        { title: "Banner", fields: [
            { key: "bannerImage", label: "Banner picture", type: "image" },
            { key: "heading", label: "Small heading", type: "line" },
            { key: "lead", label: "Large opening line", type: "text" },
        ] },
        { title: "Introduction", fields: [
            { key: "intro", label: "Text", type: "text", hint: PARAS },
        ] },
        { title: "Who can collaborate", fields: [
            { key: "whoHeading", label: "Heading", type: "line" },
        ], list: { key: "who", label: "Cards", titled: true, titleLabel: "Who", bodyLabel: "Description", addLabel: "Add a card", itemName: "Card" } },
        { title: "Contact", fields: [
            { key: "emailPrompt", label: "Line above the email", type: "line" },
            { key: "email", label: "Email address", type: "line" },
        ] },
    ],
    fields: {},
    lists: { who: [] },
};

export const STRUCTURED: StructuredDef[] = [ABOUT, PARTNERSHIPS];

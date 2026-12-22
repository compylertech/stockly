// global imports
import type { ReactNode } from "react";

// local imports
import { ADMIN } from "./model";
import { Icons } from "./ui";

/** Which live count an item shows beside its label. */
export type BadgeKey = "orders" | "inventory";

export interface NavItem { label: string; to: string; icon: ReactNode; end?: boolean; badge?: BadgeKey }
/** A run of links under one small heading. A group with no label has no heading; a pinned group sits at the bottom of the nav. */
export interface NavGroup { label?: string; pinned?: boolean; items: NavItem[] }

export const NAV_GROUPS: NavGroup[] = [
    { items: [{ label: "Overview", to: ADMIN, end: true, icon: Icons.overview }] },
    { label: "Sales", items: [
        { label: "Orders", to: `${ADMIN}/orders`, icon: Icons.orders, badge: "orders" },
        { label: "Customers", to: `${ADMIN}/customers`, icon: Icons.customers },
    ] },
    { label: "Catalog", items: [
        { label: "Products", to: `${ADMIN}/products`, icon: Icons.products },
        { label: "Inventory", to: `${ADMIN}/inventory`, icon: Icons.inventory, badge: "inventory" },
        { label: "Gift cards", to: `${ADMIN}/gift-cards`, icon: Icons.gift },
    ] },
    { label: "Content", items: [
        { label: "Pages", to: `${ADMIN}/pages`, icon: Icons.pages },
    ] },
    { label: "Marketing", items: [
        { label: "Campaigns", to: `${ADMIN}/campaigns`, icon: Icons.campaign },
        { label: "Discounts", to: `${ADMIN}/discounts`, icon: Icons.discounts },
        { label: "Emails", to: `${ADMIN}/emails`, icon: Icons.emails },
        { label: "Pop-ups", to: `${ADMIN}/popups`, icon: Icons.popup },
    ] },
    { pinned: true, items: [
        { label: "Shipping", to: `${ADMIN}/shipping`, icon: Icons.shipping },
        { label: "Settings", to: `${ADMIN}/settings`, icon: Icons.settings },
    ] },
];

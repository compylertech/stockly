// global imports
import { useEffect, useState } from "react";

// local imports
import { UnauthorizedError, fetchShopIdentity, saveShopIdentity } from "../api";
import { useBrand } from "../brand";
import { useAdminData } from "../data";
import { Card, FilterField, Notice, btnSolid, inputCls } from "../ui";
import type { ShopIdentity } from "../types";
import { ImageField } from "./ImageField";

/** The shop's short name and logo: what customers see on the storefront, invoices and emails in place of the organisation's full name. */
export function ShopIdentityCard() {
    const { token, unauthorized } = useAdminData();
    const [saved, setSaved] = useState<ShopIdentity | null>(null);
    const [shopName, setShopName] = useState("");
    const [logoUrl, setLogoUrl] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState(false);

    function show(next: ShopIdentity) {
        setSaved(next);
        setShopName(next.shopName ?? "");
        setLogoUrl(next.logoUrl ?? "");
        useBrand.getState().set({ name: next.shownName, logoUrl: next.logoUrl });
    }

    useEffect(() => {
        let live = true;
        fetchShopIdentity(token)
            .then((next) => live && show(next))
            .catch((err) => {
                if (err instanceof UnauthorizedError) return unauthorized();
                if (live) setError(err instanceof Error ? err.message : "The shop's name didn't load.");
            });
        return () => {
            live = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]);

    const changed = saved !== null && (shopName.trim() !== (saved.shopName ?? "") || logoUrl.trim() !== (saved.logoUrl ?? ""));

    async function save() {
        setBusy(true);
        setError(null);
        setDone(false);
        try {
            show(await saveShopIdentity(token, { shopName: shopName.trim(), logoUrl: logoUrl.trim() }));
            setDone(true);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError(err instanceof Error ? err.message : "That didn't save.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <Card title="Shop name and logo">
            <p className="m-0 text-black/70">
                {saved ? <>Your organisation is <b>{saved.organisationName}</b>. </> : null}
                Set a shorter name if the full one is too long for customers; it shows on the store, invoices and emails. Leave it blank to use the full name.
            </p>
            <div className="mt-4 grid gap-4">
                <FilterField label="Shop name">
                    <input className={inputCls} value={shopName} maxLength={120} placeholder={saved?.organisationName ?? ""} disabled={!saved} onChange={(e) => { setShopName(e.target.value); setDone(false); }} />
                </FilterField>
                <ImageField label="Logo" value={logoUrl} onChange={(next) => { setLogoUrl(next); setDone(false); }} />
            </div>
            {error && <div className="mt-3"><Notice tone="error">{error}</Notice></div>}
            {done && <p role="status" className="m-0 mt-3 text-[12.5px] text-black/60">Saved. Customers see it within a minute.</p>}
            <div className="mt-4"><button className={btnSolid} disabled={!changed || busy} onClick={() => void save()}>{busy ? "Saving..." : "Save"}</button></div>
        </Card>
    );
}

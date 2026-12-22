// global imports
import { useEffect, useRef, useState } from "react";

// local imports
import { UnauthorizedError, fetchProductImages } from "../../api";
import { useAdminData } from "../../data";
import { Notice, btn, inputCls, linkBtn } from "../../ui";
import type { EmailBlock, EmailBlockType, EmailKind, EmailVariableInfo, ProductImageOption } from "../../types";

export const BLOCK_LABEL: Record<EmailBlockType, string> = {
    HEADING: "Heading",
    TEXT: "Text",
    IMAGE: "Image",
    BUTTON: "Button",
    PRODUCT: "Product",
    ORDER_ITEMS: "Order items",
    DIVIDER: "Divider line",
};

/** A new block with sensible starting content. */
export function newBlock(type: EmailBlockType): EmailBlock {
    switch (type) {
        case "HEADING": return { type, text: "A heading" };
        case "TEXT": return { type, text: "Write your message here." };
        case "IMAGE": return { type, url: "", alt: "" };
        case "BUTTON": return { type, label: "Shop now", url: "/new" };
        case "PRODUCT": return { type, productId: null, imageId: null, showPrice: true };
        default: return { type };
    }
}

/** Inserts text where the cursor is in a text box, or at the end when it has not been clicked into. */
function insertAtCaret(el: HTMLInputElement | HTMLTextAreaElement | null, current: string, insert: string, set: (v: string) => void) {
    if (!el) return set(current + insert);
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    set(current.slice(0, start) + insert + current.slice(end));
    window.requestAnimationFrame(() => {
        el.focus();
        const at = start + insert.length;
        el.setSelectionRange(at, at);
    });
}

/** "Insert variable" dropdown: picking one puts {{name}} into the box it belongs to. */
export function VariableMenu({ variables, kind, onPick }: { variables: EmailVariableInfo[]; kind: EmailKind; onPick: (insert: string) => void }) {
    const usable = variables.filter((v) => v.availableIn.includes(kind));
    return (
        <select
            aria-label="Insert a variable"
            value=""
            onChange={(e) => { if (e.target.value) onPick(e.target.value); }}
            className="a-input w-auto px-2! py-1! text-[12px]!"
        >
            <option value="">Insert variable…</option>
            {usable.map((v) => <option key={v.token} value={v.insert}>{v.description}  ({v.insert})</option>)}
        </select>
    );
}

/** One text box that can have variables inserted into it. */
function VarField({ value, onChange, variables, kind, multiline, placeholder, label }: {
    value: string; onChange: (v: string) => void; variables: EmailVariableInfo[]; kind: EmailKind; multiline?: boolean; placeholder?: string; label: string;
}) {
    const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
    return (
        <div>
            <div className="mb-1 flex items-center justify-between gap-3">
                <span className="text-[11px] text-black/50">{label}</span>
                <VariableMenu variables={variables} kind={kind} onPick={(ins) => insertAtCaret(ref.current, value, ins, onChange)} />
            </div>
            {multiline
                ? <textarea ref={ref} rows={5} value={value} placeholder={placeholder} aria-label={label} onChange={(e) => onChange(e.target.value)} className={inputCls} />
                : <input ref={ref} value={value} placeholder={placeholder} aria-label={label} onChange={(e) => onChange(e.target.value)} className={inputCls} />}
        </div>
    );
}

/** Choose a product, then choose exactly which of its images the email shows. */
function ProductPicker({ block, onChange }: { block: EmailBlock; onChange: (next: EmailBlock) => void }) {
    const { token, unauthorized, liveProducts } = useAdminData();
    const [images, setImages] = useState<ProductImageOption[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [filter, setFilter] = useState("");
    const productId = block.productId ?? "";

    useEffect(() => {
        if (!productId) { setImages(null); return; }
        let live = true;
        setError(null);
        setImages(null);
        fetchProductImages(token, productId)
            .then((list) => live && setImages(list))
            .catch((err) => {
                if (err instanceof UnauthorizedError) return unauthorized();
                if (live) setError((err as Error).message);
            });
        return () => { live = false; };
    }, [productId, token, unauthorized]);

    const shown = liveProducts.filter((p) => !filter.trim() || p.name.toLowerCase().includes(filter.trim().toLowerCase()));
    const selected = liveProducts.find((p) => p.id === productId);

    return (
        <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <select value={productId} aria-label="Product" onChange={(e) => onChange({ ...block, productId: e.target.value || null, imageId: null })} className={inputCls}>
                    <option value="">Choose a product…</option>
                    {selected && !shown.some((p) => p.id === selected.id) && <option value={selected.id}>{selected.name}</option>}
                    {shown.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search products" aria-label="Search products" className={`${inputCls} sm:w-[180px]`} />
            </div>

            {productId && error && <Notice tone="error">Couldn’t load this product’s images: {error}</Notice>}
            {productId && !error && images === null && <p className="m-0 text-[12.5px] text-black/50">Loading images…</p>}
            {images && images.length === 0 && <Notice tone="warn">This product has no images, so it would show without a picture.</Notice>}
            {images && images.length > 0 && (
                <fieldset className="m-0 border-0 p-0">
                    <legend className="mb-2 text-[11px] text-black/50">Choose the image this email shows</legend>
                    <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Image">
                        {images.map((img) => {
                            const picked = block.imageId === img.id;
                            return (
                                <button
                                    key={img.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={picked}
                                    aria-label={`Use this image${img.primary ? " (main image)" : ""}`}
                                    onClick={() => onChange({ ...block, imageId: img.id })}
                                    className={`relative border-2 bg-white p-0 ${picked ? "border-[var(--a-accent)]" : "border-transparent"}`}
                                >
                                    <img src={img.url} alt="" loading="lazy" className="block h-24 w-20 object-cover" />
                                    {img.primary && <span className="absolute left-0 top-0 bg-black/70 px-1 text-[10px] text-white">Main</span>}
                                    {picked && <span className="absolute bottom-0 right-0 bg-[var(--a-accent)] px-1 text-[10px] text-white">Chosen</span>}
                                </button>
                            );
                        })}
                    </div>
                    {!block.imageId && <p className="m-0 mt-2 text-[12px] text-amber-700">Pick one of the images above.</p>}
                </fieldset>
            )}
            <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={block.showPrice !== false} onChange={(e) => onChange({ ...block, showPrice: e.target.checked })} />
                Show the price
            </label>
            <p className="m-0 text-[11.5px] text-black/45">The name, price and link are read from the shop when the email is sent, so they are always current.</p>
        </div>
    );
}

interface BlockListProps {
    blocks: EmailBlock[];
    onChange: (next: EmailBlock[]) => void;
    variables: EmailVariableInfo[];
    kind: EmailKind;
}

/** The email's blocks, in order, each editable, movable and removable, plus a menu to add more. */
export function BlockList({ blocks, onChange, variables, kind }: BlockListProps) {
    const set = (i: number, next: EmailBlock) => onChange(blocks.map((b, j) => (j === i ? next : b)));
    const move = (i: number, by: -1 | 1) => {
        const j = i + by;
        if (j < 0 || j >= blocks.length) return;
        const next = [...blocks];
        [next[i], next[j]] = [next[j], next[i]];
        onChange(next);
    };
    const remove = (i: number) => onChange(blocks.filter((_, j) => j !== i));
    const addable = (Object.keys(BLOCK_LABEL) as EmailBlockType[]).filter((t) => t !== "ORDER_ITEMS" || kind === "TRANSACTIONAL");

    return (
        <div className="space-y-4">
            {blocks.length === 0 && <Notice>This email is empty. Add a block below to start.</Notice>}
            {blocks.map((block, i) => (
                <section key={i} aria-label={`Block ${i + 1}: ${BLOCK_LABEL[block.type]}`} className="border border-[var(--a-border)] bg-white p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <span className="text-[12px] font-medium uppercase tracking-wider text-black/55">{i + 1}. {BLOCK_LABEL[block.type]}</span>
                        <span className="inline-flex items-center gap-3 text-[12.5px]">
                            <button type="button" className={linkBtn} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                            <button type="button" className={linkBtn} disabled={i === blocks.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                            <button type="button" className={linkBtn} onClick={() => remove(i)}>Remove</button>
                        </span>
                    </div>

                    {block.type === "HEADING" && (
                        <div className="space-y-3">
                            <VarField label="Heading" value={block.text ?? ""} onChange={(v) => set(i, { ...block, text: v })} variables={variables} kind={kind} />
                            <label className="block"><span className="mb-1 block text-[11px] text-black/50">Position</span>
                                <select value={block.align === "center" ? "center" : "left"} onChange={(e) => set(i, { ...block, align: e.target.value === "center" ? "center" : null })} className={inputCls}>
                                    <option value="left">Left</option>
                                    <option value="center">Middle</option>
                                </select></label>
                        </div>
                    )}
                    {block.type === "TEXT" && <VarField label="Text (a blank line starts a new paragraph)" multiline value={block.text ?? ""} onChange={(v) => set(i, { ...block, text: v })} variables={variables} kind={kind} />}
                    {block.type === "IMAGE" && (
                        <div className="space-y-3">
                            <label className="block"><span className="mb-1 block text-[11px] text-black/50">Image address</span>
                                <input value={block.url ?? ""} placeholder="/images/… or https://…" onChange={(e) => set(i, { ...block, url: e.target.value })} className={inputCls} /></label>
                            <label className="block"><span className="mb-1 block text-[11px] text-black/50">Description (for people who can’t see the image)</span>
                                <input value={block.alt ?? ""} onChange={(e) => set(i, { ...block, alt: e.target.value })} className={inputCls} /></label>
                        </div>
                    )}
                    {block.type === "BUTTON" && (
                        <div className="space-y-3">
                            <VarField label="Button text" value={block.label ?? ""} onChange={(v) => set(i, { ...block, label: v })} variables={variables} kind={kind} />
                            <VarField label="Goes to (a page on the shop like /new, a full https:// address, or a variable)" value={block.url ?? ""} onChange={(v) => set(i, { ...block, url: v })} variables={variables} kind={kind} />
                            <label className="block"><span className="mb-1 block text-[11px] text-black/50">Position</span>
                                <select value={block.align === "center" ? "center" : "left"} onChange={(e) => set(i, { ...block, align: e.target.value === "center" ? "center" : null })} className={inputCls}>
                                    <option value="left">Left</option>
                                    <option value="center">Middle</option>
                                </select></label>
                        </div>
                    )}
                    {block.type === "PRODUCT" && <ProductPicker block={block} onChange={(next) => set(i, next)} />}
                    {block.type === "ORDER_ITEMS" && <p className="m-0 text-[13px] text-black/60">Lists the items in the customer’s order with their prices.</p>}
                    {block.type === "DIVIDER" && <p className="m-0 text-[13px] text-black/60">A thin line to separate sections.</p>}
                </section>
            ))}

            <select
                aria-label="Add a block"
                value=""
                onChange={(e) => { if (e.target.value) onChange([...blocks, newBlock(e.target.value as EmailBlockType)]); }}
                className={`${btn} px-3!`}
            >
                <option value="">+ Add a block…</option>
                {addable.map((t) => <option key={t} value={t}>{BLOCK_LABEL[t]}</option>)}
            </select>
        </div>
    );
}

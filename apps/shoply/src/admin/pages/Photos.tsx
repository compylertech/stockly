// global imports
import { useRef, useState } from "react";

// local imports
import { UnauthorizedError, uploadImage } from "../api";
import { useAdminData } from "../data";
import { inputCls } from "../ui";

const MAX_BYTES = 60 * 1024 * 1024;
const MAX_ID = 50;
export const MAX_PHOTOS = 12;

/** One picture on a product: the id it is saved under, and an address to show it by (unknown until loaded). */
export interface Photo { id: string; url: string | null }

/** A path to a file in the storefront's assets is its own address; an upload's id is not, so it is looked up. */
export const photoSrc = (p: Photo) => p.url ?? (p.id.startsWith("/") || p.id.startsWith("http") ? p.id : null);

/** What the server needs from a list of photos: the first is the main picture, the rest follow it on the product page. */
export const photoPayload = (photos: Photo[]) => (photos.length ? { primaryImageId: photos[0].id, imageIds: photos.map((p) => p.id) } : {});

/**
 * A product's pictures. The first is the main one, used in listings and first on the product page; the others follow in
 * the order shown. Add several at once, move them left or right, or remove one. Each upload is saved under a short id
 * (a path to a storefront file also works), which fits the 50 characters the product has room for.
 */
export function PhotosField({ photos, onChange }: { photos: Photo[]; onChange: (next: Photo[]) => void }) {
    const { token, unauthorized } = useAdminData();
    const fileRef = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [path, setPath] = useState("");

    async function upload(files: FileList | null) {
        const list = [...(files ?? [])];
        if (!list.length) return;
        setError(null);
        setBusy(true);
        // Built up here rather than read from props, which don't change until the whole batch is done.
        let next = [...photos];
        const problems: string[] = [];
        for (const file of list) {
            if (next.length >= MAX_PHOTOS) { problems.push(`A product can have ${MAX_PHOTOS} photos at most.`); break; }
            if (!file.type.startsWith("image/")) { problems.push(`${file.name} isn’t an image.`); continue; }
            if (file.size > MAX_BYTES) { problems.push(`${file.name} is over 60 MB.`); continue; }
            try {
                const up = await uploadImage(token, file);
                const id = up.publicId ?? "";
                if (!id) { problems.push(`${file.name}: the upload didn’t return an image id.`); continue; }
                if (id.length > MAX_ID) { problems.push(`${file.name}: its id is longer than ${MAX_ID} characters, so it can’t be saved here.`); continue; }
                if (next.some((p) => p.id === id)) continue;
                next = [...next, { id, url: up.secureUrl || up.url || null }];
                onChange(next);
            } catch (err) {
                if (err instanceof UnauthorizedError) { unauthorized(); break; }
                problems.push(`${file.name}: ${err instanceof Error ? err.message : "the upload didn’t go through."}`);
            }
        }
        if (problems.length) setError(problems.join(" "));
        setBusy(false);
        if (fileRef.current) fileRef.current.value = "";
    }

    function addPath() {
        const id = path.trim();
        if (!id) return;
        if (id.length > MAX_ID) return setError(`A path can be ${MAX_ID} characters at most.`);
        if (photos.some((p) => p.id === id)) return setError("That photo is already here.");
        if (photos.length >= MAX_PHOTOS) return setError(`A product can have ${MAX_PHOTOS} photos at most.`);
        setError(null);
        onChange([...photos, { id, url: null }]);
        setPath("");
    }

    const move = (i: number, by: -1 | 1) => { const c = [...photos]; [c[i], c[i + by]] = [c[i + by], c[i]]; onChange(c); };
    const remove = (i: number) => onChange(photos.filter((_, n) => n !== i));

    return (
        <div className="min-w-0">
            {photos.length > 0 && (
                <ul className="m-0 mb-3 grid list-none grid-cols-3 gap-3 p-0 sm:grid-cols-4">
                    {photos.map((p, i) => {
                        const src = photoSrc(p);
                        return (
                            <li key={p.id} className="min-w-0">
                                <div className="relative aspect-[5/7] overflow-hidden border border-[var(--a-border)] bg-[var(--a-subtle)]">
                                    {src ? <img src={src} alt={i === 0 ? "Main photo" : `Photo ${i + 1}`} className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center px-1 text-center text-[10px] text-black/40">{p.id}</span>}
                                    {i === 0 && <span className="absolute left-1 top-1 bg-black px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-white">Main</span>}
                                    <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => remove(i)} className="absolute right-1 top-1 grid h-6 w-6 place-items-center bg-white/90 text-[16px] leading-none hover:bg-white">×</button>
                                </div>
                                <div className="mt-1 flex justify-between gap-1">
                                    <button type="button" aria-label={`Move photo ${i + 1} left`} disabled={i === 0} onClick={() => move(i, -1)} className="a-btn !px-2 !py-0.5">←</button>
                                    <button type="button" aria-label={`Move photo ${i + 1} right`} disabled={i === photos.length - 1} onClick={() => move(i, 1)} className="a-btn !px-2 !py-0.5">→</button>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
            <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="a-btn shrink-0" disabled={busy || photos.length >= MAX_PHOTOS} onClick={() => fileRef.current?.click()}>{busy ? "Uploading…" : photos.length ? "Add photos" : "Upload photos"}</button>
                <input ref={fileRef} type="file" accept="image/*" multiple hidden aria-label="Photo files" onChange={(e) => void upload(e.target.files)} />
                <span className="text-[11px] text-black/40">or</span>
                <input value={path} onChange={(e) => setPath(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addPath(); } }} placeholder="/images/name/hero.jpg" aria-label="Add a photo by path" className={`${inputCls} !w-auto min-w-[200px] flex-1`} />
                <button type="button" className="a-btn shrink-0" disabled={!path.trim()} onClick={addPath}>Add path</button>
            </div>
            {error && <p role="alert" className="m-0 mt-1 text-[11.5px] text-[var(--a-st-can)]">{error}</p>}
        </div>
    );
}

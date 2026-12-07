import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The till's dialog: centred, dimmed behind, a title with a line of explanation, a close button, and a footer band with a short
 * status on the left and the actions on the right. Escape closes it, unless something was typed: then it asks first. Focus stays
 * inside and goes back to where it was. On a phone it is a full-height sheet.
 */
export function Modal({
  title,
  description,
  onClose,
  dirty = false,
  status,
  actions,
  wide = false,
  children,
}: {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  /** Something has been entered that closing would lose. */
  dirty?: boolean;
  status?: ReactNode;
  actions: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [confirming, setConfirming] = useState(false);
  const request = useRef<() => void>(() => {});
  request.current = () => (dirty ? setConfirming(true) : onClose());
  const [opener] = useState(() => document.activeElement as HTMLElement | null);

  useEffect(() => {
    const items = () => [...(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    (items().find((el) => el.getAttribute("aria-label") !== "Close") ?? items()[0])?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return request.current();
      if (e.key !== "Tab") return;
      const all = items();
      const first = all[0];
      const last = all[all.length - 1];
      const inside = panel.current?.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) (e.preventDefault(), last?.focus());
      else if (!e.shiftKey && (document.activeElement === last || !inside)) (e.preventDefault(), first?.focus());
    };
    document.addEventListener("keydown", onKey);
    return () => (document.removeEventListener("keydown", onKey), opener?.focus());
  }, [opener]);

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-[rgba(16,24,40,0.45)] sm:items-center sm:p-6">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={`flex max-h-full w-full flex-col overflow-hidden bg-white shadow-xl sm:rounded-[20px] ${wide ? "sm:max-w-[920px]" : "sm:max-w-[560px]"}`}
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-3 pt-6">
          <div>
            <h2 id="modal-title" className="font-display text-[22px] font-semibold leading-tight text-foreground">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          </div>
          <button type="button" aria-label="Close" onClick={() => request.current()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted hover:bg-border">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4">{children}</div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-[#FCFCFD] px-6 py-4">
          {confirming ? (
            <>
              <p className="text-sm text-foreground">Discard what you entered?</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirming(false)} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
                  Keep editing
                </button>
                <button type="button" onClick={onClose} className="h-11 rounded-lg bg-danger px-4 text-sm font-medium text-white">
                  Discard
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="min-w-0 flex-1 text-xs text-muted-foreground">{status}</p>
              <div className="flex gap-2">{actions}</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

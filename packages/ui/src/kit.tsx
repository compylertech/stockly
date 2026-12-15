// The suite's building blocks: buttons, fields, pills, tables, dialogs. Stockly's own, shared so every app looks like it.
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { createPortal } from "react-dom";
import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
/** How a pill reads: its colour comes from the suite's pill tokens. */
export type Tone = "success" | "warning" | "danger" | "info" | "neutral";

export const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(" ");

// -- Identity marks -----------------------------------------------------------

export function OrgMark({ short, size = 32 }: { short: string; size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-lg bg-primary-soft font-display text-primary-ink"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {short}
    </span>
  );
}

const AVATAR_COLOURS = [
  ["#EFF4FF", "#175CD3"],
  ["#ECFDF3", "#067647"],
  ["#FFFAEB", "#B54708"],
  ["#FDF2FA", "#C11574"],
  ["#F4F3FF", "#5925DC"],
  ["#F0F9FF", "#026AA2"],
];

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  let hash = 0;
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const [background, color] = AVATAR_COLOURS[hash % AVATAR_COLOURS.length];
  const letters = name
    .split(" ")
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold"
      style={{ width: size, height: size, background, color, fontSize: size * 0.36 }}
    >
      {letters}
    </span>
  );
}

// -- Controls -----------------------------------------------------------------

export function Pill({ tone, children, dot = true }: { tone: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium"
      style={{ background: `var(--pill-${tone}-bg)`, color: `var(--pill-${tone}-fg)`, borderColor: `color-mix(in srgb, var(--pill-${tone}-fg) 22%, transparent)` }}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const BUTTON_VARIANTS = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90",
  success: "bg-success text-white hover:bg-success/90",
  danger: "bg-danger text-white hover:bg-[#B42318]",
  outline: "border border-border bg-white text-foreground hover:bg-secondary",
  ghost: "text-muted-foreground hover:bg-secondary hover:text-foreground",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BUTTON_VARIANTS; size?: "sm" | "md" }) {
  return (
    <button
      {...props}
      type={type}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        "outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30",
        size === "md" ? "h-9 px-4 text-sm" : "h-8 px-3 text-xs",
        BUTTON_VARIANTS[variant],
        className,
      )}
    />
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: ReactNode;
  htmlFor: string;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-medium text-secondary-foreground">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <FormError>{error}</FormError>}
    </div>
  );
}

const CONTROL =
  "h-9 w-full rounded-md border border-border bg-input-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-[3px] focus:ring-primary/20 focus:outline-none disabled:opacity-50";

export const Input = ({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) => <input {...props} className={cx(CONTROL, className)} />;

export const Select = ({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={cx(CONTROL, "pr-8", className)} />;

export const Checkbox = (props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) => (
  <input {...props} type="checkbox" className="h-4 w-4 accent-[var(--primary)]" />
);

export function FormError({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="text-sm text-danger">
      {children}
    </p>
  ) : null;
}

// -- Dialog -------------------------------------------------------------------

const FOCUSABLE = 'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])';

export function Dialog({
  open,
  ...props
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  wide?: boolean | "xl";
}) {
  // Out of wherever it was opened (a dialog opened from the header would sit inside the header's blur, which confines `fixed`), and into the
  // root of the app that opened it, which is where an app that scopes its styles to its own root has its colours and utilities. Else the body.
  const host = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("[data-app]") ?? document.body;
  return open ? createPortal(<DialogPanel {...props} />, host) : null;
}

function DialogPanel({
  onClose,
  title,
  description,
  children,
  wide,
}: {
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  wide?: boolean | "xl";
}) {
  const panel = useRef<HTMLDivElement>(null);
  // Callers pass a new onClose each render; the ref keeps focus from jumping.
  const close = useRef(onClose);
  close.current = onClose;
  // Read during the first render, before anything inside takes focus.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);

  useEffect(() => {
    const focusable = () => [...(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    (focusable().find((el) => el.getAttribute("aria-label") !== "Close") ?? focusable()[0])?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") return close.current();
      if (e.key !== "Tab") return;
      const items = focusable();
      const first = items[0];
      const last = items[items.length - 1];
      const inside = panel.current?.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [opener]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#101828]/40 sm:items-center sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          "max-h-[92vh] w-full overflow-y-auto rounded-t-xl border border-border bg-white p-6 shadow-lg sm:rounded-lg",
          wide === "xl" ? "sm:max-w-3xl" : wide ? "sm:max-w-2xl" : "sm:max-w-lg",
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg leading-tight text-foreground">{title}</h2>
            {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// -- Layout blocks ------------------------------------------------------------

export function Section({
  title,
  sub,
  action,
  children,
  className,
  pad = true,
}: {
  title: string;
  sub?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  pad?: boolean;
}) {
  return (
    <section className={cx("card-elevated", pad ? "p-6" : "pt-6", className)}>
      <header className={cx("flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4", !pad && "px-6")}>
        <div className="min-w-0">
          <h2 className="font-display text-lg leading-none text-foreground">{title}</h2>
          {sub && <p className="mt-1.5 text-xs text-muted-foreground">{sub}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function StatCard({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "danger" | "warning" | "success" }) {
  return (
    <div className="card-elevated-sm p-5">
      <div className="eyebrow">{label}</div>
      <div className="mt-3 font-display text-2xl leading-none" style={tone && { color: `var(--pill-${tone}-fg)` }}>
        {value}
      </div>
      {sub && <div className="mt-2 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warning"; children: ReactNode }) {
  return (
    <div
      className={cx(
        "rounded-lg border px-4 py-3 text-sm",
        tone === "info" ? "border-[#D1E0FF] bg-[#EFF4FF] text-[#1849A9]" : "border-[#FEDF89] bg-[#FFFAEB] text-[#93370D]",
      )}
    >
      {children}
    </div>
  );
}

export function Empty({ title, icon, children }: { title: string; icon?: ReactNode; children?: ReactNode }) {
  return (
    <div className="py-10 text-center">
      {icon && <div className="mb-3 flex justify-center text-muted-foreground">{icon}</div>}
      <p className="font-display text-base text-foreground">{title}</p>
      {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

// -- Tabs ---------------------------------------------------------------------

export function Tabs<K extends string>({ value, onChange, items }: { value: K; onChange: (key: K) => void; items: [K, string, number?][] }) {
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const index = (items.findIndex(([key]) => key === value) + step + items.length) % items.length;
    onChange(items[index][0]);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[index]?.focus();
  };
  return (
    <div role="tablist" onKeyDown={move} className="flex gap-1 overflow-x-auto border-b border-border">
      {items.map(([key, label, count]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={value === key}
          tabIndex={value === key ? 0 : -1}
          onClick={() => onChange(key)}
          className={cx(
            "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors",
            value === key ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
          {count != null && <span className="rounded-full bg-secondary px-1.5 text-[11px] text-secondary-foreground">{count}</span>}
        </button>
      ))}
    </div>
  );
}

// -- Tables and paging --------------------------------------------------------

export function Th({ children, right, className }: { children?: ReactNode; right?: boolean; className?: string }) {
  return (
    <th
      className={cx(
        "whitespace-nowrap px-4 py-3 text-sm font-normal text-foreground",
        right ? "text-right" : "text-left",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({ children, right, className }: { children?: ReactNode; right?: boolean; className?: string }) {
  return <td className={cx("px-4 py-3.5 align-top text-sm", right && "whitespace-nowrap text-right tabular-nums", className)}>{children}</td>;
}

const defaultPageSize = (kind: "main" | "panel") => (kind === "panel" ? 5 : window.innerHeight >= 900 ? 10 : 5);

/** Pages a list; goes back to page one when `resetKey` changes. */
export function usePaged<T>(rows: T[], kind: "main" | "panel" = "main", resetKey?: unknown) {
  const [per, setPer] = useState(() => defaultPageSize(kind));
  const [at, setAt] = useState({ page: 0, key: resetKey });
  if (at.key !== resetKey) setAt({ page: 0, key: resetKey });
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const page = Math.min(at.page, pages - 1);
  return {
    rows: rows.slice(page * per, page * per + per),
    pager: {
      page,
      pages,
      per,
      total: rows.length,
      onPage: (next: number) => setAt({ page: next, key: resetKey }),
      onPer: (size: number) => {
        setPer(size);
        setAt({ page: 0, key: resetKey });
      },
    },
  };
}

export function Pager({
  page,
  pages,
  per,
  total,
  onPage,
  onPer,
  noun = "rows",
  className,
}: ReturnType<typeof usePaged>["pager"] & { noun?: string; className?: string }) {
  if (total <= 5) return null;
  const first = page * per + 1;
  const last = Math.min(total, first + per - 1);
  return (
    <div className={cx("flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm sm:px-6", className)}>
      <span className="text-muted-foreground">
        Showing{" "}
        <span className="font-medium text-foreground">
          {first}–{last}
        </span>{" "}
        of {total} {noun}
      </span>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 whitespace-nowrap text-muted-foreground">
          Per page
          <select
            value={per}
            onChange={(e) => onPer(Number(e.target.value))}
            className="h-8 rounded-md border border-border bg-input-background px-2 text-xs text-foreground"
          >
            {[5, 10, 25, 50].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" aria-label="Previous page" disabled={page === 0} onClick={() => onPage(page - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[72px] text-center text-xs text-muted-foreground">
            Page {page + 1} of {pages}
          </span>
          <Button size="sm" variant="outline" aria-label="Next page" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** One of a few options, shown as a card with its explanation. */
export function ChoiceCard({ name, checked, onSelect, title, body }: { name: string; checked: boolean; onSelect: () => void; title: string; body: string }) {
  return (
    <label
      className={cx(
        "cursor-pointer rounded-lg border p-3 has-focus-visible:outline-2 has-focus-visible:outline-primary",
        checked ? "border-primary bg-primary-soft" : "border-border hover:border-[#CBD5E1]",
      )}
    >
      <input type="radio" className="sr-only" name={name} checked={checked} onChange={onSelect} />
      <span className="block text-sm font-medium">{title}</span>
      <span className="mt-1 block text-xs text-muted-foreground">{body}</span>
    </label>
  );
}

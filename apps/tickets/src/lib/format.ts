export function fmtDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const date = `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  const time = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  return `${date}, ${time}`;
}

export function fmtRelative(iso: string): string {
  if (!iso) return "—";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function toTitleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

/** Only the first character capitalized, the rest lowercased — e.g. "CASH JAM" -> "Cash jam". */
export function toSentenceCase(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : value;
}

/**
 * Bank/branch display names: title-case each word, but fully uppercase anything in
 * parentheses — e.g. "republic bank (gh) ltd" -> "Republic Bank (GH) Ltd".
 */
export function toBankNameCase(value: string): string {
  if (!value) return value;
  return value
    .split(" ")
    .map((word) => {
      const paren = word.match(/^\((.+)\)$/);
      if (paren) return `(${paren[1].toUpperCase()})`;
      return word
        .split("-")
        .map((part) => part.replace(/[A-Za-z]+/g, (m) => toSentenceCase(m)))
        .join("-");
    })
    .join(" ");
}

/** Friendly display labels for backend role codes. */
const ROLE_LABELS: Record<string, string> = {
  AUTH_REGULAR_USER: "Staff",
  AUTH_MANAGER: "Manger",
};

/** "SERVICE_REQUEST" -> "Service Request". Non-enum strings are returned unchanged. */
export function humanizeEnum(value: string): string {
  if (!value || !/^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/.test(value)) return value;
  return value.split("_").map(toTitleCase).join(" ");
}

/** Humanize ENUM_LIKE tokens (those with underscores) embedded inside a larger string. */
export function humanizeEnums(text: string): string {
  if (!text) return text;
  return text.replace(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g, (m) =>
    m.split("_").map(toTitleCase).join(" "),
  );
}

/** Maps a backend role code to a display label (e.g. "SUPER_ADMIN" -> "Super Admin"). */
export function roleLabel(role: string): string {
  const override = ROLE_LABELS[role.toUpperCase()];
  if (override) return override;
  return role
    .split(/[_\s]+/)
    .filter(Boolean)
    .map(toTitleCase)
    .join(" ");
}

export function readableSize(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

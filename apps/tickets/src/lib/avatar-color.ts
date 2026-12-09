const PALETTE = [
  { bg: "#1B3A6B", fg: "#FFFFFF" },
  { bg: "#6941C6", fg: "#FFFFFF" },
  { bg: "#B54708", fg: "#FFFFFF" },
  { bg: "#067647", fg: "#FFFFFF" },
  { bg: "#0E7490", fg: "#FFFFFF" },
  { bg: "#C11574", fg: "#FFFFFF" },
];

export function avatarColor(seed: string): { bg: string; fg: string } {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

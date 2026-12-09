import { avatarColor, initials } from "../../lib/avatar-color";
import { cn } from "../../lib/utils";

export function Avatar({
  name, seed, size = 40, className,
}: { name: string; seed?: string; size?: number; className?: string }) {
  const c = avatarColor(seed ?? name);
  return (
    <span
      className={cn("flex shrink-0 items-center justify-center rounded-full font-semibold", className)}
      style={{ backgroundColor: c.bg, color: c.fg, width: size, height: size, fontSize: Math.round(size * 0.35) }}
    >
      {initials(name)}
    </span>
  );
}

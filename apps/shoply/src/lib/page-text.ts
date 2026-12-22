/** One block of a policy page's text: a paragraph, a list, or a line that points somewhere. */
export type PolicyBlock = string | { sub: string } | { rates: [string, string, string?][] } | { list: string[] } | { lines: string[] } | { live: "shipping-rates" };

/**
 * The plain text the admin edits, turned into the blocks a page shows. A blank line starts a new block. A line starting
 * "## " is a sub-heading; lines each starting "- " are a bulleted list; several lines together are set one under another
 * (an address); anything else is a paragraph. [words](/page) inside any line is a link.
 */
/** On its own line in the Shipping & Delivery text, this stands for the shop's live shipping fee tables (Admin → Shipping). */
export const RATES_MARKER = "{{shipping-rates}}";

export function parseBody(text: string): PolicyBlock[] {
    return text.replace(/\r\n/g, "\n").split(/\n[ \t]*\n/).map((c) => c.trim()).filter(Boolean).map((chunk): PolicyBlock => {
        const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
        if (lines.length === 1 && lines[0] === RATES_MARKER) return { live: "shipping-rates" };
        if (lines.length === 1 && lines[0].startsWith("## ")) return { sub: lines[0].slice(3).trim() };
        if (lines.every((l) => /^[-•]\s+/.test(l))) return { list: lines.map((l) => l.replace(/^[-•]\s+/, "")) };
        if (lines.length > 1) return { lines };
        return lines[0];
    });
}

/** The reverse, so the text already on the site can be opened in the editor and changed. */
export function blocksToText(blocks: PolicyBlock[]): string {
    return blocks.map((b) => {
        if (typeof b === "string") return b;
        if ("sub" in b) return `## ${b.sub}`;
        if ("list" in b) return b.list.map((x) => `- ${x}`).join("\n");
        if ("lines" in b) return b.lines.join("\n");
        if ("live" in b) return RATES_MARKER;
        return b.rates.map(([place, fee]) => `${place}: ${fee}`).join("\n");
    }).join("\n\n");
}

/** A link in the text must lead somewhere safe: a page on the site, https, or an email address. */
export function linkProblem(text: string): string | null {
    for (const m of text.matchAll(/\]\(([^)]*)\)/g)) {
        const u = m[1].trim().toLowerCase();
        if (!((u.startsWith("/") && !u.startsWith("//")) || u.startsWith("https://") || u.startsWith("mailto:"))) return "A link must start with / (a page on your site), https:// or mailto:.";
    }
    return null;
}

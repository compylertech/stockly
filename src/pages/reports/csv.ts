export type Table = (string | number)[][];

/** Quotes every cell and defuses text a spreadsheet would run as a formula. */
export const toCsv = (rows: Table): string =>
  rows
    .map((row) =>
      row
        .map((cell) => {
          const text = typeof cell === "string" && /^[=+\-@\t\r]/.test(cell) ? "'" + cell : String(cell);
          return `"${text.replace(/"/g, '""')}"`;
        })
        .join(","),
    )
    .join("\n");

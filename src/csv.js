// Reads and writes CSV. Handles quotes, commas and line breaks inside cells,
// Windows line endings, and files that use ; or tabs.

export function guessSeparator(text) {
  const first = text.slice(0, text.search(/[\r\n]|$/));
  const count = (c) => first.split(c).length;
  return [",", ";", "\t"].reduce((best, c) => (count(c) > count(best) ? c : best));
}

export function parseCsv(text, separator = guessSeparator(text)) {
  const SEP = separator.charCodeAt(0);
  const end = text.length;
  const rows = [];
  let row = [];
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; // Excel adds an invisible mark at the start
  while (i < end) {
    let cell = "";
    if (text.charCodeAt(i) === 34) {
      let from = i + 1;
      for (;;) {
        const quote = text.indexOf('"', from);
        if (quote < 0) throw new Error(`Row ${rows.length + 1} opens a quote that is never closed.`);
        if (text.charCodeAt(quote + 1) !== 34) {
          cell += text.slice(from, quote);
          i = quote + 1;
          break;
        }
        cell += text.slice(from, quote + 1); // "" means one quote
        from = quote + 2;
      }
    }
    const from = i;
    let c = text.charCodeAt(i);
    while (i < end && c !== SEP && c !== 10 && c !== 13) c = text.charCodeAt(++i);
    row.push(cell + text.slice(from, i));
    if (c === SEP && i < end) {
      if (++i === end) row.push("");
      continue;
    }
    i += c === 13 && text.charCodeAt(i + 1) === 10 ? 2 : 1;
    if (row.length > 1 || row[0] !== "") rows.push(row);
    row = [];
  }
  if (row.length) rows.push(row);
  return rows;
}

// A cell that starts with = + - or @ runs as a formula when Excel opens the file.
// Someone could type one into a web form, so those cells are made harmless.
const safe = (value) => (/^[=+\-@\t\r]/.test(value) ? `'${value}` : value);

export const toCsv = (rows) =>
  rows.map((row) => row.map((v) => safe(String(v ?? ""))).map((v) => (/[",\r\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v)).join(",")).join("\r\n") + "\r\n";

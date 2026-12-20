// Fonts: measured with opentype.js (WOFF), embedded as per-card WOFF2 subsets.
// Font files come from the @fontsource packages (all SIL Open Font License).
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import opentype from "opentype.js";
import subsetFont from "subset-font";

const MODULES = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "node_modules", "@fontsource");

// key -> [package, file stem, css family name, tracking in em]
const FACES = {
  display: ["bricolage-grotesque", "bricolage-grotesque-latin-800-normal", "FsDisplay", -0.035],
  displaySemi: ["bricolage-grotesque", "bricolage-grotesque-latin-600-normal", "FsDisplaySemi", -0.02],
  regular: ["inter", "inter-latin-400-normal", "FsText", -0.01],
  semibold: ["inter", "inter-latin-600-normal", "FsTextSemi", -0.015],
  mono: ["jetbrains-mono", "jetbrains-mono-latin-500-normal", "FsMono", 0.08],
};

export const family = (f) => FACES[f][2];
export const tracking = (f) => FACES[f][3];

const fonts = {};

export async function loadFonts() {
  for (const [key, [pkg, stem]] of Object.entries(FACES)) {
    const dir = path.join(MODULES, pkg, "files");
    const woff = await readFile(path.join(dir, `${stem}.woff`));
    const woff2 = await readFile(path.join(dir, `${stem}.woff2`));
    fonts[key] = {
      font: opentype.parse(woff.buffer.slice(woff.byteOffset, woff.byteOffset + woff.byteLength)),
      woff2,
    };
  }
}

// Advance width of a string, including the letter-spacing the renderer will add.
export function measure(str, f, size) {
  const s = String(str);
  return fonts[f].font.getAdvanceWidth(s, size) + tracking(f) * size * Math.max(0, s.length - 1);
}

// Largest size (≤ max) at which the string fits in maxWidth.
export function fitSize(str, f, max, maxWidth, min = 9) {
  let s = max;
  while (s > min && measure(str, f, s) > maxWidth) s -= 1;
  return s;
}

export function ellipsize(str, f, size, maxWidth) {
  let s = String(str);
  if (measure(s, f, size) <= maxWidth) return s;
  while (s.length > 1 && measure(`${s}…`, f, size) > maxWidth) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

// Greedy word wrap into at most `maxLines`; overflow ends in an ellipsis.
export function wrapLines(str, f, size, maxWidth, maxLines = 2) {
  const words = String(str).trim().split(/\s+/);
  const lines = [];
  let cur = "";
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (!cur || measure(next, f, size) <= maxWidth) cur = next;
    else { lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines[maxLines - 1] = `${lines.slice(maxLines - 1).join(" ")}`;
    lines.length = maxLines;
  }
  lines[lines.length - 1] = ellipsize(lines[lines.length - 1], f, size, maxWidth);
  return lines;
}

// @font-face rules for only the faces a card uses, each subset to the characters it shows.
export async function fontFaceCss(chars, usedFamilies) {
  const glyphs = `${chars}0123456789…`;
  const rules = [];
  for (const [key, [, , fam]] of Object.entries(FACES)) {
    if (!usedFamilies.has(fam)) continue;
    const sub = await subsetFont(fonts[key].woff2, glyphs, { targetFormat: "woff2" });
    rules.push(`@font-face{font-family:${fam};src:url(data:font/woff2;base64,${sub.toString("base64")}) format("woff2")}`);
  }
  return rules.join("\n");
}

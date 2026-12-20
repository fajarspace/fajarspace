// Top languages of the last 12 months, weighted by commits: hero name, stacked bar, legend.
import { createCtx, PAL, text, eyebrow, rect } from "../svg.mjs";
import { measure, fitSize } from "../fonts.mjs";

const C = { bg: PAL.violet, fg: PAL.paper, sub: "#F1ECFF", accent: PAL.lime };
const SERIES = [PAL.lime, PAL.pink, PAL.orange, PAL.teal, PAL.paper, PAL.lavender];

export function draw(data, w) {
  const h = 250, P = 32;
  const k = createCtx("lang");
  const langs = data.languages.slice(0, SERIES.length);
  let b = k.enter(eyebrow(P, P + 14, "Top language · weighted by commits · 12 months", { fill: C.accent }));

  const lead = langs[0];
  const size = fitSize(lead.name, "display", 96, Math.min(470, w - P * 2 - 140));
  const base = P + 28 + size * 0.78;
  b += k.enter(text(P - 4, base, lead.name, { f: "display", size, fill: C.fg }));
  b += k.enter(text(P + measure(lead.name, "display", size) + 10, base, `${lead.pct}%`, { f: "display", size: 40, fill: C.accent }), "pop");

  // Stacked bar: one segment per language, sweeping in left to right.
  const by = h - 92, bw = w - P * 2, bh = 22;
  const clip = k.uid("bar");
  let x = 0, segs = "";
  langs.forEach((l, i) => {
    const sw = (l.pct / 100) * bw;
    segs += k.at(`<rect x="${x.toFixed(1)}" y="0" width="${Math.max(sw - 3, 0).toFixed(1)}" height="${bh}" fill="${SERIES[i]}"/>`, "sweep", 0.45 + i * 0.12);
    x += sw;
  });
  b += `<clipPath id="${clip}"><rect width="${bw}" height="${bh}" rx="${bh / 2}"/></clipPath>` +
    `<g transform="translate(${P} ${by})">${rect(0, 0, bw, bh, { r: "pill", fill: PAL.paper, opacity: 0.12 })}<g clip-path="url(#${clip})">${segs}</g></g>`;

  // Legend; the spacing tightens (and the tail drops) if names are long.
  const itemW = (l) => 20 + measure(l.name, "semibold", 14) + 6 + measure(`${l.pct}%`, "mono", 11.5);
  let shown = langs, spacing = 30;
  const span = (list, s) => list.reduce((a, l) => a + itemW(l), 0) + s * (list.length - 1);
  while (shown.length > 1 && span(shown, spacing) > bw) {
    if (spacing > 16) spacing -= 2;
    else shown = shown.slice(0, -1);
  }
  let lx = P;
  shown.forEach((l, i) => {
    const nw = measure(l.name, "semibold", 14);
    const item = rect(0, -12, 12, 12, { r: 4, fill: SERIES[i] }) +
      text(20, 0, l.name, { f: "semibold", size: 14, fill: C.fg }) +
      text(20 + nw + 6, 0, `${l.pct}%`, { f: "mono", size: 11.5, fill: C.sub });
    b += k.enter(item, "rise", lx, by + bh + 34);
    lx += itemW(l) + spacing;
  });

  const decor =
    k.ornament(k.deco.blob(w - 120, 40, 170, PAL.blue, 0.8), "fade", 0) +
    k.ornament(k.deco.disc(w - 90, 20, 84, PAL.pink), "pop", 0.2, true) +
    k.ornament(k.deco.capsule(w - 215, 100, 130, 40, -24, PAL.lime), "spin", 0.35) +
    k.ornament(k.deco.asterisk(w - 60, 118, 22, PAL.paper, 6, 5), "spin", 0.5, true) +
    k.ornament(k.deco.dots(w - 340, 30, 6, 3, 14, PAL.paper, 2, 0.4), "fade", 0.4) +
    k.deco.grain(w, h);

  return { w, h, bg: C.bg, body: b, decor, title: `Top languages: ${langs.map((l) => `${l.name} ${l.pct}%`).join(", ")}` };
}

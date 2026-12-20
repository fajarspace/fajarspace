// Contributions per calendar year since the account was created, as a smooth area chart.
import { createCtx, PAL, PAD, text, eyebrow, fmt } from "../svg.mjs";
import { fitSize } from "../fonts.mjs";
import { PAIR_H } from "./wakatime.mjs";

const C = { bg: PAL.pink, fg: PAL.ink, sub: "#3D0F21" };

export function draw(data, w) {
  const h = PAIR_H, P = PAD;
  const k = createCtx("hist");
  const years = data.github.yearly;
  const best = years.reduce((a, y) => (y.count > a.count ? y : a));
  const first = years.find((y) => y.count >= 50); // a tiny first year makes a silly multiplier
  const growth = first && first !== best && first.year < best.year ? Math.round(best.count / first.count) : 0;

  let b = k.enter(eyebrow(P, P + 14, `Contributions per year · since ${years[0].year}`, { fill: C.sub }));
  b += k.enter(k.odometer(P - 5, P + 126, String(best.year), { size: 120, fill: C.fg, delay: 0.25 }));
  const line = `was the big one: ${fmt(best.count)}`;
  b += k.enter(text(P, P + 158, line, { f: "display", size: fitSize(line, "display", 26, w - P * 2), fill: C.fg }));
  if (growth > 1) b += k.enter(text(P, P + 182, `${growth}x more than ${first.year}`, { f: "mono", size: 12, fill: C.sub }));

  // Line draws on, area fades in behind it, points pop in order; the best year is blue.
  const top = P + 222, x0 = P, cw = w - P * 2, ch = h - top - 20 - 34;
  const max = Math.max(...years.map((y) => y.count), 1);
  const step = years.length > 1 ? cw / (years.length - 1) : 0;
  const pts = years.map((y, i) => [x0 + i * step, top + ch - (y.count / max) * ch]);
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], mx = (ax + bx) / 2;
    d += `C${mx.toFixed(1)} ${ay.toFixed(1)} ${mx.toFixed(1)} ${by.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  const grad = k.uid("area");
  const lastX = pts[pts.length - 1][0];
  b += `<linearGradient id="${grad}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PAL.ink}" stop-opacity=".35"/><stop offset="1" stop-color="${PAL.ink}" stop-opacity="0"/></linearGradient>`;
  b += k.at(`<path d="${d}L${lastX.toFixed(1)} ${top + ch}L${x0} ${top + ch}Z" fill="url(#${grad})"/>`, "fade", 1.1);
  b += `<line x1="${x0}" y1="${top + ch}" x2="${x0 + cw}" y2="${top + ch}" stroke="${PAL.ink}" stroke-opacity=".2"/>`;
  b += `<path d="${d}" fill="none" stroke="${PAL.ink}" stroke-width="3.5" stroke-linecap="round" pathLength="1" stroke-dasharray="1" class="draw" style="animation-delay:.45s"/>`;
  pts.forEach(([x, y], i) => {
    const isBest = years[i] === best;
    const t = pts.length > 1 ? i / (pts.length - 1) : 0;
    b += k.at(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${isBest ? 7 : 4.5}" fill="${isBest ? PAL.blue : PAL.ink}" stroke="${C.bg}" stroke-width="2"/>`, "pop", 0.5 + t * 0.9);
    const anchor = i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle";
    b += text(x, top + ch + 22, `’${String(years[i].year).slice(2)}`, { f: "mono", size: 10.5, fill: isBest ? C.fg : C.sub, anchor });
  });

  const decor =
    k.ornament(k.deco.blob(w - 40, 60, 120, PAL.orange, 0.7), "fade", 0) +
    k.ornament(k.deco.sparkle(w - 52, 58, 28, PAL.blue), "spin", 0.3, true) +
    k.ornament(k.deco.sparkle(w - 92, 236, 12, PAL.ink), "spin", 0.45) +
    k.ornament(k.deco.dots(w - 84, 108, 4, 3, 14, PAL.ink, 2, 0.25), "fade", 0.3) +
    k.deco.grain(w, h);

  return { w, h, bg: C.bg, body: b, decor, title: `Contributions per year since ${years[0].year}; best year ${best.year} with ${fmt(best.count)}` };
}

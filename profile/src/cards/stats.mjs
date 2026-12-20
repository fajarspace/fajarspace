// GitHub totals: all-time contributions, monthly bars for the last 12 months, six counters.
import { createCtx, PAL, PAD, RADIUS, text, eyebrow, rect, fmt } from "../svg.mjs";
import { fitSize } from "../fonts.mjs";

const C = { bg: PAL.blue, fg: PAL.paper, sub: "#DCD6FF", accent: PAL.lime };
export const PAIR_H = 540; // shared with the streak card beside it

export function draw(data, w) {
  const h = PAIR_H, P = PAD;
  const k = createCtx("stats");
  const gh = data.github;
  const n = fmt(gh.allTime.contributions);
  let b = k.enter(eyebrow(P, P + 14, `GitHub · since ${gh.createdAt.slice(0, 4)}`, { fill: C.accent }));

  const size = fitSize(n, "display", 112, w - P * 2);
  const base = P + 28 + size * 0.8;
  b += k.enter(k.odometer(P - 4, base, n, { size, fill: C.fg, delay: 0.25 }));
  let y = base + 30;
  b += k.enter(text(P, y, "contributions, all time", { f: "displaySemi", size: 22, fill: C.fg }));
  y += 24;
  b += k.enter(text(P, y, `+${fmt(gh.recent.contributions)} in the last 12 months`, { f: "mono", size: 12, fill: C.sub }));

  // Six counters in a 3x2 grid of translucent tiles pinned to the bottom.
  const inset = 20, gap = 10, th = 92, cols = 3;
  const tw = (w - inset * 2 - gap * (cols - 1)) / cols;
  const gridTop = h - inset - th * 2 - gap;

  // Monthly bars fill the space between the caption and the grid; the busiest month is lime.
  const months = data.activity.months;
  const peak = Math.max(...months.map(([, v]) => v), 1);
  const top = y + 22, chartH = gridTop - 26 - 15 - top;
  const bg = 6, bw = (w - P * 2 - bg * (months.length - 1)) / months.length;
  months.forEach(([m, v], i) => {
    const bh = Math.max(4, (v / peak) * chartH), x = P + i * (bw + bg), best = v === peak && v > 0;
    b += k.at(rect(x, top + chartH - bh, bw, bh, { r: Math.min(RADIUS.chip, bw / 2), fill: best ? PAL.lime : PAL.paper, opacity: best ? 1 : 0.28 }), "grow", 0.55 + i * 0.04);
    b += text(x + bw / 2, top + chartH + 15, "JFMAMJJASOND"[Number(m.slice(5, 7)) - 1], { f: "mono", size: 9, fill: best ? C.accent : C.sub, anchor: "middle" });
  });

  const counters = [
    ["Commits", gh.allTime.commits], ["Pull requests", gh.allTime.prs], ["Code reviews", gh.allTime.reviews],
    ["Issues", gh.allTime.issues], ["Stars earned", gh.stars], ["Followers", gh.followers],
  ];
  counters.forEach(([label, v], i) => {
    const x = inset + (i % cols) * (tw + gap), ty = gridTop + Math.floor(i / cols) * (th + gap);
    const value = fmt(v);
    const tile = rect(0, 0, tw, th, { fill: PAL.paper, opacity: 0.12 }) +
      eyebrow(14, 26, label, { fill: C.sub, size: 9.5 }) +
      k.odometer(13, 70, value, { size: fitSize(value, "display", 32, tw - 26), fill: C.fg, delay: 0.5 + i * 0.06 });
    b += k.enter(tile, "rise", x, ty);
  });

  const decor =
    k.ornament(k.deco.blob(w - 40, 60, 120, PAL.violet, 0.9), "fade", 0) +
    k.ornament(k.deco.rings(w - 30, 40, 40, PAL.paper, 5, 18, 1.3, 0.22), "spin", 0.15) +
    k.ornament(k.deco.sparkle(w - 70, 196, 20, PAL.lime), "spin", 0.5, true) +
    k.deco.grain(w, h);

  return { w, h, bg: C.bg, body: b, decor, title: `GitHub stats: ${n} contributions all time` };
}

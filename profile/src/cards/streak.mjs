// Last 12 months: longest streak, share of active days, personality, heatmap and weekday rhythm.
import { createCtx, PAL, PAD, RADIUS, text, eyebrow, rect } from "../svg.mjs";
import { measure, fitSize, wrapLines } from "../fonts.mjs";
import { PAIR_H } from "./stats.mjs";

const C = { bg: PAL.lime, fg: PAL.ink, sub: "#2E3A12", track: "#A9C94E" };
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function draw(data, w) {
  const h = PAIR_H, P = PAD;
  const k = createCtx("streak");
  const act = data.activity;
  let b = k.enter(eyebrow(P, P + 14, "Streak · last 12 months", { fill: C.sub }));

  // Ring on the right: share of days with at least one contribution.
  const rr = 46, rcx = w - P - rr - 4, rcy = P + 92;
  const share = act.activeDays / Math.max(act.totalDays, 1);
  b += k.enter(
    k.ring(rcx, rcy, rr, share, { color: C.fg, track: C.track, delay: 0.45 }) +
      text(rcx, rcy + 7, `${Math.round(share * 100)}%`, { f: "display", size: 22, fill: C.fg, anchor: "middle" }) +
      eyebrow(rcx, rcy + rr + 26, "days active", { fill: C.sub, size: 9.5, anchor: "middle" }),
    "pop"
  );

  // Giant streak number with "days / in a row." beside it, sized to clear the ring.
  const n = String(act.longestStreak);
  const tail = Math.max(measure("days", "display", 30), measure("in a row.", "displaySemi", 20));
  const size = fitSize(n, "display", 150, rcx - rr - 16 - P - 10 - tail);
  const base = P + 30 + size * 0.78;
  b += k.enter(k.odometer(P - 6, base, n, { size, fill: C.fg, delay: 0.25 }));
  const nw = measure(n, "display", size);
  b += k.enter(text(P + nw + 6, P + 30 + size * 0.42, act.longestStreak === 1 ? "day" : "days", { f: "display", size: 30, fill: C.fg }));
  b += k.enter(text(P + nw + 6, P + 30 + size * 0.42 + 24, "in a row.", { f: "displaySemi", size: 20, fill: C.sub }));

  // Personality sticker.
  let y = base + 30;
  const label = data.persona.label;
  const ps = fitSize(label, "display", 26, w * 0.55 - 36);
  const pw = measure(label, "display", ps) + 36;
  b += k.enter(rect(0, 0, pw, 48, { r: "pill", fill: PAL.ink }) + text(18, 24 + ps * 0.36, label, { f: "display", size: ps, fill: C.bg }), "spin", P, y);
  const sx = P + pw + 14;
  b += k.enter(eyebrow(sx, y + 16, "coding personality", { fill: C.sub, size: 9.5 }), "fade");
  wrapLines(data.persona.why, "semibold", 12, w - P - sx, 2).forEach((line, i) => {
    b += k.enter(text(sx, y + 36 + i * 15, line, { f: "semibold", size: 12, fill: C.fg }), "fade");
  });
  y += 48 + 28;

  // Contribution heatmap, cells cascading in diagonally.
  const days = data.github.recent.days;
  const offset = days[0]?.weekday ?? 0;
  const cols = Math.ceil((days.length + offset) / 7);
  const gap = 2, cs = (w - P * 2 - (cols - 1) * gap) / cols;
  const max = Math.max(...days.map((d) => d.contributionCount), 1);
  let cells = "";
  days.forEach((d, i) => {
    const col = Math.floor((i + offset) / 7), row = (i + offset) % 7, v = d.contributionCount;
    const o = v ? 0.3 + 0.7 * Math.min(1, Math.sqrt(v / max)) : 0.1;
    cells += k.at(`<rect x="${(col * (cs + gap)).toFixed(2)}" y="${(row * (cs + gap)).toFixed(2)}" width="${cs.toFixed(2)}" height="${cs.toFixed(2)}" rx="1.5" fill="${PAL.ink}" fill-opacity="${o.toFixed(2)}"/>`, "pop", 0.5 + (col + row) * 0.012);
  });
  b += `<g transform="translate(${P} ${y.toFixed(2)})">${cells}</g>`;
  y += 7 * (cs + gap) + 22;

  // Weekday rhythm; the busiest day is solid.
  const wd = act.weekday, best = wd.indexOf(Math.max(...wd)), peak = Math.max(...wd, 1);
  const bgap = 8, bw = (w - P * 2 - bgap * 6) / 7, bh = h - 20 - 22 - y;
  wd.forEach((v, i) => {
    const hh = Math.max(4, (v / peak) * bh), x = P + i * (bw + bgap);
    b += k.at(rect(x, y + bh - hh, bw, hh, { r: Math.min(RADIUS.chip, bw / 2), fill: PAL.ink, opacity: i === best ? 1 : 0.22 }), "grow", 0.9 + i * 0.05);
    b += text(x + bw / 2, y + bh + 16, DAYS[i], { f: "mono", size: 9.5, fill: i === best ? C.fg : C.sub, anchor: "middle" });
  });

  const decor =
    k.ornament(k.deco.blob(w - 30, h - 60, 110, "#FFFFFF", 0.55), "fade", 0) +
    k.ornament(k.deco.wave(w - 170, 28, 150, 7, PAL.ink, 5, 3, 0.16), "fade", 0.3) +
    k.deco.grain(w, h, 0.06);

  return { w, h, bg: C.bg, body: b, decor, title: `${act.longestStreak}-day longest streak in the last 12 months. ${label}.` };
}

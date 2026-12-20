// WakaTime all-time: hours in the editor plus top languages, editors and operating systems.
import { createCtx, PAL, PAD, text, eyebrow, rect, fmt } from "../svg.mjs";
import { fitSize, ellipsize, wrapLines } from "../fonts.mjs";

const C = { bg: PAL.orange, fg: PAL.ink, sub: "#3A1408" };
export const PAIR_H = 420; // shared with the history card beside it

export function draw(data, w) {
  const h = PAIR_H, P = PAD;
  const k = createCtx("waka");
  const wk = data.wakatime;
  const n = fmt(wk.hours);
  let b = k.enter(eyebrow(P, P + 14, `WakaTime · ${wk.since || "all time"}`, { fill: C.sub }));
  const size = fitSize(n, "display", 120, w - P * 2 - 40);
  b += k.enter(k.odometer(P - 5, P + 126, n, { size, fill: C.fg, delay: 0.25 }));
  b += k.enter(text(P, P + 158, "hours in the editor", { f: "display", size: 26, fill: C.fg }));
  if (wk.dailyAverage) b += k.enter(text(P, P + 182, `${wk.dailyAverage} a day on average`, { f: "mono", size: 12, fill: C.sub }));

  // A 3x3 grid of bars on a translucent panel: three columns, three slots each. Slots without data
  // stay as faint placeholders so the grid keeps its shape whatever WakaTime returns.
  const groups = [["Languages", wk.languages], ["Editors", wk.editors], ["OS", wk.os]];
  const hasData = groups.some(([, rows]) => rows?.length);
  const inset = 20, top = P + 212, pw = w - inset * 2, ph = h - inset - top;
  const pad = 16, gap = 14, colW = (pw - pad * 2 - gap * 2) / 3;
  let panel = rect(0, 0, pw, ph, { fill: PAL.ink, opacity: 0.1 });
  if (!hasData) {
    // Empty state until WakaTime has tracked time (or while the breakdown is private).
    panel += eyebrow(pad, 28, "Languages · Editors · OS", { fill: C.sub, size: 9.5 });
    wrapLines("Shows up here once WakaTime has tracked some coding time.", "semibold", 14, pw - pad * 2, 2)
      .forEach((line, i) => (panel += text(pad, 62 + i * 20, line, { f: "semibold", size: 14, fill: C.fg })));
  }
  // Vertical rhythm: label, then three rows evenly spaced so the space above and below matches.
  const labelY = 26, rowsTop = 34, pitch = 40;
  if (hasData) groups.forEach(([name, rows = []], gi) => {
    const x0 = pad + gi * (colW + gap);
    panel += eyebrow(x0, labelY, name, { fill: C.sub, size: 9.5 });
    for (let i = 0; i < 3; i++) {
      const y = rowsTop + i * pitch, r = rows[i];
      panel += rect(x0, y + 23, colW, 6, { r: "pill", fill: PAL.ink, opacity: 0.12 });
      if (!r) {
        panel += text(x0, y + 16, "—", { f: "semibold", size: 12, fill: C.fg, opacity: 0.3 });
        continue;
      }
      panel += text(x0, y + 16, ellipsize(r.name, "semibold", 12, colW - 34), { f: "semibold", size: 12, fill: C.fg });
      panel += text(x0 + colW, y + 16, `${r.pct}%`, { f: "mono", size: 10, fill: C.sub, anchor: "end" });
      panel += k.at(rect(x0, y + 23, Math.max(6, (colW * r.pct) / 100), 6, { r: "pill", fill: PAL.ink }), "sweep", 0.6 + gi * 0.15 + i * 0.06);
    }
  });
  b += k.enter(panel, "rise", inset, top);

  const decor =
    k.ornament(k.deco.blob(w - 50, 80, 110, PAL.pink, 0.75), "fade", 0) +
    k.ornament(k.deco.corner(w, 0, 120, PAL.paper), "slide", 0.2) +
    k.ornament(k.deco.rings(w - 60, 150, 26, PAL.ink, 3, 12, 1.5, 0.25), "spin", 0.4, true) +
    k.deco.grain(w, h);

  return { w, h, bg: C.bg, body: b, decor, title: `${n} hours of coding tracked on WakaTime` };
}

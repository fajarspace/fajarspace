// SVG building blocks: palette, text, shapes, motion, and the card wrapper.
// Output is deterministic (no timestamps, no randomness) and self-contained (fonts inlined, no external URLs),
// so it renders the same inside GitHub's <img> sandbox. Motion is CSS-only and plays once.
import { family, tracking, measure, fontFaceCss } from "./fonts.mjs";

export const PAL = {
  ink: "#121212",
  paper: "#F4F1EA",
  blue: "#4100F5",
  lime: "#CDF564",
  pink: "#F573A0",
  orange: "#FF6B3D",
  violet: "#6D3BFF",
  lavender: "#C9B8FF",
  teal: "#2DD4BF",
};

// Layout: every SVG sits on a 900-unit README row and carries a transparent gutter,
// so two images side by side (or stacked) meet with a 2·GUTTER gap without any HTML spacing.
export const GUTTER = 8;
export const ROW = 900;
export const widthFor = (slot) => (slot === "full" ? ROW : ROW / 2) - GUTTER * 2;
export const RADIUS = { card: 36, tile: 16, chip: 6 };
export const PAD = 28;

export const r2 = (v) => Math.round(v * 100) / 100;
export const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const fmt = (n) => Number(n).toLocaleString("en-US");

// ---------- text
export function text(x, y, str, { f = "regular", size = 14, fill, anchor = "start", opacity = 1 } = {}) {
  const attrs = [
    `x="${r2(x)}"`, `y="${r2(y)}"`,
    `font-family="${family(f)}"`, `font-size="${size}"`,
    `letter-spacing="${r2(tracking(f) * size)}"`, `fill="${fill}"`,
  ];
  if (anchor !== "start") attrs.push(`text-anchor="${anchor}"`);
  if (opacity !== 1) attrs.push(`fill-opacity="${opacity}"`);
  return `<text ${attrs.join(" ")}>${esc(str)}</text>`;
}

// Small uppercase monospace label.
export const eyebrow = (x, y, str, opts = {}) => text(x, y, String(str).toUpperCase(), { f: "mono", size: 11, ...opts });

// ---------- shapes
export function rect(x, y, w, h, { r = RADIUS.tile, fill = "none", opacity, stroke } = {}) {
  const rr = r === "pill" ? h / 2 : Math.min(r, w / 2, h / 2);
  return `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(Math.max(0, w))}" height="${r2(Math.max(0, h))}" rx="${r2(rr)}" fill="${fill}"${
    opacity != null ? ` fill-opacity="${r2(opacity)}"` : ""}${stroke ? ` stroke="${stroke}"` : ""}/>`;
}

// Per-card context: unique ids and a running entrance stagger.
export function createCtx(key) {
  let n = 0, step = 0;
  const uid = (p) => `${key}-${p}${++n}`;

  // Wrap content in a staggered entrance animation, optionally translated.
  const enter = (content, kind = "rise", x = 0, y = 0, delay) => {
    const d = delay ?? step++ * 0.06;
    const g = `<g class="${kind}" style="animation-delay:${d.toFixed(2)}s">${content}</g>`;
    return x || y ? `<g transform="translate(${r2(x)} ${r2(y)})">${g}</g>` : g;
  };
  const at = (content, kind, delay) => `<g class="${kind}" style="animation-delay:${delay.toFixed(2)}s">${content}</g>`;

  // Odometer: each digit is a 0–9 column clipped to one line and rolled to its value.
  // Without animation the columns rest at their final position, so the static image is correct.
  const odometer = (x, y, str, { f = "display", size, fill, delay = 0.2, anchor = "start" }) => {
    const s = String(str);
    const total = measure(s, f, size);
    let cx = anchor === "end" ? x - total : anchor === "middle" ? x - total / 2 : x;
    const pitch = size * 1.15;
    const ls = tracking(f) * size;
    const cid = uid("odo");
    let out = `<clipPath id="${cid}"><rect x="${r2(cx - size * 0.1)}" y="${r2(y - size * 0.86)}" width="${r2(total + size * 0.2)}" height="${r2(size * 1.06)}"/></clipPath><g clip-path="url(#${cid})">`;
    let i = 0;
    for (const ch of s) {
      const cw = measure(ch, f, size) + ls;
      if (/\d/.test(ch)) {
        const d = Number(ch);
        let col = "";
        for (let k = 0; k <= 9; k++) col += text(cx + (cw - ls) / 2, y + (k - d) * pitch, k, { f, size, fill, anchor: "middle" });
        out += `<g class="roll" style="--from:${r2(d * pitch)}px;animation-delay:${(delay + i++ * 0.07).toFixed(2)}s">${col}</g>`;
      } else {
        out += text(cx, y, ch, { f, size, fill });
      }
      cx += cw;
    }
    return `${out}</g>`;
  };

  // Progress ring from 12 o'clock to pct (0..1).
  const ring = (cx, cy, r, pct, { color, track, sw = 10, delay = 0.4 }) => {
    const p = r2(Math.max(0, Math.min(1, pct)));
    return `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r}" fill="none" stroke="${track}" stroke-width="${sw}"/>` +
      `<g transform="rotate(-90 ${r2(cx)} ${r2(cy)})"><circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" pathLength="1" stroke-dasharray="${p} 1" class="ring" style="--p:${p};animation-delay:${delay.toFixed(2)}s"/></g>`;
  };

  // Decorative shapes.
  const deco = {
    blob(cx, cy, r, color, o = 0.6) {
      const id = uid("blur");
      return `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${r2(r * 0.45)}"/></filter>` +
        `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}" fill="${color}" fill-opacity="${o}" filter="url(#${id})"/>`;
    },
    disc: (cx, cy, r, color) => `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}" fill="${color}"/>`,
    rings(cx, cy, r, color, count, gap, sw = 1.5, o = 0.3) {
      let s = "";
      for (let i = 0; i < count; i++) s += `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r + i * gap)}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-opacity="${o}"/>`;
      return s;
    },
    // Four-point star.
    sparkle(cx, cy, r, color) {
      const k = r * 0.18;
      const pt = (dx, dy) => `${r2(cx + dx)} ${r2(cy + dy)}`;
      return `<path d="M${pt(0, -r)}Q${pt(k, -k)} ${pt(r, 0)}Q${pt(k, k)} ${pt(0, r)}Q${pt(-k, k)} ${pt(-r, 0)}Q${pt(-k, -k)} ${pt(0, -r)}Z" fill="${color}"/>`;
    },
    asterisk(cx, cy, r, color, spokes = 6, sw = 5) {
      let d = "";
      for (let i = 0; i < spokes; i++) {
        const a = (i * Math.PI) / spokes, dx = r * Math.cos(a), dy = r * Math.sin(a);
        d += `M${r2(cx - dx)} ${r2(cy - dy)}L${r2(cx + dx)} ${r2(cy + dy)}`;
      }
      return `<path d="${d}" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/>`;
    },
    wave(x, y, w, amp, color, waves = 5, sw = 5, o = 1) {
      const half = w / (waves * 2);
      let d = `M${r2(x)} ${r2(y)}`;
      for (let i = 0; i < waves * 2; i++) d += `q${r2(half / 2)} ${r2(i % 2 ? amp : -amp)} ${r2(half)} 0`;
      return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-opacity="${o}"/>`;
    },
    dots(x, y, cols, rows, gap, color, r = 2, o = 0.45) {
      let d = "";
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) d += `M${r2(x + i * gap)} ${r2(y + j * gap)}h0`;
      return `<path d="${d}" stroke="${color}" stroke-width="${r * 2}" stroke-linecap="round" stroke-opacity="${o}"/>`;
    },
    capsule(cx, cy, w, h, angle, color) {
      return `<g transform="rotate(${angle} ${r2(cx)} ${r2(cy)})">${rect(cx - w / 2, cy - h / 2, w, h, { r: "pill", fill: color })}</g>`;
    },
    // Disc centred on a corner point (only the inside quarter shows after clipping).
    corner: (cx, cy, r, color) => `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}" fill="${color}"/>`,
    grain(w, h, o = 0.07) {
      const id = uid("grain");
      return `<filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.2 -0.25"/></filter>` +
        `<rect width="${w}" height="${h}" filter="url(#${id})" opacity="${o}"/>`;
    },
  };

  // A decorative shape with an entrance and, optionally, a slow idle float.
  const ornament = (content, kind, delay, float = false) =>
    at(float ? `<g class="float" style="animation-delay:${(delay + 1).toFixed(2)}s">${content}</g>` : content, kind, delay);

  return { uid, enter, at, odometer, ring, deco, ornament };
}

const MOTION = `
.rise{animation:rise .7s cubic-bezier(.2,.8,.2,1) both}
.fade{animation:fade .8s ease-out both}
.pop{transform-box:fill-box;transform-origin:center;animation:pop .7s cubic-bezier(.3,1.35,.5,1) both}
.spin{transform-box:fill-box;transform-origin:center;animation:spin .9s cubic-bezier(.2,.8,.2,1) both}
.slide{animation:slide .9s cubic-bezier(.2,.8,.2,1) both}
.grow{transform-box:fill-box;transform-origin:bottom;animation:grow .75s cubic-bezier(.2,.8,.2,1) both}
.sweep{transform-box:fill-box;transform-origin:left;animation:sweep .9s cubic-bezier(.2,.8,.2,1) both}
.roll{animation:roll .9s cubic-bezier(.16,1,.3,1) both}
.draw{animation:draw 1s cubic-bezier(.45,0,.2,1) both}
.ring{animation:ring .9s cubic-bezier(.2,.8,.2,1) both}
.float{animation:float 7s ease-in-out infinite alternate}
@keyframes rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes pop{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:none}}
@keyframes spin{from{opacity:0;transform:rotate(-40deg) scale(.6)}to{opacity:1;transform:none}}
@keyframes slide{from{opacity:0;transform:translate(24px,-16px)}to{opacity:1;transform:none}}
@keyframes grow{from{transform:scaleY(0)}to{transform:none}}
@keyframes sweep{from{transform:scaleX(0)}to{transform:none}}
@keyframes roll{from{transform:translateY(var(--from))}to{transform:none}}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes ring{from{stroke-dashoffset:var(--p)}to{stroke-dashoffset:0}}
@keyframes float{from{transform:translate(0,0)}to{transform:translate(6px,-8px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

// Full SVG document for one card: rounded background, clipped decoration layer, then content.
export async function renderCard({ key, w, h, bg, body, decor = "", title }) {
  const W = w + GUTTER * 2, H = h + GUTTER * 2;
  const families = new Set([...body.matchAll(/font-family="([^"]+)"/g)].map((m) => m[1]));
  const chars = unescape([...body.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]).join(""));
  const faces = await fontFaceCss(chars, families);
  const clip = `${key}-card`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${faces}${MOTION}</style>
<defs><clipPath id="${clip}"><rect width="${w}" height="${h}" rx="${RADIUS.card}"/></clipPath></defs>
<g transform="translate(${GUTTER} ${GUTTER})">
<rect width="${w}" height="${h}" rx="${RADIUS.card}" fill="${bg}"/>
<g clip-path="url(#${clip})">${decor}</g>
${body}
</g>
</svg>
`;
}

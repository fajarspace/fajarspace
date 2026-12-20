// Pure calculations on the collected snapshot.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function activity(days) {
  const monthly = new Map(); // "YYYY-MM" -> contributions, in date order
  const weekday = Array(7).fill(0);
  let active = 0, longest = 0, run = 0;
  for (const d of days) {
    const m = d.date.slice(0, 7);
    monthly.set(m, (monthly.get(m) || 0) + d.contributionCount);
    weekday[d.weekday] += d.contributionCount;
    if (d.contributionCount > 0) {
      active++;
      longest = Math.max(longest, ++run);
    } else run = 0;
  }
  return { months: [...monthly.entries()].slice(-12), weekday, activeDays: active, totalDays: days.length, longestStreak: longest };
}

// Language shares weighted by `weight` (commits), split per repo by byte size.
// Whole percentages that always add up to 100 (largest remainder).
export function languageShares(weighted, { top = 6, exclude = [] } = {}) {
  const skip = new Set(exclude.map((s) => s.toLowerCase()));
  const totals = new Map();
  for (const { weight, edges } of weighted) {
    const kept = edges.filter((e) => !skip.has(e.name.toLowerCase()));
    const sum = kept.reduce((a, e) => a + e.size, 0);
    if (!sum || !weight) continue;
    for (const e of kept) totals.set(e.name, (totals.get(e.name) || 0) + (weight * e.size) / sum);
  }
  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, top);
  const sum = ranked.reduce((a, [, v]) => a + v, 0);
  if (!sum) return [];
  const exact = ranked.map(([, v]) => (v / sum) * 100);
  const pct = exact.map(Math.floor);
  let left = 100 - pct.reduce((a, b) => a + b, 0);
  exact.map((v, i) => [v - pct[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left-- > 0) pct[i]++; });
  return ranked.map(([name], i) => ({ name, pct: pct[i] })).filter((l) => l.pct > 0);
}

// A one-line "coding personality", from the first rule that matches.
export function persona(act, languages) {
  const total = act.weekday.reduce((a, b) => a + b, 0) || 1;
  const weekend = (act.weekday[0] + act.weekday[6]) / total;
  const peak = act.months.reduce((a, m) => (m[1] > a[1] ? m : a), ["", 0]);
  const peakShare = peak[1] / total;
  if (act.activeDays >= 290) return { label: "Always Shipping", why: `active on ${act.activeDays} of the last ${act.totalDays} days` };
  if (weekend >= 0.35) return { label: "Weekend Warrior", why: `${Math.round(weekend * 100)}% of contributions land on weekends` };
  if (act.longestStreak >= 30) return { label: "The Marathoner", why: `${act.longestStreak} days in a row at best` };
  if (peakShare >= 0.3 && peak[0]) return { label: "Sprint Mode", why: `${Math.round(peakShare * 100)}% of the year landed in ${MONTHS[Number(peak[0].slice(5, 7)) - 1]}` };
  if (languages.length >= 5 && languages[0].pct < 45) return { label: "The Polyglot", why: `${languages.length} languages, none above 45%` };
  return { label: "Steady Builder", why: `active on ${act.activeDays} of the last ${act.totalDays} days` };
}

export function derive(snap, config) {
  const act = activity(snap.github.recent.days);
  let languages = languageShares(snap.github.commitLanguages, config.languages);
  if (!languages.length) languages = languageShares(snap.github.repoLanguages, config.languages);
  return { ...snap, activity: act, languages, persona: persona(act, languages) };
}

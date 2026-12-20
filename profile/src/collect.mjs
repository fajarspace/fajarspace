// Live data: GitHub GraphQL (contributions, stars, followers, languages) and WakaTime all-time stats.
const DAY = 86_400_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function request(url, init = {}, retries = 3) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
      if ((res.status >= 500 || res.status === 429) && attempt < retries) {
        await sleep(1000 * 2 ** attempt);
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < retries) await sleep(1000 * 2 ** attempt);
    }
  }
  throw lastError;
}

async function gql(token, query, variables) {
  const res = await request("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-cards" },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub GraphQL HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(`GitHub GraphQL: ${json.errors.map((e) => e.message).join("; ").slice(0, 300)}`);
  return json.data;
}

const Q_USER = `query($login:String!){user(login:$login){createdAt followers{totalCount}}}`;

const Q_YEAR = `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){
  totalCommitContributions totalPullRequestContributions totalPullRequestReviewContributions
  totalIssueContributions restrictedContributionsCount contributionCalendar{totalContributions}}}}`;

const Q_RECENT = `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){
  contributionCalendar{totalContributions weeks{contributionDays{date contributionCount weekday}}}
  commitContributionsByRepository(maxRepositories:100){contributions{totalCount}
    repository{languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}}}}`;

const Q_REPOS = `query($login:String!,$cursor:String){user(login:$login){repositories(first:100,after:$cursor,ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false){
  pageInfo{hasNextPage endCursor}
  nodes{stargazerCount languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}}}`;

// Only counts and language names are kept; repository names never leave this function.
export async function collectGithub(login, token, now = new Date()) {
  const user = (await gql(token, Q_USER, { login })).user;
  if (!user) throw new Error(`GitHub user ${login} not found`);
  const created = new Date(user.createdAt);

  // One query per calendar year (the API caps a window at one year); the sum is the all-time total.
  const yearly = [];
  const allTime = { contributions: 0, commits: 0, prs: 0, reviews: 0, issues: 0 };
  for (let y = created.getUTCFullYear(); y <= now.getUTCFullYear(); y++) {
    const from = new Date(Math.max(Date.UTC(y, 0, 1), created.getTime()));
    const to = new Date(Math.min(Date.UTC(y, 11, 31, 23, 59, 59), now.getTime()));
    const cc = (await gql(token, Q_YEAR, { login, from: from.toISOString(), to: to.toISOString() })).user.contributionsCollection;
    const total = cc.contributionCalendar.totalContributions;
    yearly.push({ year: y, count: total });
    allTime.contributions += total;
    // Private contributions the token cannot see arrive as one "restricted" number; count them as commits.
    allTime.commits += cc.totalCommitContributions + cc.restrictedContributionsCount;
    allTime.prs += cc.totalPullRequestContributions;
    allTime.reviews += cc.totalPullRequestReviewContributions;
    allTime.issues += cc.totalIssueContributions;
  }

  const recentCC = (await gql(token, Q_RECENT, {
    login, from: new Date(now.getTime() - 365 * DAY).toISOString(), to: now.toISOString(),
  })).user.contributionsCollection;
  const days = recentCC.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
  const commitLanguages = recentCC.commitContributionsByRepository.map((r) => ({
    weight: r.contributions.totalCount,
    edges: r.repository.languages.edges.map((e) => ({ name: e.node.name, size: e.size })),
  }));

  let stars = 0, cursor = null;
  const repoLanguages = [];
  do {
    const page = (await gql(token, Q_REPOS, { login, cursor })).user.repositories;
    for (const r of page.nodes) {
      stars += r.stargazerCount;
      repoLanguages.push({ weight: 1, edges: r.languages.edges.map((e) => ({ name: e.node.name, size: e.size })) });
    }
    cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (cursor);

  return {
    createdAt: user.createdAt,
    followers: user.followers.totalCount,
    stars,
    allTime,
    yearly,
    recent: { contributions: recentCC.contributionCalendar.totalContributions, days },
    commitLanguages,
    repoLanguages,
  };
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const WAKA = "https://wakatime.com/api/v1/users";
const sinceText = (iso) => {
  const s = new Date(iso);
  return `since ${MON[s.getUTCMonth()]} ${s.getUTCDate()} ${s.getUTCFullYear()}`;
};

async function waka(url, headers) {
  const res = await request(url, { headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`WakaTime HTTP ${res.status}${body.error ? `: ${body.error}` : ""}`);
  return body.data || {};
}

// WakaTime stats for the WakaTime card.
// With a token (an OAuth token "waka_tok_…" from wakatime.com/oauth, or a legacy API key): the token owner's
// all-time stats. Without one: the public profile of `user` (username or user id), in the range that profile
// shows publicly; languages/editors/OS appear only if the profile makes them public.
export async function collectWakatime(user, token) {
  const headers = { "User-Agent": "profile-cards" };
  let d;
  if (token) {
    headers.Authorization = token.startsWith("waka_tok_") ? `Bearer ${token}` : `Basic ${Buffer.from(token).toString("base64")}`;
    const [stats, total, today] = await Promise.all([
      waka(`${WAKA}/current/stats/all_time`, headers).catch(() => ({})), // OAuth tokens only; may still be computing
      waka(`${WAKA}/current/all_time_since_today`, headers),
      waka(`${WAKA}/current/status_bar/today`, headers).catch(() => ({})),
    ]);
    // WakaTime folds a day into its all-time totals only after the day is over, so today's live time is added on top.
    const pick = (key) => (stats[key]?.length ? stats[key] : today[key]);
    const start = total.range?.start_date ? `${total.range.start_date}T00:00:00Z` : total.range?.start;
    d = {
      total_seconds: Math.max(stats.total_seconds || 0, total.total_seconds || 0) + (today.grand_total?.total_seconds || 0),
      human_readable_daily_average: stats.total_seconds > 0 ? stats.human_readable_daily_average || null : null,
      human_readable_range: stats.human_readable_range || (start ? sinceText(start) : null),
      languages: pick("languages"),
      editors: pick("editors"),
      operating_systems: pick("operating_systems"),
    };
  } else {
    d = await waka(`${WAKA}/@${encodeURIComponent(user)}/stats`, headers);
  }
  if (d.total_seconds == null) throw new Error("WakaTime returned no stats");

  const top = (list, n) => (list || []).map((x) => ({ name: x.name, pct: Math.round(x.percent) })).filter((x) => x.pct > 0).slice(0, n);
  const range = d.human_readable_range || "";
  const hours = d.total_seconds / 3600;
  return {
    // Whole hours, but keep one decimal while the total is small so early time doesn't read as 0.
    hours: hours >= 10 ? Math.round(hours) : Math.round(hours * 10) / 10,
    dailyAverage: d.total_seconds > 0 ? d.human_readable_daily_average || null : null,
    since: /^since /i.test(range) ? range : range ? range.toLowerCase() : d.start ? sinceText(d.start) : null,
    languages: top(d.languages, 3),
    editors: top(d.editors, 3),
    os: top(d.operating_systems, 3),
  };
}

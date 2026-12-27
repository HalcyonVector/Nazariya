"use strict";
// Shared by the front page, story pages and outlet dossiers. All outside text goes through esc().

const INK = "#1d1d1b",
  PAPER = "#f3eddf",
  HAIR = "#cfc6b2",
  MUTE = "#78736a";
const PINK = "#ff48b0",
  BLUE = "#0078bf",
  GREEN = "#00a95c",
  YELLOW = "#ffe800",
  ORANGE = "#ff6c2f";
const GC = {
  "English national": BLUE,
  "English regional": PINK,
  Hindi: GREEN,
  "Regional language": ORANGE,
};
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const pct = (x, d = 0) => (100 * x).toFixed(d) + "%";
const stories = (n) => `${n} ${n === 1 ? "story" : "stories"}`;
const outlets = (n) => `${n} outlet${n === 1 ? "" : "s"}`;
const fmtX = (r) => (r == null ? "n/a" : r < 1 ? r.toFixed(2) + "x" : r.toFixed(1) + "x");
const hours = (d) =>
  d == null ? "not yet" : d * 24 < 48 ? Math.round(d * 24) + " h" : d.toFixed(1) + " days";
const ago = (iso) => {
  const m = (Date.now() - new Date(iso)) / 60000;
  return m < 90
    ? Math.round(m) + " min ago"
    : m < 2880
      ? Math.round(m / 60) + " h ago"
      : Math.round(m / 1440) + " days ago";
};
const when = (iso) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
const pendingHTML = (msg) =>
  `<div class="pending"><b>Collecting data</b>${esc(msg || "Not enough events yet.")}</div>`;
const pending = (el, m, what) => {
  if (el) el.innerHTML = pendingHTML(m?.reason || what);
};
const hed = (id, html) => {
  const el = $(id);
  if (el && html) el.innerHTML = html;
};
const legendGroups = () =>
  Object.entries(GC)
    .map(([g, c]) => `<span><i class="dot" style="background:${c}"></i>${g}</span>`)
    .join("");
const LANG_NAMES = {
  en: "English",
  hi: "Hindi",
  ta: "Tamil",
  bn: "Bengali",
  mr: "Marathi",
  ml: "Malayalam",
  te: "Telugu",
  kn: "Kannada",
};
const langName = (l) => LANG_NAMES[l] || l;
const storyHref = (id) => `story.html?id=${encodeURIComponent(id)}`;
const outletHref = (id) => `outlet.html?id=${encodeURIComponent(id)}`;
// only http(s) links from feeds are ever rendered as links
const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : null);
const extLink = (u, text) =>
  safeUrl(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${text}</a>` : text;
const getJSON = (path) =>
  fetch(path, { cache: "no-store" }).then((r) => {
    if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
    return r.json();
  });

function diffWords(a, b) {
  const x = a.split(/\s+/),
    y = b.split(/\s+/);
  const n = x.length,
    m = y.length,
    L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  let i = 0,
    j = 0;
  while (i < n && j < m) {
    if (x[i] === y[j]) {
      out.push(esc(x[i]));
      i++;
      j++;
    } else if (L[i + 1][j] >= L[i][j + 1]) out.push(`<del>${esc(x[i++])}</del>`);
    else out.push(`<ins>${esc(y[j++])}</ins>`);
  }
  while (i < n) out.push(`<del>${esc(x[i++])}</del>`);
  while (j < m) out.push(`<ins>${esc(y[j++])}</ins>`);
  return out.join(" ");
}

const FOOTER = `<footer class="colophon compact">
  <p>Nazariya models how India's newsrooms cover the same events. It measures coverage, not truth or intent, and every estimate carries uncertainty. Data: <a href="health.html" target="_blank" rel="noopener">50 outlet feeds</a>, <a href="https://pib.gov.in" target="_blank" rel="noopener">PIB</a> press releases, <a href="https://www.wikidata.org" target="_blank" rel="noopener">Wikidata</a> names, owners from <a href="https://en.wikipedia.org" target="_blank" rel="noopener">Wikipedia</a> and populations from the <a href="https://censusindia.gov.in" target="_blank" rel="noopener">Census of India 2011</a>. <a href="methods.html" target="_blank" rel="noopener">Methods and references</a>.</p>
  <div class="bottom">
    <span>Built by <b>Sagnik</b></span><i>&#10022;</i>
    <a href="https://github.com/HalcyonVector" target="_blank" rel="noopener">GitHub @HalcyonVector</a><i>&#10022;</i>
    <a href="https://github.com/HalcyonVector/Nazariya" target="_blank" rel="noopener">Repository</a><i>&#10022;</i>
    <a href="https://github.com/HalcyonVector/Nazariya/blob/main/LICENSE" target="_blank" rel="noopener">License</a>
  </div>
</footer>`;

// the main navigation, on every page; an archived issue stays open while moving between its pages
const ISSUE = (/^\d{4}-W\d{2}$/.exec(new URLSearchParams(location.search).get("issue") || "") || [
  null,
])[0];
const PAGE_OF = {
  first: "newsrooms",
  wire: "newsrooms",
  copy: "newsrooms",
  edits: "newsrooms",
  clock: "newsrooms",
  agenda: "newsrooms",
  named: "newsrooms",
  owners: "newsrooms",
  directory: "newsrooms",
  select: "stories",
  bridges: "stories",
  breakout: "stories",
  releases: "stories",
  translation: "stories",
  all: "stories",
};
const pageHref = (p) => (p ? p + ".html" : "./") + (ISSUE ? `?issue=${ISSUE}` : "");
const sectionHref = (id) => pageHref(PAGE_OF[id]) + "#" + id;
const navHTML = () => {
  const here = location.pathname
    .split("/")
    .pop()
    .replace(/(index)?\.html$/, "");
  return [
    ["", "Front page"],
    ["newsrooms", "Newsrooms"],
    ["stories", "Stories"],
    ["compare", "Head to head"],
    ["methods", "Methods"],
  ]
    .map(
      ([p, l]) =>
        `<a href="${p === "compare" || p === "methods" ? p + ".html" : pageHref(p)}"${p === here ? ' class="on" aria-current="page"' : ""}>${l}</a>`,
    )
    .join("");
};

// the masthead and footer shared by the inside pages
function shell(kicker) {
  document.body.insertAdjacentHTML(
    "afterbegin",
    `<div class="paper" id="paper">
    <header class="mast small">
      <div class="edition"><a href="./">&larr; Front page</a><span class="ed-mid">${esc(kicker)}</span><a href="health.html" target="_blank" rel="noopener">Sources and feed status</a></div>
      <a class="nameplate-link" href="./"><h1 class="nameplate"><span>Nazariya</span></h1></a>
      <nav class="sections">${navHTML()}</nav>
    </header>
    <main class="inside" id="inside"><p class="dek">Loading</p></main>
    ${FOOTER}</div>`,
  );
}

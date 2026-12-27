"use strict";
// One person, party or state: stories per day, outlets that cover it most and least, who it appears
// with, and its biggest stories.

shell("In the news");
const qid = new URLSearchParams(location.search).get("id") || "";
const TYPE = {
  person: "Person",
  party: "Party",
  state: "State or territory",
  foreign_person: "Person",
};

if (!/^Q\d+$/.test(qid)) {
  $("inside").innerHTML = pendingHTML("No name chosen. Pick one from the front page.");
} else {
  Promise.all([
    getJSON(`data/entities/${qid}.json`),
    getJSON("data/entities/index.json").catch(() => []),
  ])
    .then(([E, idx]) => render(E, new Set(idx.map((x) => x.qid))))
    .catch(() => {
      $("inside").innerHTML =
        `<div class="pending"><b>Not in this month's files</b>Files are kept for the 80 most-covered people, parties and states. <a href="./#people">See who is in the news</a></div>`;
    });
}

function render(E, known) {
  document.title = `${E.name} · Nazariya`;
  const week = E.series.slice(-7).reduce((s, d) => s + d.stories, 0),
    prev = E.series.slice(-14, -7).reduce((s, d) => s + d.stories, 0);
  $("inside").innerHTML = `
    <div class="story-head">
      <div class="kicker k-green">${esc(TYPE[E.type] || E.type)} &middot; in the news</div>
      <h2 class="hed big-hed">${esc(E.name)}${E.name_hi ? ` <span class="hi-name">${esc(E.name_hi)}</span>` : ""}</h2>
      ${E.description ? `<p class="dek">${esc(E.description)}</p>` : ""}
      <div class="statline left"><span><b>${E.stories.toLocaleString()}</b>stories in four weeks</span><span><b>${week}</b>this week</span><span><b>${prev}</b>the week before</span></div>
      <p class="small muted">Stories three or more newsrooms covered whose headlines name ${E.type === "state" ? "it, or whose articles name it anywhere" : "them"}.</p>
    </div>
    <h3 class="sub">Stories per day</h3>
    <div class="halftone-box"><svg id="days" viewBox="0 0 760 190"></svg><div class="legend"><span><i class="dot" style="background:${PINK}"></i>last 7 days</span><span><i class="dot" style="background:${YELLOW}"></i>weekend</span></div></div>
    <div class="dossier">
      <section><h3 class="sub">Covered most by</h3><p class="small muted">Share of each outlet's stories naming ${E.type === "state" ? "it" : "them"}, against all outlets.</p><div id="most"></div></section>
      <section><h3 class="sub">Covered least by</h3><p class="small muted">Outlets with 30 or more stories in the window.</p><div id="least"></div></section>
      <section><h3 class="sub">Named alongside</h3><div id="with" class="chips"></div></section>
      <section><h3 class="sub">Biggest stories</h3><div id="top"></div></section>
    </div>`;
  const firstDay = E.series.findIndex((d) => d.stories > 0);
  E.series = E.series.slice(Math.max(0, firstDay)); // no empty days before the data began
  const mx = Math.max(1, ...E.series.map((d) => d.stories));
  const step = 732 / Math.max(E.series.length, 1);
  $("days").innerHTML = E.series
    .map((d, i) => {
      const h = (d.stories / mx) * 150,
        x = 14 + i * step,
        wk = new Date(d.day).getDay(),
        recent = i >= E.series.length - 7;
      return (
        `<rect x="${x}" y="${165 - h}" width="${step * 0.76}" height="${Math.max(h, 1)}" fill="${recent ? PINK : wk === 0 || wk === 6 ? YELLOW : BLUE}" stroke="${INK}" stroke-width="1"><title>${d.day}: ${stories(d.stories)}</title></rect>` +
        (i % 7 === 0
          ? `<text x="${x + step * 0.38}" y="183" font-size="11" fill="${MUTE}" text-anchor="middle">${new Date(d.day).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</text>`
          : "")
      );
    })
    .join("");
  const bar = (r) =>
    `<div class="wrow"><a href="${outletHref(r.id)}">${esc(r.name)}</a><div class="bar"><i style="width:${Math.min(100, 40 * (r.ratio || 0))}%;background:${GC[r.group]}"></i></div><span class="own">${fmtX(r.ratio)}</span></div>`;
  $("most").innerHTML = E.most.map(bar).join("") || `<p class="small muted">Not enough data.</p>`;
  $("least").innerHTML = E.least.map(bar).join("") || `<p class="small muted">Not enough data.</p>`;
  $("with").innerHTML = E.with
    .map((w) =>
      known.has(w.qid)
        ? `<a class="chip" href="entity.html?id=${encodeURIComponent(w.qid)}">${esc(w.name)} <small>${w.stories}</small></a>`
        : `<span class="chip">${esc(w.name)} <small>${w.stories}</small></span>`,
    )
    .join("");
  $("top").innerHTML = E.top_stories
    .map(
      (s) =>
        `<div class="srow"><a class="st" href="${storyHref(s.id)}">${esc(s.title)}</a><span class="sm">${outlets(s.n_outlets)} &middot; ${ago(s.first_seen)}</span></div>`,
    )
    .join("");
}

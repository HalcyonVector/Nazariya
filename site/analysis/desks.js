"use strict";

function issues() {
  getJSON("data/editions/index.json")
    .then((rows) => {
      if (!rows.length) return;
      $("issues").innerHTML =
        `<h5>Past issues</h5>` +
        rows
          .map(
            (r) =>
              `<a class="issue" href="?issue=${encodeURIComponent(r.issue)}">No. ${r.number}<small>${esc(r.issue)}</small></a>`,
          )
          .join("");
    })
    .catch(() => {});
}

// ---------------------------------------------------------------- official business (PIB)
function releases() {
  const R = A.releases,
    el = $("pibbox");
  if (!R || !R.ready) return pending(el, R);
  hed(
    "hed-pib",
    `<em>${pct(1 - R.reported_share)}</em> of government announcements went unreported`,
  );
  const rows = R.ministries.filter((m) => m.releases >= 3);
  el.innerHTML =
    `<h5>Share reported, by ministry (3+ releases)</h5><div class="cols2">` +
    rows
      .map(
        (m) => `
    <div class="wrow" title="${m.releases} releases; 95% interval ${pct(m.lo)} to ${pct(m.hi)}; ${m.mean_outlets} outlets on average">
      <span>${esc(m.ministry)}</span><div class="bar"><i style="width:${100 * m.reported}%;background:${m.reported < 0.5 ? PINK : BLUE}"></i></div>
      <span class="own">${pct(m.reported)}</span></div>`,
      )
      .join("") +
    `</div>` +
    (R.unreported.length
      ? `<h5>Recent releases nobody ran</h5><div class="cols2">` +
        R.unreported
          .slice(0, 6)
          .map(
            (r) => `<div class="titem">
      <div class="t">${extLink(r.url, esc(r.title))}</div><div class="m">${esc(r.ministry)} &middot; ${ago(r.published_at)}</div></div>`,
          )
          .join("") +
        `</div>`
      : "");
  showAll(el.querySelector(".cols2"), [...el.querySelectorAll(".wrow")], 24, "ministries");
}

// ---------------------------------------------------------------- the newsroom clock
function clock() {
  const C = A.clock,
    el = $("clockbox");
  if (!C || !C.ready) return pending(el, C);
  hed("hed-clock", HEAD.clock());
  let h = `<table class="clock"><tr><th></th>${Array.from({ length: 24 }, (_, i) => `<th>${i % 3 === 0 ? i : ""}</th>`).join("")}<th>night</th></tr>`;
  for (const o of C.outlets) {
    const mx = Math.max(...o.hours);
    h +=
      `<tr><th class="r"><a href="${outletHref(o.id)}">${esc(o.name)}</a></th>` +
      o.hours
        .map((n, i) => {
          const t = mx ? n / mx : 0,
            night = i >= 22 || i < 6;
          return `<td title="${esc(o.name)}, ${i}:00 IST: ${stories(n)}" style="background:${night ? `rgba(0,120,191,${0.08 + 0.9 * t})` : `rgba(255,72,176,${0.06 + 0.9 * t})`}"></td>`;
        })
        .join("") +
      `<td class="nv">${pct(o.night)}</td></tr>`;
  }
  el.innerHTML =
    h +
    `</table><div class="legend"><span><i class="dot" style="background:${BLUE}"></i>10 pm to 6 am</span><span><i class="dot" style="background:${PINK}"></i>daytime</span><span>Darker: more of that outlet's stories</span></div>` +
    (C.partial.length || C.excluded.length
      ? `<p class="small muted">Not shown yet: ${[...C.partial, ...C.excluded].map(esc).join(", ")}. Their feeds have so far shown only part of the day, or dates without times.</p>`
      : "");
  // as many rows as the copy desk beside it is tall
  const beside = A.copying?.edges?.length || 0;
  showAll(
    el,
    [...el.querySelectorAll("tr")].slice(1),
    Math.max(16, Math.round(Math.min(beside, 21) * 2.7) - 6),
    "outlets",
  );
}

// ---------------------------------------------------------------- who owns the news
function ownership() {
  const O = A.ownership,
    el = $("ownbox");
  if (!O || !O.ready) return pending(el, O);
  const pairs = O.groups.flatMap((g) => g.pairs.map((p) => ({ ...p, group: g.group })));
  hed("hed-own", HEAD.owners());
  const mx = Math.max(...pairs.map((p) => p.similarity), 0.2);
  el.innerHTML =
    `<div class="cols2">` +
    pairs
      .sort((a, b) => b.similarity / b.baseline - a.similarity / a.baseline)
      .map(
        (p) => `
    <div class="dumb" title="overlap ${pct(p.similarity, 1)}; different-owner outlets in the same languages ${pct(p.baseline, 1)}">
      <span><a href="${outletHref(p.a)}">${esc(p.a_name)}</a> &amp; <a href="${outletHref(p.b)}">${esc(p.b_name)}</a><small>${esc(p.group)}</small></span>
      <div class="dtrack"><i class="base" style="left:${(100 * p.baseline) / mx}%"></i><i class="bar" style="left:${(100 * p.baseline) / mx}%;width:${(100 * Math.max(0, p.similarity - p.baseline)) / mx}%"></i><i class="pt" style="left:${(100 * p.similarity) / mx}%"></i></div>
      <b>${pct(p.similarity)}</b></div>`,
      )
      .join("") +
    `</div><div class="legend"><span><i class="dot" style="background:${PAPER}"></i>comparable different-owner outlets</span><span><i class="dot" style="background:${GREEN}"></i>the sister pair</span></div>`;
  $("ownmethod").textContent =
    `${O.outlets} outlets. Overlap: Jaccard index of stories covered by 3+ outlets. Test: owners shuffled within each language, ${O.permutations.toLocaleString()} times; p = ${O.p_value}.`;
}

// ---------------------------------------------------------------- breakout watch
function breakout() {
  const F = A.forecast,
    el = $("watch");
  if (!F || !F.ready) {
    pending(el, F);
    $("scorecard").remove();
    return;
  }
  const S = F.score;
  hed("hed-break", HEAD.breakout());
  el.innerHTML = F.watch.length
    ? F.watch
        .map(
          (w) => `
    <div class="item"><div>${w.page ? `<a class="t" href="${storyHref(w.event_id)}">${esc(w.title)}</a>` : `<span class="t">${esc(w.title)}</span>`}
      <div class="m">${w.n_outlets} outlet${w.n_outlets === 1 ? "" : "s"} so far &middot; first seen ${ago(w.first_seen)}</div></div>
      <div class="score" title="chance of reaching ${F.big} or more newsrooms"><b>${pct(w.p)}</b></div></div>`,
        )
        .join("")
    : pendingHTML("No story is between 2 and 12 hours old right now.");
  $("scorecard").innerHTML = `<div><h3>The model's record</h3>
    <p class="small muted">Fitted on the older 70% of ${F.trained_on.toLocaleString()} finished stories, scored on the newer 30%. Base rate ${pct(S.base_rate, 1)}.</p></div>
    <div class="kv"><div><small>Held-out stories</small><b>${S.test_stories.toLocaleString()}</b></div><div><small>Broke out</small><b>${S.test_breakouts}</b></div>
      <div><small>AUC</small><b>${S.auc ?? "n/a"}</b></div><div><small>Hit rate, top ${S.top_k}</small><b>${pct(S.hit_rate_top)}</b></div></div>
    <div><h5>Predicted vs what happened</h5>${S.calibration.map((c) => `<div class="nb"><span>said ${pct(c.predicted)}</span><span>${pct(c.observed)} did (${c.n})</span></div>`).join("")}</div>`;
}

// ---------------------------------------------------------------- stories that disappeared
function removed() {
  const R = A.removals,
    el = $("removed");
  if (!R || !R.ready) return pending(el, R);
  el.innerHTML =
    `<p class="small muted">${R.removed} of ${R.checked.toLocaleString()} re-checked articles were taken down.</p>` +
    (R.recent.length
      ? R.recent
          .slice(0, 10)
          .map(
            (
              r,
            ) => `<div class="edit"><div class="o"><a class="tag" href="${outletHref(r.outlet_id)}" style="background:${gcol(r.outlet_id)};color:#fff">${esc(r.outlet)}</a>
      ${r.published_at ? `published ${ago(r.published_at)}` : ""} &middot; HTTP ${r.status}</div><div class="h"><del>${esc(r.title)}</del></div></div>`,
          )
          .join("")
      : "") +
    (R.by_outlet.some((o) => o.removed)
      ? `<h5>Removed per 1,000 re-checked</h5>` +
        R.by_outlet
          .filter((o) => o.removed)
          .slice(0, 12)
          .map(
            (o) =>
              `<div class="nb" title="${o.removed} of ${o.checked}; 95% interval ${(1000 * o.lo).toFixed(1)} to ${(1000 * o.hi).toFixed(1)}"><a href="${outletHref(o.id)}">${esc(o.name)}</a><span>${(1000 * o.rate).toFixed(1)}</span></div>`,
          )
          .join("")
      : "");
}

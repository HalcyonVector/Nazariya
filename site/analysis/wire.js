"use strict";

// ---------------------------------------------------------------- wire desk
function wire() {
  const W = A.wire,
    el = $("wirebox");
  if (!W.ready) return pending(el, W);
  const worst = W.rows[W.rows.length - 1];
  hed("hed-wire", `${esc(worst.name)}: <em>${pct(1 - worst.own)}</em> agency or copied text`);
  const row = (r) => `
    <div class="wrow" title="${r.articles.toLocaleString()} articles with text; 95% interval ${pct(r.lo)} to ${pct(r.hi)}${
      Object.keys(r.sources).length
        ? "; copied from: " +
          Object.entries(r.sources)
            .map(([k, v]) => `${k} ${v}`)
            .join(", ")
        : ""
    }">
      <a href="${outletHref(r.id)}">${esc(r.name)}</a>
      <div class="bar"><i style="width:${100 * r.own}%;background:${GC[r.group]}"></i></div>
      <span class="own" style="${r.own < 0.5 ? `background:${PINK};padding:0 3px` : ""}">${pct(r.own)}</span></div>`;
  const rows = [...W.rows].reverse();
  el.innerHTML =
    `<div class="cols3">${rows.map(row).join("")}</div>` +
    `<div class="legend">${legendGroups()}</div>`;
}

// ---------------------------------------------------------------- copy desk
function copying() {
  const C = A.copying,
    el = $("copybox");
  if (!C.ready) return pending(el, null, "No uncredited outlet-to-outlet copying found yet.");
  hed("hed-copy", HEAD.copy());
  el.innerHTML =
    C.edges
      .slice(0, 21)
      .map(
        (e) => `
    <div class="crow"><a href="${outletHref(e.source)}"><i class="dot" style="background:${gcol(e.source)}"></i>${esc(nm(e.source))}</a><span class="arrow">&rarr;</span>
      <a href="${outletHref(e.target)}"><i class="dot" style="background:${gcol(e.target)}"></i>${esc(nm(e.target))}</a>
      <span class="n">${stories(e.n)}${e.share_of_target != null ? `, ${pct(e.share_of_target, 1)}` : ""}</span></div>`,
      )
      .join("") +
    `<p class="small muted">Read: the outlet on the right ran text first published by the one on the left. The percentage is the share of the right-hand outlet's articles.</p>`;
}

// ---------------------------------------------------------------- corrections
function edits() {
  const E = A.headline_edits;
  if (!E.ready) {
    pending(
      $("editlist"),
      null,
      "No changed headlines yet. The log starts with the scheduled runs.",
    );
    $("editrate").remove();
    return;
  }
  hed("hed-edits", `<em>${E.total.toLocaleString()}</em> headlines changed after publishing`);
  const kc = E.kinds || {};
  $("editlist").innerHTML = E.recent
    .slice(0, 12)
    .map(
      (e) => `
    <div class="edit"><div class="o"><a class="tag" href="${outletHref(e.outlet_id)}" style="background:${gcol(e.outlet_id)};color:#fff">${esc(e.outlet)}</a>
      <span class="kind k-${(e.kind || "").split(" ")[0]}">${esc(e.kind || "")}</span>${e.minutes_after != null ? ` changed within ${e.minutes_after < 120 ? e.minutes_after + " min" : Math.round(e.minutes_after / 60) + " h"} of publishing` : ""} &middot; ${extLink(e.url, "read the article")}</div>
      <div class="h">${diffWords(e.old, e.new)}</div></div>`,
    )
    .join("");
  $("editrate").innerHTML =
    `<h5 style="margin-top:4px">What changed</h5>` +
    ["numbers changed", "small correction", "added detail", "rewritten"]
      .map((k) => `<div class="nb"><span>${k}</span><span>${kc[k] || 0}</span></div>`)
      .join("") +
    `<p class="small muted">Live blogs and rolling update pages are left out: they change their headline by design.</p><h5>Per 1,000 articles</h5>` +
    E.by_outlet
      .slice(0, 15)
      .map(
        (r) =>
          `<div class="nb"><a href="${outletHref(r.id)}">${esc(r.name)}</a><span>${r.per_1000 ?? "n/a"} (${r.edits})</span></div>`,
      )
      .join("");
}

// ---------------------------------------------------------------- translation
function translation() {
  const T = A.translation,
    el = $("transbox");
  if (!T.ready) return pending(el, T);
  el.innerHTML =
    `<p class="small muted" style="margin-top:0">${T.events.toLocaleString()} stories covered in both languages. Median distance ${T.median.toFixed(3)}.</p>` +
    T.top
      .slice(0, 10)
      .map(
        (e) => `<div class="titem"><a class="t" href="${storyHref(e.event_id)}">${esc(e.title)}</a>
      <div class="m"><b>${e.drift.toFixed(3)}</b>, further apart than ${e.percentile}% of stories &middot; ${e.en} English, ${e.hi} Hindi outlets</div></div>`,
      )
      .join("");
}

// ---------------------------------------------------------------- all of the week's stories
function allStories() {
  const box = $("allbox");
  if (A.issue) {
    box.closest("article").remove();
    return;
  } // story pages exist only for the live window
  getJSON("data/stories/index.json")
    .then((rows) => {
      if (!rows.length) return pending(box, null, "No story has reached 3 outlets yet.");
      hed(
        "hed-all",
        `<em>${rows.length.toLocaleString()}</em> stories covered by three or more newsrooms`,
      );
      const render = (q) => {
        const ql = q.trim().toLowerCase();
        const hits = rows.filter((r) => !ql || r.title.toLowerCase().includes(ql)).slice(0, 45);
        box.innerHTML = hits.length
          ? hits
              .map(
                (
                  r,
                ) => `<a class="srow" href="${storyHref(r.id)}"><span class="st">${esc(r.title)}</span>
        <span class="sm">${outlets(r.n_outlets)}${r.langs.hi && r.langs.en ? " &middot; both languages" : ""} &middot; ${ago(r.first_seen)}</span></a>`,
              )
              .join("")
          : `<p class="muted">No story matches "${esc(q)}".</p>`;
      };
      $("search").oninput = (ev) => render(ev.target.value);
      render("");
    })
    .catch(() => pending(box, null, "The story list is not available yet."));
}

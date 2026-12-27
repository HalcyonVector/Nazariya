"use strict";

function front() {
  const since = new Date(A.data_since || A.since);
  const days = Math.max(1, Math.round((Date.now() - since) / 864e5));
  $("statline").innerHTML = [
    [A.events.toLocaleString(), "events"],
    [A.multi_outlet_events.toLocaleString(), "covered by 2+ outlets"],
    [Object.keys(A.outlets).length, "newsrooms"],
    [days, days > 1 ? "days of data" : "day of data"],
  ]
    .map(([n, l]) => `<span><b>${n}</b>${l}</span>`)
    .join("");
  $("generated").textContent =
    `Models updated ${ago(A.generated_at)}, from events since ${since.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} (rolling ${Math.round(A.window_days)}-day window).`;
  const anchor = {
    selection: "lead",
    attention: "atlas",
    half_life: "life",
    lead_lag: "first",
    headline_edits: "edits",
  };
  const tick = A.findings.map((f) => `<span>${esc(f.text)}</span>`).join("");
  if (tick)
    $("ticker").innerHTML = tick + tick; // doubled so the loop is seamless
  else $("ticker").closest(".ticker").remove();
  $("findings").innerHTML = A.findings.length
    ? A.findings
        .map((f) => {
          const id = anchor[f.section] || f.section;
          return `<li><a href="${PAGE_OF[id] ? sectionHref(id) : "#" + id}">${esc(f.text)}</a></li>`;
        })
        .join("")
    : `<li>Findings appear once the models have enough events.</li>`;
}

// ---------------------------------------------------------------- headlines written from the numbers,
// shared by each section and by the front page's "Inside the paper"
const HEAD = {
  select(g) {
    const G = A.selection.groups[g];
    const s = G.features
      .filter((f) => f.share > 0.005 && (f.lo > 1 || f.hi < 1))
      .sort((a, b) => Math.abs(Math.log(b.or)) - Math.abs(Math.log(a.or)))[0];
    return (
      s &&
      `${esc(g)} desks: "${esc(s.label.toLowerCase())}" ${s.or >= 1 ? "multiplies" : "cuts"} the odds of coverage <em>${s.or >= 1 ? s.or.toFixed(1) + "x" : "to " + s.or.toFixed(2) + "x"}</em>`
    );
  },
  copy() {
    const t = A.copying.edges[0];
    return `${esc(nm(t.target))} ran <em>${t.n}</em> stories first published by ${esc(nm(t.source))}`;
  },
  clock() {
    const t = A.clock.outlets[0];
    return `${esc(t.name)} puts out <em>${pct(t.night)}</em> of its stories between 10 pm and 6 am`;
  },
  owners() {
    const O = A.ownership,
      pairs = O.groups.flatMap((g) => g.pairs);
    const mult = pairs.reduce((s, p) => s + p.similarity / p.baseline, 0) / pairs.length;
    return O.p_value < 0.05
      ? `Sister outlets overlap <em>${mult.toFixed(1)}x</em> as much as comparable outlets`
      : `No clear sign that sister outlets cover the same stories (p = ${O.p_value})`;
  },
  breakout() {
    const F = A.forecast;
    return (
      F.watch.length &&
      `<em>${pct(F.watch[0].p)}</em> chance: the story most likely to reach ${F.big} newsrooms`
    );
  },
  bridges() {
    const t = A.bridges.flows.slice().sort((a, b) => b.share - a.share)[0];
    return (
      t &&
      `<em>${pct(t.share)}</em> of stories that broke in ${esc(t.from)} reached ${esc(t.to)} outlets`
    );
  },
  agenda() {
    let best = null;
    for (const o of A.agenda.outlets)
      for (const fr of A.agenda.frames) {
        const c = o.frames[fr.key];
        if (c && c.lo > 1 && (!best || c.ratio > best.ratio)) best = { o, fr, ratio: c.ratio };
      }
    return (
      best &&
      `${esc(best.o.name)} gives <em>${fmtX(best.ratio)}</em> the field's share to ${esc(best.fr.label)} stories`
    );
  },
};

function teasers() {
  const card = (id, label, ok, text) => {
    const t = ok && text();
    return t
      ? `<a class="teaser" href="${sectionHref(id)}"><small>${label}</small><span class="hed">${t}</span></a>`
      : "";
  };
  const row = (page, title, cards) =>
    `<div class="trow"><a class="tpage" href="${pageHref(page)}"><b>${title}</b>Open the page &rarr;</a>${cards.join("")}</div>`;
  $("teasers").innerHTML =
    row("newsrooms", "Newsrooms", [
      card("clock", "The clock", A.clock?.ready, HEAD.clock),
      card("copy", "Copy desk", A.copying?.ready, HEAD.copy),
      card("owners", "Owners", A.ownership?.ready, HEAD.owners),
      card("agenda", "Agenda", A.agenda?.ready, HEAD.agenda),
    ]) +
    row("stories", "Stories", [
      card("select", "News value", A.selection?.ready, () =>
        HEAD.select(Object.keys(A.selection.groups)[0]),
      ),
      card("bridges", "Language bridges", A.bridges?.ready, HEAD.bridges),
      card("breakout", "Breakout watch", A.forecast?.ready, HEAD.breakout),
      ISSUE
        ? ""
        : card(
            "all",
            "All stories",
            true,
            () => `Search <em>every story</em> three or more newsrooms covered this month`,
          ),
    ]);
}

// ---------------------------------------------------------------- the directory of outlets
function directory() {
  const by = {};
  Object.entries(A.outlets).forEach(([id, o]) => (by[o.group] ||= []).push([id, o.name]));
  $("dirbox").innerHTML = Object.keys(GC)
    .filter((g) => by[g])
    .map(
      (g) =>
        `<div><h5><i class="dot" style="background:${GC[g]}"></i>${esc(g)} (${by[g].length})</h5><div class="chips">${by[
          g
        ]
          .sort((x, y) => x[1].localeCompare(y[1]))
          .map(([id, n]) => `<a class="chip" href="${outletHref(id)}">${esc(n)}</a>`)
          .join("")}</div></div>`,
    )
    .join("");
}

// ---------------------------------------------------------------- lead: passed over
function under() {
  const s = A.selection,
    el = $("underbox");
  if (!s.ready) return pending(el, s);
  if (!s.under_covered.length)
    return pending(el, null, "No event this week fell far below its predicted coverage.");
  hed("hed-lead", `${stories(s.under_covered.length)} the newsrooms <em>let go</em>`);
  el.innerHTML = s.under_covered
    .map(
      (e) => `
    <div class="item"><a class="t" href="${storyHref(e.event_id)}">${esc(e.title)}</a>
      <div class="score"><b>${e.actual}/${Math.round(e.expected)}</b> other outlets picked it up, against the ${Math.round(e.expected)} expected</div>
      <div class="m">Broke in ${esc(e.broke_in)}, ${ago(e.first_seen)}. Covered by ${e.outlets.map((o) => `<a href="${outletHref(o)}">${esc(nm(o))}</a>`).join(", ")}.</div></div>`,
    )
    .join("");
  showAll(el, [...el.children], 6, "stories");
}

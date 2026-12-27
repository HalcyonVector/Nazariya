"use strict";
// Renders site/data/analysis.json (written by `python -m nazariya.analytics.run`) as a front page.
// Headlines are written from the numbers. Every headline and outlet name comes from outside
// sources, so all text goes through esc().

let A,
  MAP,
  NAME = {};
const nm = (id) => NAME[id] || id;
const gcol = (id) => GC[A.outlets[id]?.group] || MUTE;

// sections that moved off the front page keep their old links
if (!document.body.querySelector("#jump") && PAGE_OF[location.hash.slice(1)])
  location.replace(sectionHref(location.hash.slice(1)));
$("nav").innerHTML = navHTML();

// each section renders only on the page that holds its element
const RENDER = [
  [header, "ed-date"],
  [front, "findings"],
  [under, "underbox"],
  [peopleNews, "rising"],
  [outletMap, "mapsvg"],
  [attention, "grid"],
  [halfLife, "survsvg"],
  [teasers, "teasers"],
  [leadLag, "rank"],
  [wire, "wirebox"],
  [copying, "copybox"],
  [edits, "editlist"],
  [removed, "removed"],
  [clock, "clockbox"],
  [agenda, "agendabox"],
  [named, "namedbox"],
  [ownership, "ownbox"],
  [directory, "dirbox"],
  [selection, "forest"],
  [bridges, "bridgebox"],
  [breakout, "watch"],
  [releases, "pibbox"],
  [translation, "transbox"],
  [allStories, "allbox"],
  [issues, "issues"],
];
getJSON(ISSUE ? `data/editions/${ISSUE}.json` : "data/analysis.json")
  .then((data) => {
    A = data;
    Object.entries(A.outlets).forEach(([id, o]) => (NAME[id] = o.name));
    for (const [f, id] of RENDER)
      if ($(id)) {
        try {
          f();
        } catch (e) {
          console.error(f.name, e);
        }
      }
    if ($("jump"))
      $("jump").innerHTML = [...document.querySelectorAll(".page > .story")]
        .map(
          (s) =>
            `<a href="#${s.id}">${esc(s.querySelector(".kicker").textContent.split("\u00b7")[0].trim())}</a>`,
        )
        .join("");
    if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" }); // the page has grown since the browser jumped
  })
  .catch((e) => {
    const el = $("findings") || $("jump");
    el.innerHTML = `The first model run has not finished yet. ${esc(e.message)}`;
  });

// a list cut to its first n rows, with a button for the rest
function showAll(el, rows, n, what) {
  if (rows.length <= n) return;
  rows.slice(n).forEach((r) => (r.hidden = true));
  const b = document.createElement("button");
  b.className = "showall";
  b.textContent = `Show all ${rows.length} ${what}`;
  b.onclick = () => {
    rows.forEach((r) => (r.hidden = false));
    b.remove();
  };
  el.after(b);
}

// ---------------------------------------------------------------- masthead + in brief
function header() {
  if (A.issue) {
    document
      .querySelector(".mast")
      .insertAdjacentHTML(
        "afterbegin",
        `<div class="archive">Archived issue No. ${A.issue.number}, the week ${esc(A.issue.key)}, frozen ${when(A.issue.published_at)}. <a href="./">Back to today's paper &rarr;</a></div>`,
      );
  }
  $("ed-date").textContent = new Date(A.generated_at).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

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
  hed("hed-lead", `${s.under_covered.length} stories the newsrooms <em>let go</em>`);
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

// ---------------------------------------------------------------- the map
function outletMap() {
  const m = A.outlet_map,
    svg = $("mapsvg");
  $("maplegend").innerHTML =
    legendGroups() +
    `<span>Dot size: events covered</span><span>Ring: how far the selected outlet moves when events are resampled</span>`;
  if (!m.ready) {
    svg.outerHTML = pendingHTML(m.reason);
    return;
  }
  // axis range from the 5th to 95th percentile so one outlier does not squash the rest
  const q = (v, p) => {
    const a = v.slice().sort((x, y) => x - y);
    return a[Math.min(a.length - 1, Math.max(0, Math.round(p * (a.length - 1))))];
  };
  const xs = m.points.map((p) => p.x),
    ys = m.points.map((p) => p.y);
  let [x0, x1, y0, y1] = [q(xs, 0.05), q(xs, 0.95), q(ys, 0.05), q(ys, 0.95)];
  const mx = (x1 - x0) * 0.15 || 1,
    my = (y1 - y0) * 0.15 || 1;
  [x0, x1, y0, y1] = [x0 - mx, x1 + mx, y0 - my, y1 + my];
  const W = 760,
    H = 520,
    cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const X = (x) => 30 + ((cl(x, x0, x1) - x0) / (x1 - x0)) * (W - 170),
    Y = (y) => H - 30 - ((cl(y, y0, y1) - y0) / (y1 - y0)) * (H - 60);
  MAP = { X, Y, sxs: (W - 170) / (x1 - x0), sys: (H - 60) / (y1 - y0) };
  const maxEv = Math.max(...m.points.map((p) => p.events));
  const labelled = new Set(
    m.points
      .slice()
      .sort((a, b) => b.events - a.events)
      .slice(0, 14)
      .map((p) => p.id),
  );
  let s = `<line x1="${X(0)}" x2="${X(0)}" y1="10" y2="${H - 10}" stroke="${INK}" stroke-width=".8"/><line x1="10" x2="${W - 10}" y1="${Y(0)}" y2="${Y(0)}" stroke="${INK}" stroke-width=".8"/>`;
  s += `<ellipse id="mapell" rx="0" ry="0" fill="${YELLOW}" fill-opacity=".45" stroke="${INK}" stroke-width="1.5" stroke-dasharray="5 3"/>`;
  for (const p of m.points) {
    const r = 6 + 12 * Math.sqrt(p.events / maxEv),
      out = p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1;
    s += `<g class="outlet" data-id="${esc(p.id)}"><title>${esc(p.name)}${out ? " (beyond the plotted range)" : ""}</title>
      <circle class="pt" cx="${X(p.x)}" cy="${Y(p.y)}" r="${r}" fill="${GC[p.group]}" fill-opacity=".92" stroke="${INK}" stroke-width="1.5" ${out ? 'stroke-dasharray="3 2"' : ""}/>
      <text class="lbl" x="${X(p.x) + r + 4}" y="${Y(p.y) + 4}" font-size="12.5" font-weight="600" fill="${INK}" paint-order="stroke" stroke="${PAPER}" stroke-width="3" ${labelled.has(p.id) ? "" : 'visibility="hidden"'}>${esc(p.name)}</text></g>`;
  }
  // sister outlets (same owner) joined by lines, shown in "owner" mode
  const own = A.ownership?.owners || {};
  let links = "";
  m.points.forEach((p, i) =>
    m.points.slice(i + 1).forEach((q) => {
      const g = own[p.id]?.group;
      if (g && g === own[q.id]?.group)
        links += `<line class="sib" x1="${X(p.x)}" y1="${Y(p.y)}" x2="${X(q.x)}" y2="${Y(q.y)}" stroke="${INK}" stroke-width="2" stroke-dasharray="6 3"><title>${esc(g)}</title></line>`;
    }),
  );
  svg.innerHTML = `<g id="siblings" style="display:none">${links}</g>` + s;
  svg.querySelectorAll(".outlet").forEach((g) => (g.onclick = () => profile(g.dataset.id)));
  if (links) {
    const tg = document.createElement("div");
    tg.className = "tabs";
    tg.innerHTML = `<button class="pill on" data-m="lang">Colour by language</button><button class="pill" data-m="owner">Join sister outlets</button>`;
    svg.parentElement.insertBefore(tg, svg);
    tg.querySelectorAll(".pill").forEach(
      (b) =>
        (b.onclick = () => {
          tg.querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === b));
          $("siblings").style.display = b.dataset.m === "owner" ? "" : "none";
        }),
    );
  }
  const ax = (a, i) => `<div><b>Axis ${i + 1}</b> (${pct(m.inertia[i])} of the variation)
      <h5>Stories at one end</h5><ul>${a.low
        .slice(0, 4)
        .map((t) => `<li>${esc(t)}</li>`)
        .join("")}</ul>
      <h5>Stories at the other</h5><ul>${a.high
        .slice(0, 4)
        .map((t) => `<li>${esc(t)}</li>`)
        .join("")}</ul></div>`;
  $("axes").innerHTML = m.axes.map(ax).join("");
  $("mapmethod").textContent =
    `${m.outlets} outlets, ${m.events.toLocaleString()} events covered by 3 or more. Correspondence analysis; ${m.bootstrap} bootstrap resamples.`;
  profile(m.points.slice().sort((a, b) => b.events - a.events)[0].id);
}

function profile(id) {
  const p = A.outlet_map.points.find((q) => q.id === id);
  document.querySelectorAll("#mapsvg .outlet").forEach((g) => {
    g.classList.toggle("on", g.dataset.id === id);
    if (g.dataset.id === id) {
      g.querySelector(".lbl").setAttribute("visibility", "visible");
      g.parentNode.appendChild(g);
    }
  });
  const ell = $("mapell");
  if (ell && MAP) {
    ell.setAttribute("cx", MAP.X(p.x));
    ell.setAttribute("cy", MAP.Y(p.y));
    ell.setAttribute("rx", Math.max(10, 2 * p.sx * MAP.sxs));
    ell.setAttribute("ry", Math.max(10, 2 * p.sy * MAP.sys));
  }
  const w = A.wire.ready ? A.wire.rows.find((r) => r.id === id) : null;
  const l = A.lead_lag.ready ? A.lead_lag.rank.find((r) => r.id === id) : null;
  const e = A.headline_edits.ready ? A.headline_edits.by_outlet.find((r) => r.id === id) : null;
  $("profile").innerHTML =
    `<span class="tag" style="background:${GC[p.group]};color:${p.group === "English regional" ? INK : "#fff"}">${esc(p.group)}</span>
    <h3>${esc(p.name)}</h3>
    <div class="kv">
      <div><small>Events covered</small><b>${p.events.toLocaleString()}</b></div>
      <div><small>Own reporting</small><b>${w ? pct(w.own) : "n/a"}</b></div>
      <div><small>First on a story</small><b>${l ? pct(l.score) : "n/a"}</b></div>
      <div><small>Headline edits</small><b>${e ? e.edits : 0}</b></div>
    </div>
    <h5>Most alike</h5>
    ${p.neighbours.map((n) => `<div class="nb"><a href="${outletHref(n.id)}">${esc(n.name)}</a><span>distance ${n.d.toFixed(2)}</span></div>`).join("")}
    <a class="cta" href="${outletHref(p.id)}">Open the full file &rarr;</a>`;
}

// ---------------------------------------------------------------- first past the post
function leadLag() {
  const L = A.lead_lag;
  if (!L.ready) {
    pending($("rank"), null, `${L.events} timed stories so far.`);
    $("heat").closest("details").remove();
    return;
  }
  const top = L.rank[0];
  hed("hed-first", `${esc(top.name)} got there first <em>${pct(top.score)}</em> of the time`);
  $("rank").innerHTML =
    `<div class="cols3">` +
    L.rank
      .map(
        (r) => `
    <div class="rrow" title="${r.n} stories; 95% interval ${pct(r.lo)} to ${pct(r.hi)}"><a href="${outletHref(r.id)}">${esc(r.name)}</a>
      <div class="track"><div class="ci" style="left:${100 * r.lo}%;width:${100 * (r.hi - r.lo)}%;background:${GC[r.group]}"></div><div class="pt" style="left:calc(${100 * r.score}% - 3px)"></div></div>
      <span>${pct(r.score)}</span></div>`,
      )
      .join("") +
    `</div><div class="legend">${legendGroups()}<span>Bar: 95% interval</span></div>` +
    (L.excluded.length
      ? `<p class="small muted">Not timed (feeds give dates without times): ${L.excluded.map((o) => esc(o.name)).join(", ")}.</p>`
      : "");
  const cell = {},
    deg = {};
  L.cells.forEach((c) => {
    cell[c.row + "|" + c.col] = c;
    deg[c.row] = (deg[c.row] || 0) + 1;
  });
  const ids = L.rank.map((r) => r.id).filter((id) => (deg[id] || 0) >= 2);
  if (ids.length < 3) {
    $("heat").innerHTML = pendingHTML("Too few outlet pairs share enough stories yet.");
  } else {
    let h = `<table><tr><th></th>${ids.map((c) => `<th class="c"><span>${esc(nm(c))}</span></th>`).join("")}</tr>`;
    for (const r of ids) {
      h += `<tr><th class="r">${esc(nm(r))}</th>`;
      for (const c of ids) {
        const x = cell[r + "|" + c];
        if (r === c || !x) {
          h += `<td style="color:${HAIR}">&middot;</td>`;
          continue;
        }
        const t = Math.max(-1, Math.min(1, x.minutes / 120));
        const bg =
          t >= 0 ? `rgba(0,120,191,${0.12 + 0.85 * t})` : `rgba(255,72,176,${0.12 - 0.85 * t})`;
        h += `<td style="background:${bg};color:${t > 0.45 ? "#fff" : INK}" title="${esc(nm(r))} vs ${esc(nm(c))}: median ${x.minutes} min, ${x.n} shared stories">${x.minutes > 0 ? "+" : ""}${x.minutes}</td>`;
      }
      h += "</tr>";
    }
    $("heat").innerHTML =
      h +
      `</table><div class="legend" style="justify-content:center"><span><i class="dot" style="background:${BLUE}"></i>row outlet first (minutes ahead)</span><span><i class="dot" style="background:${PINK}"></i>row outlet later</span></div>`;
  }
  $("leadmethod").textContent =
    `${L.events.toLocaleString()} stories with 3 or more timed outlets; each outlet's first own, dated article; 95% Wilson intervals.`;
}

// ---------------------------------------------------------------- news value
function selection() {
  const S = A.selection,
    box = $("groups");
  if (!S.ready) {
    $("forest").outerHTML = pendingHTML(S.reason);
    box.remove();
    return;
  }
  const names = Object.keys(S.groups);
  const draw = (g) => {
    [...box.children].forEach((b) => b.classList.toggle("on", b.textContent === g));
    const G = S.groups[g],
      feats = G.features.filter((f) => f.share > 0.002);
    const lx = (v) => 420 + (Math.log(Math.max(0.05, Math.min(20, v))) / Math.log(20)) * 250;
    const rowH = 36,
      top = 16,
      Hh = top + feats.length * rowH + 30;
    let s = "";
    [0.1, 0.25, 0.5, 1, 2, 4, 10].forEach((t) => {
      s += `<line x1="${lx(t)}" x2="${lx(t)}" y1="4" y2="${Hh - 24}" stroke="${t === 1 ? INK : HAIR}" stroke-width="${t === 1 ? 2 : 1}" ${t === 1 ? "" : 'stroke-dasharray="2 4"'}/><text x="${lx(t)}" y="${Hh - 6}" fill="${MUTE}" font-size="12" text-anchor="middle">${t}x</text>`;
    });
    feats.forEach((f, i) => {
      const y = top + i * rowH,
        up = f.or >= 1,
        col = up ? PINK : GREEN,
        sig = f.lo > 1 || f.hi < 1;
      if (i % 2 === 0)
        s += `<rect x="0" y="${y - 14}" width="700" height="${rowH}" fill="${YELLOW}" fill-opacity=".12"/>`;
      s += `<text x="4" y="${y + 3}" fill="${INK}" font-size="14" font-weight="600">${esc(f.label)}</text><text x="4" y="${y + 17}" fill="${MUTE}" font-size="11">${pct(f.share, 1)} of stories</text>`;
      if (isFinite(f.lo) && isFinite(f.hi))
        s += `<line x1="${lx(f.lo)}" x2="${lx(f.hi)}" y1="${y + 3}" y2="${y + 3}" stroke="${col}" stroke-width="6" stroke-linecap="round" opacity=".55"/>`;
      s += `<circle cx="${lx(f.or)}" cy="${y + 3}" r="7.5" fill="${sig ? col : PAPER}" stroke="${INK}" stroke-width="2"/>`;
      s += `<text x="${up ? lx(Math.max(f.hi || f.or, f.or)) + 12 : lx(Math.min(f.lo || f.or, f.or)) - 12}" y="${y + 7}" fill="${INK}" font-size="12.5" font-weight="700" text-anchor="${up ? "start" : "end"}">${f.or.toFixed(2)}x</text>`;
    });
    const fsvg = $("forest");
    fsvg.setAttribute("viewBox", `0 0 700 ${Hh}`);
    fsvg.innerHTML = s;
    $("fit").innerHTML =
      `<div><small>Outlet-story pairs</small><b>${G.pairs.toLocaleString()}</b></div><div><small>Outlets</small><b>${G.outlets.length}</b></div>
      <div><small>Base coverage rate</small><b>${pct(G.base_rate, 1)}</b></div><div><small>Held-out AUC</small><b>${G.auc.toFixed(2)}</b></div>`;
    hed("hed-select", HEAD.select(g));
  };
  box.innerHTML = "";
  names.forEach((n) => {
    const b = document.createElement("button");
    b.className = "pill";
    b.textContent = n;
    b.onclick = () => draw(n);
    box.appendChild(b);
  });
  draw(names[0]);
}

// ---------------------------------------------------------------- the atlas
function attention() {
  const M = A.attention,
    grid = $("grid");
  if (!M.ready) {
    grid.outerHTML = pendingHTML(M.reason);
    $("detail").remove();
    return;
  }
  const lerp = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
  const colour = (r) => {
    const t = Math.max(-1, Math.min(1, Math.log(Math.max(r, 0.01)) / Math.log(4)));
    return t < 0
      ? lerp([243, 237, 223], [0, 169, 92], -t)
      : lerp([243, 237, 223], [255, 72, 176], t);
  };
  const cells = {};
  for (const s of M.states) {
    const d = document.createElement("div"),
      r = s.ratio ?? 1;
    d.className = "tile" + (r < 0.45 ? " light" : "");
    d.style.background = `rgb(${colour(r)})`;
    d.style.gridColumn = s.tile[0] + 1;
    d.style.gridRow = s.tile[1] + 1;
    d.innerHTML = `<span>${esc(s.code)}</span><span class="v">${fmtX(s.ratio)}</span>`;
    d.title = s.name;
    d.onclick = () => show(s.code);
    grid.appendChild(d);
    cells[s.code] = d;
  }
  const show = (code) => {
    const s = M.states.find((x) => x.code === code);
    Object.values(cells).forEach((c) => c.classList.remove("on"));
    cells[code].classList.add("on");
    const by = Object.entries(s.by_group)
      .map(
        ([g, n]) =>
          `<div class="nb"><span><i class="dot" style="background:${GC[g]}"></i>${esc(g)}</span><span>${n}</span></div>`,
      )
      .join("");
    $("detail").innerHTML = `<div><h3>${esc(s.name)}</h3>
      <div class="big" style="color:${(s.ratio ?? 1) >= 1 ? PINK : GREEN};-webkit-text-stroke:1.5px ${INK}">${fmtX(s.ratio)}</div>
      <small class="muted">of the coverage the model expects</small></div>
      <div class="kv"><div><small>Expected</small><b>${Math.round(s.expected).toLocaleString()}</b></div><div><small>Actual</small><b>${s.pairs.toLocaleString()}</b></div>
        <div><small>Stories naming it</small><b>${s.events.toLocaleString()}</b></div><div><small>People (2011)</small><b>${(s.population / 1e6).toFixed(1)}M</b></div></div>
      <div><h5>By outlet group</h5>${by}</div>`;
  };
  const big = M.states
    .filter((s) => s.population >= 1e7 && s.ratio != null)
    .sort((a, b) => a.ratio - b.ratio);
  if (big.length) {
    hed(
      "hed-atlas",
      `${esc(big[0].name)} gets <em>${fmtX(big[0].ratio)}</em> the coverage it should`,
    );
    show(big[0].code);
  }
  $("atlasmethod").textContent =
    `${M.pairs.toLocaleString()} outlet-story pairs naming a state (dateline-only Delhi mentions dropped). Poisson regression: log E[coverage] = ${M.coef.intercept} + ${M.coef.log_population} log(population) ${M.coef.log_km_from_delhi < 0 ? "-" : "+"} ${Math.abs(M.coef.log_km_from_delhi)} log(km from Delhi + 50); deviance explained ${M.d2}.`;
}

// ---------------------------------------------------------------- shelf life
function halfLife() {
  const H = A.half_life;
  if (!H.ready) {
    $("survsvg").outerHTML = pendingHTML(H.reason);
    $("dims").remove();
    return;
  }
  const dims = Object.keys(H.dimensions).filter((d) => H.dimensions[d].length >= 2);
  const palette = [PINK, BLUE, GREEN, ORANGE, "#9b5de5", MUTE];
  const box = $("dims"),
    grid = H.grid_days,
    maxD = grid[grid.length - 1];
  const sx = (d) => 46 + (d / maxD) * 640,
    sy = (p) => 14 + (1 - p) * 280;
  const draw = (dim) => {
    [...box.children].forEach((b) => b.classList.toggle("on", b.textContent === dim));
    const series = H.dimensions[dim];
    let s = `<rect x="46" y="${sy(0.5)}" width="640" height="${sy(0) - sy(0.5)}" fill="${YELLOW}" fill-opacity=".14"/>`;
    [0, 0.25, 0.5, 0.75, 1].forEach(
      (p) =>
        (s += `<line x1="46" x2="686" y1="${sy(p)}" y2="${sy(p)}" stroke="${p === 0.5 ? INK : HAIR}" ${p === 0.5 ? 'stroke-width="1.5" stroke-dasharray="6 4"' : ""}/><text x="38" y="${sy(p) + 4}" fill="${MUTE}" font-size="11" text-anchor="end">${p * 100}%</text>`),
    );
    for (let d = 0; d <= maxD; d += 1)
      s += `<text x="${sx(d)}" y="314" fill="${MUTE}" font-size="11" text-anchor="middle">${d}d</text>`;
    series.forEach((se, i) => {
      let path = `M${sx(0)},${sy(1)}`;
      se.curve.forEach((v, j) => {
        if (j) path += `H${sx(grid[j]).toFixed(1)}V${sy(v).toFixed(1)}`;
      });
      s += `<path d="${path}" fill="none" stroke="${palette[i]}" stroke-width="3.2"/>`;
    });
    $("survsvg").innerHTML = s;
    $("survleg").innerHTML = series
      .map(
        (se, i) =>
          `<span><i class="dot" style="background:${palette[i]}"></i>${esc(se.name)} (${se.n})</span>`,
      )
      .join("");
    $("hl").innerHTML =
      `<h5>Half-life</h5>` +
      series
        .map(
          (se, i) =>
            `<div class="r" title="log-rank chi-square vs the rest: ${se.logrank_chi2}${se.logrank_chi2 > 3.84 ? " (p < 0.05)" : ""}"><span><i class="dot" style="background:${palette[i]}"></i>${esc(se.name)}</span><b>${hours(se.half_life_days)}</b></div>`,
        )
        .join("");
  };
  box.innerHTML = "";
  dims.forEach((d) => {
    const b = document.createElement("button");
    b.className = "pill";
    b.textContent = d;
    b.onclick = () => draw(d);
    box.appendChild(b);
  });
  draw(dims.includes("Where") ? "Where" : dims[0]);
  // the extremes across every way of splitting the stories
  // (size is left out: bigger stories last longer almost by definition)
  const label = (dim, n) =>
    dim === "Broke in"
      ? "Broke in " + n.replace(/^A /, "a ")
      : dim === "Frame"
        ? n[0].toUpperCase() + n.slice(1) + " stories"
        : n;
  const ends = Object.entries(H.dimensions)
    .filter(([dim]) => dim !== "Size")
    .flatMap(([dim, rows]) => rows.map((s) => ({ ...s, name: label(dim, s.name) })))
    .filter((s) => s.half_life_days != null)
    .sort((x, y) => y.half_life_days - x.half_life_days);
  const list = (title, rows) =>
    `<div><h5>${title}</h5>${rows.map((s) => `<div class="nb"><span>${esc(s.name)}</span><span>${hours(s.half_life_days)}</span></div>`).join("")}</div>`;
  if (ends.length >= 8)
    $("lifeends").innerHTML =
      list("Longest lived", ends.slice(0, 4)) + list("Shortest lived", ends.slice(-4).reverse());
  const w = Object.fromEntries((H.dimensions.Where || []).map((s) => [s.name, s]));
  if (w.Northeast?.half_life_days && w["Other states"]?.half_life_days) {
    const ne = w.Northeast.half_life_days,
      rest = w["Other states"].half_life_days;
    hed(
      "hed-life",
      ne >= rest
        ? `Northeast stories last <em>${hours(ne)}</em>; those from other states fade in ${hours(rest)}`
        : `Northeast stories fade in <em>${hours(ne)}</em>; those from other states last ${hours(rest)}`,
    );
  }
}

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
      <span class="n">${e.n} stories${e.share_of_target != null ? `, ${pct(e.share_of_target, 1)}` : ""}</span></div>`,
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
        <span class="sm">${r.n_outlets} outlets${r.langs.hi && r.langs.en ? " &middot; both languages" : ""} &middot; ${ago(r.first_seen)}</span></a>`,
              )
              .join("")
          : `<p class="muted">No story matches "${esc(q)}".</p>`;
      };
      $("search").oninput = (ev) => render(ev.target.value);
      render("");
    })
    .catch(() => pending(box, null, "The story list is not available yet."));
}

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
          return `<td title="${esc(o.name)}, ${i}:00 IST: ${n} stories" style="background:${night ? `rgba(0,120,191,${0.08 + 0.9 * t})` : `rgba(255,72,176,${0.06 + 0.9 * t})`}"></td>`;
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

// ---------------------------------------------------------------- who gets named
function named() {
  const N = A.named,
    el = $("namedbox");
  if (!N || !N.ready) return pending(el, N);
  const cell = {};
  N.cells.forEach((c) => (cell[c.outlet + "|" + c.qid] = c));
  const clear = N.cells
    .filter((c) => c.clear)
    .sort((a, b) => Math.abs(Math.log(b.ratio + 1e-3)) - Math.abs(Math.log(a.ratio + 1e-3)));
  const nm2 = Object.fromEntries(N.names.map((x) => [x.qid, x.name]));
  hed(
    "hed-named",
    clear.length
      ? `${esc(nm(clear[0].outlet))} names ${esc(nm2[clear[0].qid])} in <em>${fmtX(clear[0].ratio)}</em> as many headlines as its peers`
      : `No newsroom <em>clearly</em> stands apart yet in who it names`,
  );
  const rows = N.outlets.filter((o) => N.names.some((x) => cell[o.id + "|" + x.qid]));
  let h = `<table class="named"><tr><th></th>${N.names.map((x) => `<th class="c"><span>${esc(x.name)}</span></th>`).join("")}</tr>`;
  for (const o of rows) {
    h +=
      `<tr><th class="r"><a href="${outletHref(o.id)}">${esc(o.name)}</a></th>` +
      N.names
        .map((x) => {
          const c = cell[o.id + "|" + x.qid];
          if (!c) return `<td class="na" title="too few comparable stories">&middot;</td>`;
          const t = Math.max(-1, Math.min(1, Math.log(Math.max(c.ratio, 0.05)) / Math.log(4)));
          const bg =
            t >= 0 ? `rgba(255,72,176,${0.1 + 0.85 * t})` : `rgba(0,169,92,${0.1 - 0.85 * t})`;
          return `<td class="${c.clear ? "clear" : ""}" style="background:${bg}" title="${esc(o.name)}: ${c.named} of ${c.stories} headlines name ${esc(x.name)}; its peers' rate predicts ${c.expected}. q = ${c.q}">${fmtX(c.ratio)}</td>`;
        })
        .join("") +
      "</tr>";
  }
  el.innerHTML = h + "</table>";
  showAll(el, [...el.querySelectorAll("tr")].slice(1), 20, "outlets");
  $("namedmethod").textContent =
    `${N.stories.toLocaleString()} stories, ${N.tests} outlet-name comparisons; exact binomial tests against the peers' rate, Benjamini-Hochberg false-discovery rate 5%. Cells need 5+ expected mentions.` +
    (N.left_out.length
      ? ` Left out (headlines rebuilt from web addresses, where names cannot be read): ${N.left_out.join(", ")}.`
      : "");
}

// ---------------------------------------------------------------- language bridges
function bridges() {
  const B = A.bridges,
    el = $("bridgebox");
  if (!B || !B.ready) return pending(el, B);
  hed("hed-bridge", HEAD.bridges());
  el.innerHTML =
    B.flows
      .map(
        (
          f,
        ) => `<div class="flow"><span class="lang">${esc(f.from)}</span><span class="arr">&rarr;</span><span class="lang">${esc(f.to)}</span>
      <b>${pct(f.share)}</b><small>${f.crossed} of ${f.stories} stories${f.median_hours != null ? `, median ${f.median_hours} h` : ""}</small></div>`,
      )
      .join("") +
    (B.bridges.length
      ? `<h5>First to carry a story across</h5>` +
        B.bridges
          .slice(0, 8)
          .map(
            (b) =>
              `<div class="nb"><a href="${outletHref(b.id)}"><i class="dot" style="background:${GC[b.group]}"></i>${esc(b.name)}</a><span>${b.carried} stories, median ${b.median_hours} h</span></div>`,
          )
          .join("")
      : "");
}

// ---------------------------------------------------------------- agenda fingerprints
function agenda() {
  const G = A.agenda,
    el = $("agendabox");
  if (!G || !G.ready) return pending(el, G);
  hed("hed-agenda", HEAD.agenda());
  let h = `<table class="named agenda"><tr><th></th>${G.frames.map((f) => `<th class="c"><span>${esc(f.label)}</span></th>`).join("")}</tr>`;
  for (const o of G.outlets) {
    h +=
      `<tr><th class="r"><a href="${outletHref(o.id)}">${esc(o.name)}</a></th>` +
      G.frames
        .map((f) => {
          const c = o.frames[f.key];
          const t = Math.max(
            -1,
            Math.min(1, Math.log(Math.max(c.ratio || 0.05, 0.05)) / Math.log(3)),
          );
          const bg =
            t >= 0 ? `rgba(0,120,191,${0.08 + 0.85 * t})` : `rgba(255,232,0,${0.15 - 0.6 * t})`;
          return `<td class="${c.lo > 1 || c.hi < 1 ? "clear" : ""}" style="background:${bg};color:${t > 0.5 ? "#fff" : INK}" title="${esc(o.name)}: ${pct(c.share)} of its stories (field ${pct(f.share)})">${fmtX(c.ratio)}</td>`;
        })
        .join("") +
      "</tr>";
  }
  el.innerHTML =
    h +
    `</table><p class="small muted">Outlined: the 95% interval excludes 1x. Frames are predicted per article by a classifier trained on LLM labels (provisional).</p>`;
  showAll(el, [...el.querySelectorAll("tr")].slice(1), 25, "outlets");
}

// ---------------------------------------------------------------- who's in the news
function peopleNews() {
  const P = A.people,
    el = $("rising");
  if (!P || !P.ready) {
    pending(el, P);
    $("fading").innerHTML = "";
    return;
  }
  const ent = (q) => `entity.html?id=${encodeURIComponent(q)}`;
  const files = new Set(P.top.map((t) => t.qid));
  const row = (
    m,
    up,
  ) => `<div class="mover">${files.has(m.qid) ? `<a href="${ent(m.qid)}">${esc(m.name)}</a>` : `<span>${esc(m.name)}</span>`}
      <span class="mv ${up ? "up" : "down"}" title="${m.last_week} stories last week, ${m.this_week} this week">${up ? "&#9650;" : "&#9660;"} ${pct(m.share_last, 1)} &rarr; ${pct(m.share_this, 1)}</span></div>`;
  if (P.rising[0])
    hed(
      "hed-people",
      `<em>${esc(P.rising[0].name)}</em> rose this week; ${esc((P.fading[0] || {}).name || "")} faded`,
    );
  el.innerHTML =
    P.rising
      .slice(0, 8)
      .map((m) => row(m, true))
      .join("") || `<p class="small muted">Nobody rose clearly.</p>`;
  $("fading").innerHTML =
    P.fading
      .slice(0, 8)
      .map((m) => row(m, false))
      .join("") || `<p class="small muted">Nobody faded clearly.</p>`;
  const draw = (q) => {
    const ql = q.trim().toLowerCase();
    const hits = P.top
      .filter((t) => !ql || t.name.toLowerCase().includes(ql))
      .slice(0, ql ? 30 : 18);
    $("plist").innerHTML =
      hits
        .map(
          (t) =>
            `<a class="chip" href="${ent(t.qid)}">${esc(t.name)} <small>${t.stories}</small></a>`,
        )
        .join("") || `<p class="small muted">No file for "${esc(q)}".</p>`;
  };
  $("psearch").oninput = (e) => draw(e.target.value);
  draw("");
}

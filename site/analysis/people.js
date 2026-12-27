"use strict";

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
      <b>${pct(f.share)}</b><small>${f.crossed} of ${stories(f.stories)}${f.median_hours != null ? `, median ${f.median_hours} h` : ""}</small></div>`,
      )
      .join("") +
    (B.bridges.length
      ? `<h5>First to carry a story across</h5>` +
        B.bridges
          .slice(0, 8)
          .map(
            (b) =>
              `<div class="nb"><a href="${outletHref(b.id)}"><i class="dot" style="background:${GC[b.group]}"></i>${esc(b.name)}</a><span>${stories(b.carried)}, median ${b.median_hours} h</span></div>`,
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

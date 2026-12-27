"use strict";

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
    <div class="rrow" title="${stories(r.n)}; 95% interval ${pct(r.lo)} to ${pct(r.hi)}"><a href="${outletHref(r.id)}">${esc(r.name)}</a>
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

"use strict";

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

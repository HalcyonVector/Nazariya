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

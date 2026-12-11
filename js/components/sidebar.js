/* Left pane: stats, category chips, guideline list, data-source rows. */
import { clone, cloneEach, fill, parts } from "../dom.js";
import { SOURCES } from "../data.js";

export function renderStats(el, model, isPending) {
  const nCrit = model.all.reduce((n, g) => n + g.criteria.length, 0);
  const nRefs = model.all.reduce((n, g) => n + g.refCount, 0);
  const stats = [
    [model.all.length, "ガイドライン"],
    [nCrit, "達成基準"],
    [isPending("star") ? "…" : model.matchedStar, "STAR テクニック"],
    [isPending("enriched") ? "…" : nRefs.toLocaleString("en-US"), "References"],
    [model.all.filter((g) => g.impact).length, "IR 評価あり"],
  ];
  el.replaceChildren(...cloneEach("tpl-stat", stats, (node, [value, label]) => fill(node, { value, label })));
}

export function renderChips(el, model, catFilter) {
  const chips = [{ id: "all", label: "すべて", count: model.all.length },
    ...model.cats.map((c) => ({ id: c.id, label: c.shortName, count: c.guidelines.length }))];
  el.replaceChildren(...cloneEach("tpl-chip", chips, (node, { id, label, count }) => {
    node.dataset.cat = id;
    node.setAttribute("aria-pressed", String(catFilter === id));
    return fill(node, { label, count });
  }));
}

const scoreClass = (score) => (score >= 7 ? "score-hi" : score >= 4 ? "score-mid" : "score-lo");

function guidelineItem(G, currentId) {
  const item = clone("tpl-g-item");
  item.dataset.id = G.id;
  item.setAttribute("aria-current", String(G.id === currentId));
  fill(item, { no: G.number, title: G.title, score: G.score, crits: G.criteria.length, star: G.starCount, refs: G.refCount });
  parts(item, { score: G.score != null, star: G.starCount > 0, refs: G.refCount > 0 });
  item.querySelector(".score-chip")?.classList.add(scoreClass(G.score));
  return item;
}

export function renderList(nav, groups, currentId) {
  if (!groups.length) {
    nav.replaceChildren(clone("tpl-list-empty"));
    return;
  }
  nav.replaceChildren(...groups.map(({ cat, guidelines }) => {
    const block = fill(clone("tpl-cat-block"), { no: cat.id, name: cat.name, jp: cat.jp });
    block.append(...guidelines.map((G) => guidelineItem(G, currentId)));
    return block;
  }));
}

export function markCurrent(nav, currentId) {
  for (const b of nav.querySelectorAll(".g-item")) b.setAttribute("aria-current", String(b.dataset.id === currentId));
}

export function renderSources(el, sources) {
  el.replaceChildren(...cloneEach("tpl-src-row", Object.entries(SOURCES), (row, [key, src]) => {
    const s = sources[key] ?? {};
    const meta = s.ok
      ? [s.edition, s.lastModified].filter(Boolean).join(" · ")
      : s.pending ? "読み込み中…" : `取得失敗${s.error ? `: ${s.error}` : ""}`;
    row.querySelector(".dot").classList.add(s.ok ? "ok" : "ng");
    row.querySelector(".src-url").href = src.url;
    return fill(row, { label: src.label, meta, url: src.url });
  }));
}

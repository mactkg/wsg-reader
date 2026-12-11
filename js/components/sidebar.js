/* Left pane: stats, category chips, guideline list, data-source rows. */
import { html, nothing, render } from "lit-html";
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
  render(stats.map(([value, label]) => html`<span class="stat"><b>${value}</b><span>${label}</span></span>`), el);
}

export function renderChips(el, model, catFilter) {
  const chips = [{ id: "all", label: "すべて", count: model.all.length },
    ...model.cats.map((c) => ({ id: c.id, label: c.shortName, count: c.guidelines.length }))];
  render(chips.map(({ id, label, count }) => html`
    <button type="button" class="chip" data-cat=${id} aria-pressed=${catFilter === id}>
      <span>${label}</span><span class="n">${count}</span>
    </button>`), el);
}

const scoreClass = (score) => (score >= 7 ? "score-hi" : score >= 4 ? "score-mid" : "score-lo");

const guidelineItem = (G, currentId) => html`
  <button type="button" class="g-item" data-id=${G.id} aria-current=${G.id === currentId}>
    <span class="row1"><span class="no">${G.number}</span><span class="ttl">${G.title}</span></span>
    <span class="row2">
      ${G.score != null ? html`<span class="score-chip ${scoreClass(G.score)}"><i></i>IR ${G.score}/10</span>` : nothing}
      <span>基準 ${G.criteria.length}</span>
      ${G.starCount > 0 ? html`<span>STAR ${G.starCount}</span>` : nothing}
      ${G.refCount > 0 ? html`<span>Ref ${G.refCount}</span>` : nothing}
    </span>
  </button>`;

export const emptyResult = html`<p class="list-empty">条件に合うガイドラインがありません。検索語や絞り込みを変えてみてください。</p>`;

export function renderList(nav, groups, currentId) {
  render(groups.length ? groups.map(({ cat, guidelines }) => html`
    <div class="cat-block">
      <div class="cat-head"><span class="cat-no">${cat.id}</span><h2>${cat.name}</h2><span class="cat-jp">${cat.jp}</span></div>
      ${guidelines.map((G) => guidelineItem(G, currentId))}
    </div>`) : emptyResult, nav);
}

function sourceMeta(s) {
  if (s.ok) return [s.edition, s.lastModified].filter(Boolean).join(" · ");
  if (s.pending) return "読み込み中…";
  return `取得失敗${s.error ? `: ${s.error}` : ""}`;
}

export function renderSources(el, sources) {
  render(Object.entries(SOURCES).map(([key, src]) => {
    const s = sources[key] ?? {};
    return html`
      <div class="src-row"><span class="dot ${s.ok ? "ok" : "ng"}"></span><span>
        <span class="nm">${src.label}</span><br><span class="meta">${sourceMeta(s)}</span><br>
        <a class="mono src-url" href=${src.url} target="_blank" rel="noopener">${src.url}</a>
      </span></div>`;
  }), el);
}

/* Left pane: stats, category chips, guideline list, data-source rows. */
import { html, cloneTemplate, setHTML } from "../html.js";
import { SOURCES } from "../data.js";

const stat = (value, label) => html`<span class="stat"><b>${value}</b>${label}</span>`;

export function renderStats(el, model, isPending) {
  const nCrit = model.all.reduce((n, g) => n + g.criteria.length, 0);
  const nRefs = model.all.reduce((n, g) => n + g.refCount, 0);
  setHTML(el, html`${[
    stat(model.all.length, "ガイドライン"),
    stat(nCrit, "達成基準"),
    stat(isPending("star") ? "…" : model.matchedStar, "STAR テクニック"),
    stat(isPending("enriched") ? "…" : nRefs.toLocaleString("en-US"), "References"),
    stat(model.all.filter((g) => g.impact).length, "IR 評価あり"),
  ]}`);
}

export function renderChips(el, model, catFilter) {
  const chip = (id, label, n) =>
    html`<button type="button" class="chip" data-cat="${id}" aria-pressed="${catFilter === id}">${label}<span class="n">${n}</span></button>`;
  setHTML(el, html`${[chip("all", "すべて", model.all.length), ...model.cats.map((c) => chip(c.id, c.shortName, c.guidelines.length))]}`);
}

const scoreClass = (score) => (score == null ? "score-lo" : score >= 7 ? "score-hi" : score >= 4 ? "score-mid" : "score-lo");

function guidelineItem(G, currentId) {
  const item = cloneTemplate("tpl-g-item");
  item.dataset.id = G.id;
  item.setAttribute("aria-current", String(G.id === currentId));
  item.querySelector(".no").textContent = G.number;
  item.querySelector(".ttl").textContent = G.title;
  setHTML(item.querySelector(".row2"), html`
    ${G.score != null && html`<span class="score-chip ${scoreClass(G.score)}"><i></i>IR ${G.score}/10</span>`}
    <span>基準 ${G.criteria.length}</span>
    ${G.starCount > 0 && html`<span>STAR ${G.starCount}</span>`}
    ${G.refCount > 0 && html`<span>Ref ${G.refCount}</span>`}`);
  return item;
}

export function renderList(nav, groups, currentId) {
  if (!groups.length) {
    setHTML(nav, html`<p class="list-empty">条件に合うガイドラインがありません。検索語や絞り込みを変えてみてください。</p>`);
    return;
  }
  nav.replaceChildren(...groups.map(({ cat, guidelines }) => {
    const block = cloneTemplate("tpl-cat-block");
    block.querySelector(".cat-no").textContent = cat.id;
    block.querySelector("h2").textContent = cat.name;
    block.querySelector(".cat-jp").textContent = cat.jp;
    block.append(...guidelines.map((G) => guidelineItem(G, currentId)));
    return block;
  }));
}

export function markCurrent(nav, currentId) {
  for (const b of nav.querySelectorAll(".g-item")) b.setAttribute("aria-current", String(b.dataset.id === currentId));
}

export function renderSources(el, sources) {
  setHTML(el, html`${Object.entries(SOURCES).map(([key, src]) => {
    const s = sources[key] ?? {};
    const meta = s.ok
      ? [s.edition, s.lastModified].filter(Boolean).join(" · ")
      : s.pending ? "読み込み中…" : `取得失敗${s.error ? `: ${s.error}` : ""}`;
    return html`<div class="src-row"><span class="dot ${s.ok ? "ok" : "ng"}"></span><span><span class="nm">${src.label}</span><br><span class="meta">${meta}</span><br><a href="${src.url}" target="_blank" rel="noopener" class="mono src-url">${src.url}</a></span></div>`;
  })}`);
}

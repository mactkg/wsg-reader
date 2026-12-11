/* Quick reference: every success criterion as a checklist-style overview.
   The heading and lead are static markup in index.html; this fills #quickList. */
import { html, nothing, render } from "lit-html";

const criterionRow = (c) => html`
  <div class="q-crit"><span class="q-box" aria-hidden="true"></span><div>
    <span class="ct">${c.title}</span>
    ${c.star || c.refs.length ? html`<span class="meta">
      ${c.star ? html`<span class="s">STAR</span>` : nothing}
      ${c.refs.length ? html`<span class="r">REF ${c.refs.length}</span>` : nothing}
    </span>` : nothing}
    <div class="cd">${c.description}</div>
  </div></div>`;

const guidelineBlock = (G) => html`
  <div class="q-g">
    <div class="q-g-head"><span class="no">${G.number}</span><h3>${G.title}</h3><button type="button" data-open=${G.id}>詳細 →</button></div>
    ${G.criteria.map(criterionRow)}
  </div>`;

export function renderQuick(list, groups) {
  render(groups.length ? groups.map(({ cat, guidelines }) => html`
    <section class="q-cat">
      <h2><span class="cat-no">${cat.id}</span><span>${cat.name}</span><span class="cat-jp">${cat.jp}</span></h2>
      ${guidelines.map(guidelineBlock)}
    </section>`) : html`<p class="list-empty">条件に合うガイドラインがありません。</p>`, list);
}

/* Quick reference: every success criterion as a checklist-style overview. */
import { html, cloneTemplate, setHTML } from "../html.js";

function criterionRow(c) {
  const row = cloneTemplate("tpl-q-crit");
  row.querySelector(".ct").textContent = c.title;
  row.querySelector(".cd").textContent = c.description;
  const meta = row.querySelector(".meta");
  if (c.star || c.refs.length) {
    setHTML(meta, html`${c.star && html`<span class="s">STAR</span>`}${c.refs.length > 0 && html`<span class="r">REF ${c.refs.length}</span>`}`);
  } else {
    meta.remove();
  }
  return row;
}

export function renderQuick(wrap, groups) {
  const intro = html`<h1><span class="en">QUICK REFERENCE</span>クイックリファレンス — 達成基準の一覧</h1>
    <p class="lead">公式 Quick Reference と同じく、全ガイドラインの達成基準をカテゴリ順に並べたチェック用の一覧です。内容は本体ガイドライン API のライブデータで、検索・カテゴリ絞り込みがそのまま効きます。各ガイドライン名の「詳細 →」から、STAR・References・IR を統合した詳細を開けます。公式版は <a href="https://w3c.github.io/sustainableweb-ig/docs/quickref.html" target="_blank" rel="noopener">Quick Reference</a> / <a href="https://w3c.github.io/sustainableweb-ig/docs/glance.html" target="_blank" rel="noopener">At a Glance</a> を参照してください。</p>
    ${groups.length === 0 && html`<p class="list-empty">条件に合うガイドラインがありません。</p>`}`;
  setHTML(wrap, intro);
  for (const { cat, guidelines } of groups) {
    const section = cloneTemplate("tpl-q-cat");
    section.querySelector(".cat-no").textContent = cat.id;
    section.querySelector(".cat-name").textContent = cat.name;
    section.querySelector(".cat-jp").textContent = cat.jp;
    for (const G of guidelines) {
      const g = cloneTemplate("tpl-q-g");
      g.querySelector(".no").textContent = G.number;
      g.querySelector("h3").textContent = G.title;
      g.querySelector("[data-open]").dataset.open = G.id;
      g.append(...G.criteria.map(criterionRow));
      section.append(g);
    }
    wrap.append(section);
  }
}

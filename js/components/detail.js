/* Right pane: every visible guideline in one scrolling feed, each with Impact Ratings,
   success criteria (STAR + References) and Benefits. STAR/References panels are
   rendered only while open, so the feed stays light. */
import { html, nothing, render } from "lit-html";
import { flattenNumbered, hostOf } from "../data.js";
import { mdTokens } from "../md.js";
import { icons } from "../icons.js";
import { emptyResult } from "./sidebar.js";

const RATE_JP = { High: "高", Medium: "中", Low: "低", Indeterminate: "不定" };
const TF_JP = { Short: "短期", Medium: "中期", Long: "長期" };
const BENEFIT_JP = {
  Accessibility: "アクセシビリティ", Conversion: "コンバージョン", Economic: "経済",
  Environment: "環境", Operations: "運用", Performance: "パフォーマンス",
  Privacy: "プライバシー", "Social Equity": "社会的公平性", Security: "セキュリティ",
  Transparency: "透明性",
};
const REF_LIMIT = 10;

export const docId = (id) => `g-${id}`;

/* ---------- view state (panels the reader opened) ---------- */
const open = new Set();       // panel ids
const allRefs = new Set();    // panel ids showing every reference
let last = null;              // arguments of the last renderFeed(), for repaints
const repaint = () => last && renderFeed(...last);

/* ---------- small pieces ---------- */
const md = (text) => mdTokens(text).map((t) => {
  switch (t.type) {
    case "link": return html`<a href=${t.href} target="_blank" rel="noopener">${t.text}</a>`;
    case "strong": return html`<strong>${t.text}</strong>`;
    case "em": return html`<em>${t.text}</em>`;
    case "code": return html`<code>${t.text}</code>`;
    default: return t.text;
  }
});

const when = (cond, view) => (cond ? view() : nothing);

function impactPanel(impact) {
  const ir = impact.impactRatings ?? {};
  const pts = impact.points ?? {};
  const score = pts.impactScore;
  const tf = ir.timeframe ?? "";
  const cell = (en, jp) => {
    const rating = ir[en.toLowerCase()] ?? "Indeterminate";
    const p = pts[en.toLowerCase()];
    return html`
      <div class="cell">
        <div class="k">${en}（${jp}）</div>
        <div class="v rate-${rating}"><i></i><span>${rating}</span><span class="rate-jp">${RATE_JP[rating] ?? ""}</span></div>
        ${when(p != null, () => html`<div class="pts">${p} pt</div>`)}
      </div>`;
  };
  return html`
    <section class="panel" aria-label="Impact Ratings">
      <h3>Impact Ratings <span class="en">IR SCORE</span></h3>
      <div class="impact-grid">
        <div class="score-big">
          <div class="num">${score ?? "–"}<small> / 10</small></div>
          <div class="lbl">Impact Score（総合スコア）</div>
          <div class="score-bar"><i style="width: ${(score ?? 0) * 10}%"></i></div>
          ${when(tf, () => html`<span class="tf-chip">効果の時間軸: ${tf}（${TF_JP[tf] ?? ""}）</span>`)}
        </div>
        <div>
          <div class="ppp">${cell("People", "人")}${cell("Planet", "地球環境")}${cell("Prosperity", "繁栄")}</div>
          ${when(impact.rationale, () => html`<p class="rationale"><b>根拠 — RATIONALE</b><br>${impact.rationale}</p>`)}
        </div>
      </div>
    </section>`;
}

function starTest(test) {
  const steps = flattenNumbered(test.procedure);
  return html`
    <div class="star-test">
      ${when(steps.length, () => html`<h6 class="mini-h">TEST（検証手順）</h6><ol class="proc">${steps.map((s) => html`<li>${md(s)}</li>`)}</ol>`)}
      ${when(test.expectedResults, () => html`<p class="expected"><b>期待される結果</b><br>${md(test.expectedResults)}</p>`)}
    </div>`;
}

function starBlock(t) {
  const examples = flattenNumbered(t.examples);
  return html`
    <div class="star-block">
      <h5 class="sub-h star">${icons.star}STAR TECHNIQUE</h5>
      <p class="star-title">${t.title}</p>
      ${when(t.applicability, () => html`<p class="star-appl">${md(t.applicability)}</p>`)}
      <div class="star-body">${flattenNumbered(t.description).map((p) => html`<p>${md(p)}</p>`)}</div>
      ${when(examples.length, () => html`<h6 class="mini-h">EXAMPLES（事例）</h6><ul class="ex-list">${examples.map((e) => html`<li>${md(e)}</li>`)}</ul>`)}
      ${(t.tests ?? []).map(starTest)}
      ${when(t.testSuite, () => html`<a class="ts-link" href=${t.testSuite} target="_blank" rel="noopener">${icons.external} STAR テストスイートで開く</a>`)}
    </div>`;
}

function refsBlock(refs, panelId) {
  const showAll = allRefs.has(panelId) || refs.length <= REF_LIMIT;
  return html`
    <div class="refs-block">
      <h5 class="sub-h refs">${icons.link}REFERENCES（参考資料 ${refs.length}件）</h5>
      <ul class="ref-list">${(showAll ? refs : refs.slice(0, REF_LIMIT)).map((r) => html`
        <li><a href=${r.url} target="_blank" rel="noopener">${icons.link}<span>${r.title}<span class="host">${hostOf(r.url)}</span></span></a></li>`)}
      </ul>
      ${when(!showAll, () => html`<button type="button" class="text-btn more-btn" @click=${() => { allRefs.add(panelId); repaint(); }}>ほか ${refs.length - REF_LIMIT} 件を表示</button>`)}
    </div>`;
}

function togglePanel(panelId) {
  open.has(panelId) ? open.delete(panelId) : open.add(panelId);
  repaint();
}

function criterionCard(c, panelId, starState) {
  const starKnown = starState === "ok";
  const hasPanel = Boolean(c.star || c.refs.length);
  const isOpen = open.has(panelId);
  const label = c.star ? (c.refs.length ? "STAR テクニック ・ References" : "STAR テクニック") : "References";
  return html`
    <section class="crit">
      <div class="crit-head"><h4>${c.title}</h4>
        <div class="badges">
          ${c.star ? html`<span class="badge star">${icons.star}STAR</span>` : when(starKnown, () => html`<span class="badge nostar">STARなし</span>`)}
          ${when(c.refs.length, () => html`<span class="badge refs">${icons.link}Ref ${c.refs.length}</span>`)}
        </div>
      </div>
      <p class="crit-desc">${c.description}</p>
      ${when(!c.star && starKnown, () => html`<p class="star-none" role="note"><span class="star-none-label">STAR: 未提供（原典なし）</span><span class="star-none-desc">この達成基準には STAR テクニックが用意されていません。</span></p>`)}
      ${when(hasPanel, () => html`
        <button type="button" class="crit-toggle" aria-expanded=${isOpen} aria-controls=${panelId} @click=${() => togglePanel(panelId)}>${label} を${isOpen ? "閉じる" : "開く"} ${icons.chevronDown}</button>
        <div class="crit-panel" id=${panelId} ?hidden=${!isOpen}>
          ${when(isOpen && c.star, () => starBlock(c.star))}
          ${when(isOpen && c.refs.length, () => refsBlock(c.refs, panelId))}
        </div>`)}
    </section>`;
}

const benefitsSection = (benefits) => html`
  <div class="benefits">
    <div class="sec-head"><h3>Benefits <span class="en">導入の利点</span></h3></div>
    <p class="benefit-lead">このガイドラインに取り組むことで得られる、持続可能性そのものに限らない利点（説得材料）です。</p>
    <div class="benefit-grid">${benefits.map((b) => html`
      <div class="benefit">
        <div class="bl"><span>${b.label}</span>${when(BENEFIT_JP[b.label], () => html`<span class="jp">${BENEFIT_JP[b.label]}</span>`)}</div>
        <p>${b.text}</p>
      </div>`)}
    </div>
  </div>`;

/** One guideline as an <article id="g-…">. */
function guidelineDoc(G, starState, onTag) {
  const id = docId(G.id);
  const panelIds = G.criteria.map((c, i) => `${id}-c${i}`);
  const expandable = panelIds.filter((_, i) => G.criteria[i].star || G.criteria[i].refs.length);
  const allOpen = expandable.every((p) => open.has(p));
  const expandAll = () => { for (const p of expandable) open.add(p); repaint(); };
  return html`
    <article class="g-doc" id=${id} data-id=${G.id} aria-labelledby="${id}-title">
      <div class="d-cat"><span class="no">${G.number}</span><span>${G.catName}${when(G.catJp, () => `（${G.catJp}）`)}</span></div>
      <h2 class="d-title" id="${id}-title" tabindex="-1">${G.title}</h2>
      ${when(G.subheading, () => html`<p class="d-sub">${G.subheading}</p>`)}
      <div class="d-actions"><a class="spec-link" href=${G.url} target="_blank" rel="noopener">${icons.external}公式仕様でこのガイドラインを開く</a></div>
      ${when(G.tags.length, () => html`<div class="tag-row">${G.tags.map((tag) => html`<button type="button" class="tag" @click=${() => onTag(tag)}>${tag}</button>`)}</div>`)}
      ${when(G.impact, () => impactPanel(G.impact))}
      <div class="sec-head"><h3>達成基準 <span class="en">SUCCESS CRITERIA — ${G.criteria.length}</span></h3>
        ${when(expandable.length && !allOpen, () => html`<button type="button" class="text-btn" @click=${expandAll}>STAR / References をすべて開く</button>`)}
      </div>
      <div class="crits">${G.criteria.map((c, i) => criterionCard(c, panelIds[i], starState))}</div>
      ${when(G.benefits.length, () => benefitsSection(G.benefits))}
    </article>`;
}

/**
 * Render guidelines into the feed, in list order.
 * @param {HTMLElement} feed
 * @param {object[]} guidelines
 * @param {"ok"|"pending"|"failed"} starState
 * @param {{onTag: (tag: string) => void}} handlers
 */
export function renderFeed(feed, guidelines, starState, handlers) {
  last = [feed, guidelines, starState, handlers];
  render(guidelines.length ? guidelines.map((G) => guidelineDoc(G, starState, handlers.onTag)) : emptyResult, feed);
}

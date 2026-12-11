/* Right pane: one guideline with Impact Ratings, success criteria (STAR + References) and Benefits. */
import { html, md, cloneTemplate, toFragment, setHTML } from "../html.js";
import { flattenNumbered, hostOf } from "../data.js";
import { ICON } from "../icons.js";

const RATE_JP = { High: "高", Medium: "中", Low: "低", Indeterminate: "不定" };
const TF_JP = { Short: "短期", Medium: "中期", Long: "長期" };
const BENEFIT_JP = {
  Accessibility: "アクセシビリティ", Conversion: "コンバージョン", Economic: "経済",
  Environment: "環境", Operations: "運用", Performance: "パフォーマンス",
  Privacy: "プライバシー", "Social Equity": "社会的公平性", Security: "セキュリティ",
  Transparency: "透明性",
};
const REF_LIMIT = 10;

function impactPanel(impact) {
  if (!impact) return "";
  const ir = impact.impactRatings ?? {};
  const pts = impact.points ?? {};
  const score = pts.impactScore;
  const cells = [["People", "人"], ["Planet", "地球環境"], ["Prosperity", "繁栄"]].map(([en, jp]) => {
    const val = ir[en.toLowerCase()] ?? "Indeterminate";
    const p = pts[en.toLowerCase()];
    return html`<div class="cell"><div class="k">${en}（${jp}）</div>
      <div class="v rate-${val}"><i></i>${val}<span class="rate-jp">${RATE_JP[val] ?? ""}</span></div>
      ${p != null && html`<div class="pts">${p} pt</div>`}</div>`;
  });
  const tf = ir.timeframe ?? "";
  return html`<section class="panel" aria-label="Impact Ratings">
    <h2>Impact Ratings <span class="en">IR SCORE</span></h2>
    <div class="impact-grid">
      <div class="score-big">
        <div class="num">${score ?? "–"}<small> / 10</small></div>
        <div class="lbl">Impact Score（総合スコア）</div>
        <div class="score-bar"><i style="width:${(score ?? 0) * 10}%"></i></div>
        ${tf && html`<span class="tf-chip">効果の時間軸: ${tf}（${TF_JP[tf] ?? ""}）</span>`}
      </div>
      <div>
        <div class="ppp">${cells}</div>
        ${impact.rationale && html`<p class="rationale"><b>根拠 — RATIONALE</b><br>${impact.rationale}</p>`}
      </div>
    </div>
  </section>`;
}

function starBlock(t) {
  const examples = flattenNumbered(t.examples);
  const tests = (t.tests ?? []).map((test) => {
    const steps = flattenNumbered(test.procedure);
    return html`
      ${steps.length > 0 && html`<h5 class="mini-h">TEST（検証手順）</h5><ol class="proc">${steps.map((s) => html`<li>${md(s)}</li>`)}</ol>`}
      ${test.expectedResults && html`<p class="expected"><b>期待される結果</b><br>${md(test.expectedResults)}</p>`}`;
  });
  return html`<div class="star-block">
    <h4 class="sub-h star">${ICON.star}STAR TECHNIQUE</h4>
    <p class="star-title">${t.title}</p>
    ${t.applicability && html`<p class="star-appl">${md(t.applicability)}</p>`}
    <div class="star-body">${flattenNumbered(t.description).map((p) => html`<p>${md(p)}</p>`)}</div>
    ${examples.length > 0 && html`<h5 class="mini-h">EXAMPLES（事例）</h5><ul class="ex-list">${examples.map((e) => html`<li>${md(e)}</li>`)}</ul>`}
    ${tests}
    ${t.testSuite && html`<a class="ts-link" href="${t.testSuite}" target="_blank" rel="noopener">${ICON.ext} STAR テストスイートで開く</a>`}
  </div>`;
}

function refsBlock(refs) {
  if (!refs.length) return null;
  const block = cloneTemplate("tpl-refs");
  block.querySelector(".refs-count").textContent = `REFERENCES（参考資料 ${refs.length}件）`;
  const list = block.querySelector(".ref-list");
  refs.forEach((r, i) => {
    const li = cloneTemplate("tpl-ref");
    li.hidden = i >= REF_LIMIT;
    const a = li.querySelector("a");
    a.href = r.url;
    li.querySelector(".ref-title").textContent = r.title;
    li.querySelector(".host").textContent = hostOf(r.url);
    list.append(li);
  });
  const more = block.querySelector(".more-btn");
  if (refs.length > REF_LIMIT) more.textContent = `ほか ${refs.length - REF_LIMIT} 件を表示`;
  else more.remove();
  return block;
}

function criterionCard(c, idx, starState) {
  const card = cloneTemplate("tpl-crit");
  card.querySelector("h3").textContent = c.title;
  card.querySelector(".crit-desc").textContent = c.description;
  const starKnown = starState === "ok";
  setHTML(card.querySelector(".badges"), html`
    ${c.star ? html`<span class="badge star">${ICON.star}STAR</span>` : starKnown && html`<span class="badge nostar">STARなし</span>`}
    ${c.refs.length > 0 && html`<span class="badge refs">${ICON.ref}Ref ${c.refs.length}</span>`}`);
  if (!c.star && starKnown) card.querySelector(".star-none").hidden = false;
  else card.querySelector(".star-none").remove();

  const toggle = card.querySelector(".crit-toggle");
  const panel = card.querySelector(".crit-panel");
  if (c.star || c.refs.length) {
    const label = c.star ? (c.refs.length ? "STAR テクニック ・ References" : "STAR テクニック") : "References";
    toggle.prepend(`${label} を開く `);
    panel.id = `crit-panel-${idx}`;
    toggle.setAttribute("aria-controls", panel.id);
    if (c.star) panel.append(toFragment(starBlock(c.star)));
    const refs = refsBlock(c.refs);
    if (refs) panel.append(refs);
  } else {
    toggle.remove();
    panel.remove();
  }
  return card;
}

function benefitsSection(benefits) {
  if (!benefits.length) return "";
  return html`<div class="sec-head"><h2>Benefits <span class="en">導入の利点</span></h2></div>
    <p class="benefit-lead">このガイドラインに取り組むことで得られる、持続可能性そのものに限らない利点（説得材料）です。</p>
    <div class="benefit-grid">${benefits.map((b) => html`<div class="benefit">
      <div class="bl">${b.label}${BENEFIT_JP[b.label] && html`<span class="jp">${BENEFIT_JP[b.label]}</span>`}</div>
      <p>${b.text}</p></div>`)}</div>`;
}

const pnButton = (G, dir, label) => G
  ? html`<button type="button" class="pn-btn ${dir}" data-goto="${G.id}"><span class="dir">${dir === "prev" ? "← " : ""}${label} · ${G.number}${dir === "next" ? " →" : ""}</span><span class="t">${G.title}</span></button>`
  : html`<span class="pn-btn disabled" aria-hidden="true"></span>`;

/**
 * @param {HTMLElement} pane
 * @param {object} G guideline
 * @param {{prev?: object, next?: object, starState: "ok"|"pending"|"failed"}} ctx
 */
export function renderDetail(pane, G, { prev, next, starState }) {
  const hasPanels = G.criteria.some((c) => c.star || c.refs.length);
  const head = html`
    <button type="button" class="back-btn" data-action="back">${ICON.back}一覧に戻る</button>
    <div class="d-cat"><span class="no">${G.number}</span><span>${G.catName}${G.catJp && html`（${G.catJp}）`}</span></div>
    <h1 class="d-title" id="detailTitle" tabindex="-1">${G.title}</h1>
    ${G.subheading && html`<p class="d-sub">${G.subheading}</p>`}
    <div class="d-actions"><a class="spec-link" href="${G.url}" target="_blank" rel="noopener">${ICON.ext}公式仕様でこのガイドラインを開く</a></div>
    ${G.tags.length > 0 && html`<div class="tag-row">${G.tags.map((t) => html`<button type="button" class="tag" data-tag="${t}">${t}</button>`)}</div>`}
    ${impactPanel(G.impact)}
    <div class="sec-head"><h2>達成基準 <span class="en">SUCCESS CRITERIA — ${G.criteria.length}</span></h2>
      ${hasPanels && html`<button type="button" class="text-btn" data-action="expand-all">STAR / References をすべて開く</button>`}</div>`;
  const foot = html`${benefitsSection(G.benefits)}
    <div class="prevnext">${pnButton(prev, "prev", "前のガイドライン")}${pnButton(next, "next", "次のガイドライン")}</div>`;
  pane.replaceChildren(
    toFragment(head),
    ...G.criteria.map((c, i) => criterionCard(c, i, starState)),
    toFragment(foot),
  );
}

/** Click handling for the detail pane (event delegation; wired once). */
export function wireDetail(pane, { onBack, onTag, onGoto }) {
  pane.addEventListener("click", (ev) => {
    const target = ev.target.closest("button");
    if (!target || !pane.contains(target)) return;
    if (target.classList.contains("crit-toggle")) {
      const open = target.getAttribute("aria-expanded") === "true";
      target.setAttribute("aria-expanded", String(!open));
      document.getElementById(target.getAttribute("aria-controls")).hidden = open;
    } else if (target.classList.contains("more-btn")) {
      for (const li of target.closest(".refs-block").querySelectorAll(".ref-list li[hidden]")) li.hidden = false;
      target.remove();
    } else if (target.dataset.action === "expand-all") {
      for (const btn of pane.querySelectorAll(".crit-toggle")) {
        btn.setAttribute("aria-expanded", "true");
        document.getElementById(btn.getAttribute("aria-controls")).hidden = false;
      }
      target.remove();
    } else if (target.dataset.action === "back") onBack();
    else if (target.dataset.tag) onTag(target.dataset.tag);
    else if (target.dataset.goto) onGoto(target.dataset.goto);
  });
}

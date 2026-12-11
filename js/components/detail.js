/* Right pane: one guideline with Impact Ratings, success criteria (STAR + References) and Benefits. */
import { clone, cloneEach, fill, parts, part, mdElement } from "../dom.js";
import { flattenNumbered, hostOf } from "../data.js";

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
  const ir = impact.impactRatings ?? {};
  const pts = impact.points ?? {};
  const score = pts.impactScore;
  const tf = ir.timeframe ?? "";
  const panel = fill(clone("tpl-impact"), {
    score: score ?? "–",
    timeframe: `${tf}（${TF_JP[tf] ?? ""}）`,
    rationale: impact.rationale,
  });
  parts(panel, { timeframe: Boolean(tf), rationale: Boolean(impact.rationale) });
  panel.querySelector(".score-bar i").style.width = `${(score ?? 0) * 10}%`;
  const cells = [["People", "人"], ["Planet", "地球環境"], ["Prosperity", "繁栄"]];
  panel.querySelector(".ppp").append(...cloneEach("tpl-ppp-cell", cells, (cell, [en, jp]) => {
    const rating = ir[en.toLowerCase()] ?? "Indeterminate";
    const p = pts[en.toLowerCase()];
    cell.querySelector(".v").classList.add(`rate-${rating}`);
    fill(cell, { key: `${en}（${jp}）`, rating, "rating-jp": RATE_JP[rating] ?? "", pts: p });
    return parts(cell, { pts: p != null });
  }));
  return panel;
}

function starBlock(t) {
  const block = fill(clone("tpl-star"), { title: t.title });
  const examples = flattenNumbered(t.examples);
  parts(block, { applicability: Boolean(t.applicability), examples: examples.length > 0, "test-suite": Boolean(t.testSuite) });
  if (t.applicability) part(block, "applicability").replaceWith(Object.assign(mdElement("p", t.applicability), { className: "star-appl" }));
  block.querySelector(".star-body").append(...flattenNumbered(t.description).map((p) => mdElement("p", p)));
  block.querySelector(".ex-list")?.append(...examples.map((e) => mdElement("li", e)));
  block.querySelector(".star-tests").append(...cloneEach("tpl-star-test", t.tests ?? [], (node, test) => {
    const steps = flattenNumbered(test.procedure);
    parts(node, { steps: steps.length > 0, expected: Boolean(test.expectedResults) });
    node.querySelector(".proc")?.append(...steps.map((s) => mdElement("li", s)));
    node.querySelector(".expected-text")?.replaceWith(mdElement("span", test.expectedResults));
    return node;
  }));
  if (t.testSuite) block.querySelector(".ts-link").href = t.testSuite;
  return block;
}

function refsBlock(refs) {
  const block = fill(clone("tpl-refs"), { count: refs.length, more: refs.length - REF_LIMIT });
  parts(block, { more: refs.length > REF_LIMIT });
  block.querySelector(".ref-list").append(...cloneEach("tpl-ref", refs, (li, r, i) => {
    li.hidden = i >= REF_LIMIT;
    li.querySelector("a").href = r.url;
    return fill(li, { title: r.title, host: hostOf(r.url) });
  }));
  return block;
}

function criterionCard(c, idx, starState) {
  const card = clone("tpl-crit");
  const starKnown = starState === "ok";
  const hasPanel = Boolean(c.star || c.refs.length);
  fill(card, {
    title: c.title,
    description: c.description,
    refs: c.refs.length,
    toggle: c.star ? (c.refs.length ? "STAR テクニック ・ References" : "STAR テクニック") : "References",
  });
  parts(card, {
    star: Boolean(c.star),
    nostar: !c.star && starKnown,
    refs: c.refs.length > 0,
    "star-none": !c.star && starKnown,
    panel: hasPanel,
  });
  if (hasPanel) {
    const panel = card.querySelector(".crit-panel");
    panel.id = `crit-panel-${idx}`;
    card.querySelector(".crit-toggle").setAttribute("aria-controls", panel.id);
    if (c.star) panel.append(starBlock(c.star));
    if (c.refs.length) panel.append(refsBlock(c.refs));
  }
  return card;
}

function benefitsSection(benefits) {
  const section = clone("tpl-benefits");
  section.querySelector(".benefit-grid").append(...cloneEach("tpl-benefit", benefits, (node, b) => {
    fill(node, { label: b.label, jp: BENEFIT_JP[b.label], text: b.text });
    return parts(node, { jp: Boolean(BENEFIT_JP[b.label]) });
  }));
  return section;
}

function pnButton(G, dir, label) {
  if (!G) return clone("tpl-pn-empty");
  const btn = clone("tpl-pn-btn");
  btn.classList.add(dir);
  btn.dataset.goto = G.id;
  const dirText = dir === "prev" ? `← ${label} · ${G.number}` : `${label} · ${G.number} →`;
  return fill(btn, { dir: dirText, title: G.title });
}

function detailHead(G) {
  const head = clone("tpl-detail-head");
  fill(head, { no: G.number, cat: G.catName, "cat-jp": G.catJp, title: G.title, sub: G.subheading, crits: G.criteria.length });
  parts(head, {
    "cat-jp": Boolean(G.catJp),
    sub: Boolean(G.subheading),
    tags: G.tags.length > 0,
    impact: Boolean(G.impact),
    "expand-all": G.criteria.some((c) => c.star || c.refs.length),
  });
  head.querySelector(".spec-link").href = G.url;
  part(head, "tags")?.append(...cloneEach("tpl-tag", G.tags, (btn, tag) => {
    btn.dataset.tag = tag;
    btn.textContent = tag;
    return btn;
  }));
  if (G.impact) part(head, "impact").replaceWith(impactPanel(G.impact));
  return head;
}

/**
 * @param {HTMLElement} pane
 * @param {object} G guideline
 * @param {{prev?: object, next?: object, starState: "ok"|"pending"|"failed"}} ctx
 */
export function renderDetail(pane, G, { prev, next, starState }) {
  const prevnext = clone("tpl-prevnext");
  prevnext.append(pnButton(prev, "prev", "前のガイドライン"), pnButton(next, "next", "次のガイドライン"));
  pane.replaceChildren(
    ...detailHead(G).childNodes,
    ...G.criteria.map((c, i) => criterionCard(c, i, starState)),
    ...(G.benefits.length ? [benefitsSection(G.benefits)] : []),
    prevnext,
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

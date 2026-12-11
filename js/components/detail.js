/* Right pane: every visible guideline in one scrolling feed, each with Impact Ratings,
   success criteria (STAR + References) and Benefits. STAR/References panels are built
   only when first opened, so the feed stays light. */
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

/** Panel builders, keyed by the toggle button; run once on first open. */
const pendingPanels = new WeakMap();

function openPanel(toggle) {
  const panel = document.getElementById(toggle.getAttribute("aria-controls"));
  const build = pendingPanels.get(toggle);
  if (build) {
    panel.append(...build());
    pendingPanels.delete(toggle);
  }
  toggle.setAttribute("aria-expanded", "true");
  panel.hidden = false;
}

function criterionCard(c, panelId, starState) {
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
    const toggle = card.querySelector(".crit-toggle");
    card.querySelector(".crit-panel").id = panelId;
    toggle.setAttribute("aria-controls", panelId);
    pendingPanels.set(toggle, () => [...(c.star ? [starBlock(c.star)] : []), ...(c.refs.length ? [refsBlock(c.refs)] : [])]);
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

/** One guideline as an <article id="g-…">. */
function guidelineDoc(G, starState) {
  const doc = clone("tpl-g-doc");
  doc.id = docId(G.id);
  doc.dataset.id = G.id;
  fill(doc, { no: G.number, cat: G.catName, "cat-jp": G.catJp, title: G.title, sub: G.subheading, crits: G.criteria.length });
  parts(doc, {
    "cat-jp": Boolean(G.catJp),
    sub: Boolean(G.subheading),
    tags: G.tags.length > 0,
    impact: Boolean(G.impact),
    "expand-all": G.criteria.some((c) => c.star || c.refs.length),
  });
  const title = doc.querySelector(".d-title");
  title.id = `${doc.id}-title`;
  doc.setAttribute("aria-labelledby", title.id);
  doc.querySelector(".spec-link").href = G.url;
  part(doc, "tags")?.append(...cloneEach("tpl-tag", G.tags, (btn, tag) => {
    btn.dataset.tag = tag;
    btn.textContent = tag;
    return btn;
  }));
  if (G.impact) part(doc, "impact").replaceWith(impactPanel(G.impact));
  doc.querySelector(".crits").append(...G.criteria.map((c, i) => criterionCard(c, `${doc.id}-c${i}`, starState)));
  if (G.benefits.length) doc.append(benefitsSection(G.benefits));
  return doc;
}

export const docId = (id) => `g-${id}`;

/**
 * Render guidelines into the feed, in list order.
 * @param {HTMLElement} feed
 * @param {object[]} guidelines
 * @param {"ok"|"pending"|"failed"} starState
 */
export function renderFeed(feed, guidelines, starState) {
  if (!guidelines.length) {
    feed.replaceChildren(clone("tpl-list-empty"));
    return;
  }
  feed.replaceChildren(...guidelines.map((G) => guidelineDoc(G, starState)));
}

/** Click handling for the detail pane (event delegation; wired once). */
export function wireDetail(pane, { onBack, onTag }) {
  pane.addEventListener("click", (ev) => {
    const target = ev.target.closest("button");
    if (!target || !pane.contains(target)) return;
    if (target.classList.contains("crit-toggle")) {
      if (target.getAttribute("aria-expanded") === "true") {
        target.setAttribute("aria-expanded", "false");
        document.getElementById(target.getAttribute("aria-controls")).hidden = true;
      } else openPanel(target);
    } else if (target.classList.contains("more-btn")) {
      for (const li of target.closest(".refs-block").querySelectorAll(".ref-list li[hidden]")) li.hidden = false;
      target.remove();
    } else if (target.dataset.action === "expand-all") {
      for (const btn of target.closest(".g-doc").querySelectorAll(".crit-toggle")) openPanel(btn);
      target.remove();
    } else if (target.dataset.action === "back") onBack();
    else if (target.dataset.tag) onTag(target.dataset.tag);
  });
}

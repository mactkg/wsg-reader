import { test } from "node:test";
import assert from "node:assert/strict";
import { buildModel, flattenNumbered, matches, visibleGroups, STAR_ID_ALIASES } from "../js/data.js";

const data = {
  guidelines: { category: [
    { id: 1, name: "Introduction", guidelines: [] },
    { id: 2, name: "User Experience Design", shortName: "UX Design", guidelines: [
      { id: "use-optimized-web-typography", url: "https://w3.org/x#t", guideline: "Use optimized web typography", tags: ["Fonts"],
        criteria: [
          { id: "pre-installed-typefaces", title: "Pre-installed typefaces", description: "Use system fonts" },
          { id: "avoid-overburdening", title: "Avoid overburdening", description: "Keep it light" },
        ] },
      { id: "avoid-unwanted-notifications", guideline: "Avoid unwanted notifications", criteria: [] },
    ] },
  ] },
  enriched: { category: [{ guidelines: [
    { id: "use-optimized-web-typography", benefits: [{ Performance: "Faster" }],
      criteria: [{ title: "Pre-installed typefaces", resources: [{ "MDN": "https://developer.mozilla.org/x" }, { "Blog": "https://www.example.com/y" }] }] },
  ] }] },
  impact: { category: [{ guidelines: [
    { id: "https://w3.org/TR/wsg/#use-optimized-web-typography", points: { impactScore: 8 } },
    { id: "https://w3.org/TR/wsg/#avoid-unwanted-notifications", points: { impactScore: 3 } },
  ] }] },
  star: { category: [{ techniques: [
    { id: "pre-installed-typefaces", title: "Use system fonts" },
    { id: "avoiding-overburdening", title: "Old-ID technique" },
  ] }] },
};

test("joins guidelines with impact, enriched data and STAR", () => {
  const m = buildModel(data);
  assert.equal(m.cats.length, 1, "empty categories are skipped");
  assert.equal(m.all.length, 2);
  const G = m.byId.get("use-optimized-web-typography");
  assert.equal(G.number, "2.1");
  assert.equal(G.score, 8);
  assert.deepEqual(G.benefits, [{ label: "Performance", text: "Faster" }]);
  assert.equal(G.criteria[0].refs.length, 2);
  assert.equal(G.refCount, 2);
  assert.equal(G.starCount, 2);
  assert.equal(m.matchedStar, 2);
  assert.equal(m.starTotal, 2);
});

test("STAR old IDs join through the alias table", () => {
  assert.equal(STAR_ID_ALIASES["avoiding-overburdening"], "avoid-overburdening");
  const G = buildModel(data).byId.get("use-optimized-web-typography");
  assert.equal(G.criteria[1].star.title, "Old-ID technique");
});

test("works with only the core sources (deferred data not loaded yet)", () => {
  const m = buildModel({ guidelines: data.guidelines, impact: data.impact });
  const G = m.byId.get("use-optimized-web-typography");
  assert.equal(G.refCount, 0);
  assert.equal(G.starCount, 0);
  assert.deepEqual(G.benefits, []);
});

test("flattenNumbered orders numbered keys numerically", () => {
  assert.deepEqual(flattenNumbered([{ 10: "c", 2: "b", 1: "a" }]), ["a", "b", "c"]);
  assert.deepEqual(flattenNumbered(null), []);
});

test("search, filters and score sort", () => {
  const m = buildModel(data);
  const G = m.byId.get("use-optimized-web-typography");
  assert.ok(matches(G, { query: "system fonts" }), "matches criterion description");
  assert.ok(!matches(G, { tagFilter: "Privacy" }));
  assert.ok(!matches(G, { catFilter: "3" }));
  const [grp] = visibleGroups(m, {}, true);
  assert.deepEqual(grp.guidelines.map((g) => g.score), [8, 3]);
});

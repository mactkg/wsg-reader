/* Data sources and the join. No DOM access here, so it runs under `node --test`. */

export const SOURCES = {
  guidelines: { label: "本体ガイドライン", url: "https://w3c.github.io/sustainableweb-wsg/guidelines.json", deferred: false },
  enriched: { label: "Benefits / References 収録版", url: "https://w3c.github.io/sustainableweb-ig/docs/guidelines.json", deferred: true },
  impact: { label: "Impact Ratings (IR)", url: "https://w3c.github.io/sustainableweb-impact/impact.json", deferred: false },
  star: { label: "STAR テクニック", url: "https://w3c.github.io/sustainableweb-ig/docs/star.json", deferred: true },
};

export const CAT_JP = { 2: "UXデザイン", 3: "Web開発", 4: "ホスティング・インフラ・システム", 5: "ビジネス戦略・プロダクトマネジメント" };

/* STAR (old ID) -> current criterion ID in guidelines.json. The spec anchors / STAR still use
   the old IDs for these 4 criteria; if upstream fixes the JSON, the aliases stop matching. */
export const STAR_ID_ALIASES = {
  "avoiding-overburdening": "avoid-overburdening",
  "printed-documents": "printing-documents",
  "optimized-documents": "optimize-documents",
  "optimized-delivery": "optimize-delivery",
};

export async function fetchJSON(url, { timeout = 25000 } = {}) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export const hostOf = (url) => {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
};

/** STAR description/examples/procedure: nested {"1": "...", "2": "..."} -> ordered strings */
export function flattenNumbered(node) {
  if (node == null) return [];
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) return node.flatMap(flattenNumbered);
  if (typeof node === "object") {
    const keys = Object.keys(node).sort((a, b) => {
      const na = Number.parseInt(a, 10), nb = Number.parseInt(b, 10);
      return Number.isNaN(na) || Number.isNaN(nb) ? (a < b ? -1 : 1) : na - nb;
    });
    return keys.flatMap((k) => flattenNumbered(node[k]));
  }
  return [];
}

/** [{label: text}, …] -> [{key, value}, …] */
const flattenPairs = (list) =>
  (list ?? []).flatMap((obj) => (obj && typeof obj === "object" ? Object.entries(obj) : []));

const guidelinesOf = (data) => (data?.category ?? []).flatMap((c) => c.guidelines ?? []);

/**
 * Join the sources into the view model.
 * @param {{guidelines: object, enriched?: object, impact?: object, star?: object}} data
 */
export function buildModel(data) {
  const enrichById = new Map(
    guidelinesOf(data.enriched).map((g) => {
      const refsByTitle = new Map();
      (g.criteria ?? []).forEach((cr, idx) => {
        const links = flattenPairs(cr.resources).map(([title, url]) => ({ title, url }));
        refsByTitle.set(cr.title, links);
        refsByTitle.set(`#${idx}`, links);
      });
      const benefits = flattenPairs(g.benefits).map(([label, text]) => ({ label, text }));
      return [g.id, { benefits, refsByTitle }];
    }),
  );

  /* impact: id is a full URL; key by fragment */
  const impactById = new Map(
    guidelinesOf(data.impact)
      .map((g) => [String(g.id ?? "").split("#").pop(), g])
      .filter(([frag]) => frag),
  );

  const starByCritId = new Map();
  let starTotal = 0;
  for (const c of data.star?.category ?? []) {
    for (const t of c.techniques ?? []) {
      const id = STAR_ID_ALIASES[t.id] ?? t.id;
      starByCritId.set(id, t);
      if (id !== t.id && !starByCritId.has(t.id)) starByCritId.set(t.id, t);
      starTotal++;
    }
  }

  const cats = [];
  const all = [];
  const byId = new Map();
  for (const c of data.guidelines?.category ?? []) {
    if (!c.guidelines?.length) continue;
    const cat = { id: String(c.id), name: c.name, shortName: c.shortName ?? c.name, jp: CAT_JP[c.id] ?? "", guidelines: [] };
    c.guidelines.forEach((g, gi) => {
      const en = enrichById.get(g.id) ?? { benefits: [], refsByTitle: new Map() };
      const criteria = (g.criteria ?? []).map((cr, ci) => ({
        id: cr.id, url: cr.url, title: cr.title, description: cr.description,
        refs: en.refsByTitle.get(cr.title) ?? en.refsByTitle.get(`#${ci}`) ?? [],
        star: starByCritId.get(cr.id) ?? null,
      }));
      const impact = impactById.get(g.id) ?? null;
      const G = {
        id: g.id, url: g.url, title: g.guideline, subheading: g.subheading ?? "",
        tags: g.tags ?? [], criteria, benefits: en.benefits, impact,
        catId: cat.id, catName: cat.name, catJp: cat.jp, number: `${cat.id}.${gi + 1}`,
        starCount: criteria.filter((x) => x.star).length,
        refCount: criteria.reduce((n, x) => n + x.refs.length, 0),
        score: impact?.points?.impactScore ?? null,
      };
      cat.guidelines.push(G);
      all.push(G);
      byId.set(G.id, G);
    });
    cats.push(cat);
  }
  const matchedStar = all.reduce((n, g) => n + g.starCount, 0);
  return { cats, all, byId, starTotal, matchedStar };
}

/** Text search + category/tag filter. */
export function matches(G, { query = "", catFilter = "all", tagFilter = null } = {}) {
  if (catFilter !== "all" && G.catId !== catFilter) return false;
  if (tagFilter && !G.tags.includes(tagFilter)) return false;
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [G.title, G.subheading, G.number, G.tags.join(" "), ...G.criteria.flatMap((c) => [c.title, c.description])];
  return hay.join("\n").toLowerCase().includes(q);
}

export function visibleGroups(model, filters, sortByScore = false) {
  return model.cats
    .map((cat) => {
      let guidelines = cat.guidelines.filter((g) => matches(g, filters));
      if (sortByScore) guidelines = guidelines.toSorted((a, b) => (b.score ?? 0) - (a.score ?? 0));
      return { cat, guidelines };
    })
    .filter((x) => x.guidelines.length > 0);
}

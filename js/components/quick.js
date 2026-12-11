/* Quick reference: every success criterion as a checklist-style overview.
   The heading and lead are static markup in index.html; this fills #quickList. */
import { clone, cloneEach, fill, parts } from "../dom.js";

const criterionRow = (row, c) => {
  fill(row, { title: c.title, description: c.description, refs: c.refs.length });
  return parts(row, { meta: Boolean(c.star || c.refs.length), star: Boolean(c.star), refs: c.refs.length > 0 });
};

export function renderQuick(list, groups) {
  if (!groups.length) {
    list.replaceChildren(clone("tpl-q-empty"));
    return;
  }
  list.replaceChildren(...groups.map(({ cat, guidelines }) => {
    const section = fill(clone("tpl-q-cat"), { no: cat.id, name: cat.name, jp: cat.jp });
    section.append(...cloneEach("tpl-q-g", guidelines, (g, G) => {
      fill(g, { no: G.number, title: G.title });
      g.querySelector("[data-open]").dataset.open = G.id;
      g.append(...cloneEach("tpl-q-crit", G.criteria, criterionRow));
      return g;
    }));
    return section;
  }));
}

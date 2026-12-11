/* DOM helpers for <template>-based components.
   Markup lives in index.html as <template id="tpl-…">. Components clone a template,
   put text into [data-slot] elements with textContent, and remove [data-part]
   blocks that don't apply. External JSON text never reaches innerHTML, except
   STAR's markdown, which md() escapes first. */

/** Clone the first element of <template id="…">. */
export const clone = (id) => document.getElementById(id).content.firstElementChild.cloneNode(true);

/** Elements matching a selector, including root itself. */
const within = (root, selector) => [...(root.matches(selector) ? [root] : []), ...root.querySelectorAll(selector)];

/** Set textContent of every [data-slot=name]. */
export function fill(root, slots) {
  for (const [name, value] of Object.entries(slots)) {
    for (const node of within(root, `[data-slot="${name}"]`)) node.textContent = String(value ?? "");
  }
  return root;
}

/** Keep or remove each [data-part=name] block. */
export function parts(root, flags) {
  for (const [name, keep] of Object.entries(flags)) {
    if (!keep) for (const node of within(root, `[data-part="${name}"]`)) node.remove();
  }
  return root;
}

/** First [data-part=name] element (the container to append into). */
export const part = (root, name) => root.querySelector(`[data-part="${name}"]`);

/** Clone a template once per item and fill it. */
export const cloneEach = (id, items, build) => items.map((item, i) => build(clone(id), item, i));

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** Minimal markdown for STAR text: [text](https://…), **bold**, *italic*, `code`.
    Escapes first, so only these four constructs become markup; links must be http(s). */
export function mdToHTML(text) {
  return escapeHTML(text)
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (_, label, url) => `<a href="${url}" target="_blank" rel="noopener">${label}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

/** Create an element whose content is STAR markdown. */
export function mdElement(tag, text) {
  const el = document.createElement(tag);
  el.innerHTML = mdToHTML(text);
  return el;
}

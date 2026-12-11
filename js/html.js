/* Safe HTML building: values interpolated into html`` are escaped unless they are
   themselves SafeHTML (built by html``, raw() or md()). External JSON text must only
   reach the DOM through html``, md() or textContent. */

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);

class SafeHTML {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

/** Trusted markup written in this codebase (icons etc.). Never pass external data. */
export const raw = (markup) => new SafeHTML(String(markup));

const renderValue = (v) => {
  if (v == null || v === false) return "";
  if (v instanceof SafeHTML) return v.value;
  if (Array.isArray(v)) return v.map(renderValue).join("");
  return escapeHTML(v);
};

export const html = (strings, ...values) =>
  new SafeHTML(strings.reduce((out, s, i) => out + s + (i < values.length ? renderValue(values[i]) : ""), ""));

/** Parse SafeHTML into a DocumentFragment. */
export function toFragment(safe) {
  const t = document.createElement("template");
  t.innerHTML = renderValue(safe);
  return t.content;
}

/** Clone the first element of a <template id="..."> */
export const cloneTemplate = (id) => document.getElementById(id).content.firstElementChild.cloneNode(true);

/** Minimal markdown for STAR text: [text](https://…), **bold**, *italic*, `code`. Escapes first. */
export function md(text) {
  let t = escapeHTML(text);
  t = t.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g,
    (_, label, url) => `<a href="${url}" target="_blank" rel="noopener">${label}</a>`);
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  t = t.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  t = t.replace(/`([^`]+)`/g, "<code>$1</code>");
  return new SafeHTML(t);
}

/** Replace an element's children with SafeHTML. */
export const setHTML = (el, safe) => { el.replaceChildren(toFragment(safe)); };

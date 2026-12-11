/* Minimal markdown used by STAR text: [text](https://…), **bold**, *italic*, `code`.
   Returns tokens, not HTML: components turn them into lit-html templates, so text is
   never parsed as markup. Links are only produced for http(s) URLs. */
const PATTERN = /\[([^\]]+)\]\((https?:[^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\n]+)\*|`([^`]+)`/g;

/** @returns {Array<{type: "text"|"link"|"strong"|"em"|"code", text: string, href?: string}>} */
export function mdTokens(source) {
  const text = String(source ?? "");
  const tokens = [];
  let last = 0;
  for (const m of text.matchAll(PATTERN)) {
    if (m.index > last) tokens.push({ type: "text", text: text.slice(last, m.index) });
    const [, label, href, strong, em, code] = m;
    if (label) tokens.push({ type: "link", text: label, href });
    else if (strong) tokens.push({ type: "strong", text: strong });
    else if (em) tokens.push({ type: "em", text: em });
    else tokens.push({ type: "code", text: code });
    last = m.index + m[0].length;
  }
  if (last < text.length) tokens.push({ type: "text", text: text.slice(last) });
  return tokens;
}

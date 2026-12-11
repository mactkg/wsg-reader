import { test } from "node:test";
import assert from "node:assert/strict";
import { html, md, raw } from "../js/html.js";

test("html`` escapes interpolated values", () => {
  const evil = '<img src=x onerror="alert(1)">';
  assert.equal(String(html`<p title="${evil}">${evil}</p>`),
    '<p title="&lt;img src=x onerror=&quot;alert(1)&quot;&gt;">&lt;img src=x onerror=&quot;alert(1)&quot;&gt;</p>');
});

test("nested html``, arrays and raw() are not double-escaped; false/null render nothing", () => {
  const items = ["a&b", "c"].map((x) => html`<li>${x}</li>`);
  assert.equal(String(html`<ul>${items}</ul>${false}${null}${raw("<hr>")}`), "<ul><li>a&amp;b</li><li>c</li></ul><hr>");
});

test("md() only links http(s) URLs and escapes everything else", () => {
  assert.equal(String(md("see [MDN](https://developer.mozilla.org/)")),
    'see <a href="https://developer.mozilla.org/" target="_blank" rel="noopener">MDN</a>');
  assert.equal(String(md("[x](javascript:alert(1)) <b>")), "[x](javascript:alert(1)) &lt;b&gt;");
});

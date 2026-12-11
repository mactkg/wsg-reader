import { test } from "node:test";
import assert from "node:assert/strict";
import { escapeHTML, mdToHTML } from "../js/dom.js";

test("escapeHTML escapes all markup characters", () => {
  assert.equal(escapeHTML('<img src=x onerror="alert(1)">&\''), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;&#39;");
  assert.equal(escapeHTML(null), "");
});

test("mdToHTML links only http(s) URLs and escapes everything else", () => {
  assert.equal(mdToHTML("see [MDN](https://developer.mozilla.org/)"),
    'see <a href="https://developer.mozilla.org/" target="_blank" rel="noopener">MDN</a>');
  assert.equal(mdToHTML("[x](javascript:alert(1)) <b>"), "[x](javascript:alert(1)) &lt;b&gt;");
});

test("mdToHTML handles bold, italic and code", () => {
  assert.equal(mdToHTML("**a** *b* `<c>`"), "<strong>a</strong> <em>b</em> <code>&lt;c&gt;</code>");
});

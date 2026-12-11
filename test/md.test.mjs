import { test } from "node:test";
import assert from "node:assert/strict";
import { mdTokens } from "../js/md.js";

test("links only http(s) URLs", () => {
  assert.deepEqual(mdTokens("see [MDN](https://developer.mozilla.org/)"),
    [{ type: "text", text: "see " }, { type: "link", text: "MDN", href: "https://developer.mozilla.org/" }]);
  assert.deepEqual(mdTokens("[x](javascript:alert(1))"), [{ type: "text", text: "[x](javascript:alert(1))" }]);
});

test("markup in the source stays text", () => {
  assert.deepEqual(mdTokens('<img src=x onerror="alert(1)">'), [{ type: "text", text: '<img src=x onerror="alert(1)">' }]);
});

test("bold, italic and code", () => {
  assert.deepEqual(mdTokens("**a** *b* `<c>`").map((t) => [t.type, t.text]),
    [["strong", "a"], ["text", " "], ["em", "b"], ["text", " "], ["code", "<c>"]]);
  assert.deepEqual(mdTokens(null), []);
});

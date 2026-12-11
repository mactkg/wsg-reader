# WSG Reader

> **Built with AI**
> This site was built with AI: the first version was generated with **Muse**, and the WSG
> conformance check, fixes and deployment setup were done with **Claude**. It is an unofficial
> prototype and may contain errors; always check the official
> [WSG specification](https://www.w3.org/TR/web-sustainability-guidelines/).
> このサイトは AI を使って作りました。最初の生成は **Muse**、WSG 適合チェック・修正・デプロイ設定は **Claude** で行いました。W3C の公式出版物ではなく、誤りを含む可能性があります。
> 正確な内容は公式の WSG 仕様を確認してください。

A readable viewer for the [Web Sustainability Guidelines (WSG)](https://www.w3.org/TR/web-sustainability-guidelines/),
integrating, for each guideline:

- **STAR** (Sustainable Tooling And Reporting) techniques, per success criterion
- **References** (WSG Resources), per success criterion
- **Impact Ratings** (People / Planet / Prosperity, timeframe, score and rationale)
- **Benefits**
- **Quick Reference** (all success criteria as a checklist-style overview)

Search, category/tag filters, sorting by Impact Rating score, and a random-guideline
view are included. The layout is mobile-friendly.

## How it works

A static site with no build step and no dependencies. Nothing is baked in: on every load it
fetches the official W3C JSON APIs and joins them in the browser by guideline ID and
success-criterion ID, so updates to the guidelines are reflected automatically.

Data sources (all fetched live, CORS-enabled):

- WSG: https://w3c.github.io/sustainableweb-wsg/guidelines.json
- Impact Ratings: https://w3c.github.io/sustainableweb-impact/impact.json
- STAR: https://w3c.github.io/sustainableweb-ig/docs/star.json
- Benefits / References: WSG supplementary documents in
  https://github.com/w3c/sustainableweb-ig (docs/)

Note: 4 STAR techniques are joined via a small ID-alias table in the viewer, because
`guidelines.json` currently uses IDs for those 4 criteria that differ from the
specification anchors (see w3c/sustainableweb-wsg). The aliases become unused once
that is fixed upstream. Criteria with no STAR technique are labelled as such.

### Code layout

| Path | Role |
|---|---|
| `index.html` | Page markup and the `<template>` elements that components clone |
| `styles.css` | All styles; colour tokens use `light-dark()` |
| `js/main.js` | State, loading, event wiring (event delegation, set up once) |
| `js/data.js` | Data sources, fetching, and the join (no DOM, so it is unit-tested) |
| `js/dom.js` | Template helpers: `clone()` a `<template>`, `fill()` `[data-slot]` text, keep/drop `[data-part]` blocks; `mdToHTML()` for STAR text |
| `js/components/` | `sidebar.js`, `detail.js`, `quick.js`: render functions for each part of the page |
| `test/` | `node --test` unit tests for the join and for escaping |

Rules: all markup (including SVG icons) lives in `<template>` elements in `index.html`; JS only
clones them and fills `[data-slot]` elements. Text from the W3C JSON reaches the page only through
`textContent`, or `mdToHTML()` for STAR text (which escapes first and only links `http(s)` URLs). The module graph
is one level deep and every module is listed with `<link rel="modulepreload">`, so imports do not
form a request waterfall.

Run the tests (Node.js 20+, nothing to install):

```sh
node --test
```

### Browser support

[Baseline](https://web.dev/baseline) Widely available features only (ES modules,
`<template>`, `light-dark()`, `AbortSignal.timeout()`, `Array.prototype.toSorted()`, etc.).

## Performance budget (WSG 3.1)

This viewer follows the [W3C Web Sustainability Guidelines](https://www.w3.org/TR/web-sustainability-guidelines/)
it displays. Budget for a first visit:

| Item | Budget |
|---|---|
| Transfer before first render (gzip) | ≤ 100 KB (HTML/CSS/JS ~20 KB + guidelines.json ~31 KB + impact.json ~6 KB) |
| Requests before first render | ≤ 12 (9 same-origin files over HTTP/2, preloaded in parallel, + 2 JSON) |
| Web fonts | none (system fonts only) |
| Third-party origins | only the W3C data source (w3c.github.io) |
| JavaScript dependencies | none |

Benefits / References (~145 KB gzip) and STAR (~67 KB gzip) are fetched after the first render,
so they do not block reading. Sizes are measured from the upstream JSON files and change as the
guidelines grow; re-check with the browser's DevTools (Network tab) after changes.

Colours meet WCAG 2.2 AA contrast (4.5:1 or higher for text) in both light and dark mode.

## Status / disclaimer

Unofficial prototype, not a W3C publication. Built with AI (Muse and Claude); the same notice is shown on the page itself (intro and footer).
Guideline content © W3C and its contributors, under the W3C Software and Document License;
this viewer only renders the published data.
The viewer code is under the MIT License (see `LICENSE`); the license does not cover the W3C guideline content it displays.

## Publishing (Cloudflare Workers static assets)

Hosted on Cloudflare (Worker `wsg-reader`, static assets only, connected to this repository via
Workers Builds) at https://wsg-reader.makerbox.io/ . `wrangler.jsonc` serves the repository root
as static assets, and `.assetsignore` keeps non-site files (README, config, .git) out of the upload.
Unknown paths get `404.html`. Every push to `main` redeploys; other branches get a preview build.

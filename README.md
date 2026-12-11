# WSG Reader

> **AI-generated site / AI生成サイト**
> This site was generated with the AI tool **Muse**. It is an unofficial
> prototype and may contain errors; always check the official
> [WSG specification](https://www.w3.org/TR/web-sustainability-guidelines/).
> このサイトは AI ツール **Muse** で生成したものです。W3C の公式出版物ではなく、誤りを含む可能性があります。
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

This is a single static HTML file (`index.html`). Nothing is baked in: on every load it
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

## Status / disclaimer

Unofficial prototype, not a W3C publication. Generated with AI (Muse); the same notice is shown on the page itself (intro and footer).
Guideline content © W3C and its contributors, under the W3C Software and Document License;
this viewer only renders the published data.

## Publishing (GitHub Pages)

1. Create a public repository (e.g. `wsg-reader`) and push this folder to `main`.
2. In the repository settings, enable **Pages → Deploy from a branch → `main` / (root)**.
3. The site will be available at `https://<username>.github.io/wsg-reader/`.

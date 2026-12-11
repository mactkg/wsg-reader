/* App state, loading and event wiring. Rendering lives in ./components/. */
import { SOURCES, fetchJSON, buildModel, matches, visibleGroups } from "./data.js";
import { renderStats, renderChips, renderList, renderSources } from "./components/sidebar.js";
import { renderFeed, docId } from "./components/detail.js";
import { renderQuick } from "./components/quick.js";

const $ = (id) => document.getElementById(id);
const el = {
  main: $("appMain"), loading: $("loadingBox"), error: $("errorBox"), errList: $("errList"),
  statusText: $("statusText"), statusDot: $("statusDot"),
  stats: $("statsRow"), chips: $("catChips"), list: $("glist"), sources: $("srcRows"),
  layout: $("readerLayout"), detail: $("detailPane"), feed: $("feed"), listPane: document.querySelector(".list-pane"), toolbar: document.querySelector(".toolbar"), quick: $("quickWrap"), quickList: $("quickList"),
  activeTag: $("activeTag"), activeTagName: $("activeTagName"),
  search: $("search"), viewReader: $("viewReader"), viewQuick: $("viewQuick"), sortBtn: $("sortBtn"),
};

const state = {
  model: null,
  data: {},
  sources: {},       // key -> {ok, pending, error, edition, lastModified}
  loadSeq: 0,        // guards against stale responses after a retry
  query: "",
  catFilter: "all",
  tagFilter: null,
  sortByScore: false,
  view: "reader",
  currentId: null,
  visible: [],       // groups after search/category/tag filters and sort
  quickDirty: true,
};

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const wide = matchMedia("(min-width: 1024px)");
const scrollBehavior = () => (reducedMotion.matches ? "auto" : "smooth");
const isPending = (key) => !state.sources[key] || state.sources[key].pending;
const starState = () => (isPending("star") ? "pending" : state.sources.star.ok ? "ok" : "failed");
const filters = () => ({ query: state.query, catFilter: state.catFilter, tagFilter: state.tagFilter });
const groups = () => visibleGroups(state.model, filters(), state.sortByScore);
const currentDoc = () => (state.currentId ? document.getElementById(docId(state.currentId)) : null);

/* ---------- rendering ---------- */
function updateStatus() {
  const keys = Object.keys(SOURCES);
  const failed = keys.filter((k) => state.sources[k] && !state.sources[k].ok && !state.sources[k].pending);
  const pending = keys.filter(isPending);
  const g = state.sources.guidelines ?? {};
  let text = `公式 API から取得済み — 本体ガイドライン: ${g.edition ?? ""} / 最終更新 ${g.lastModified || "—"}`;
  let dot = "dot";
  if (failed.length) {
    text += ` ／ 取得できなかったソース: ${failed.map((k) => SOURCES[k].label).join("、")}（該当セクションは非表示になります）`;
    dot = "dot warn";
  } else if (pending.length) {
    text += ` ／ 補足データ（${pending.map((k) => SOURCES[k].label).join("、")}）を読み込み中…`;
  }
  el.statusText.textContent = text;
  el.statusDot.className = dot;
}

function refreshQuick() {
  if (state.view === "quick") {
    renderQuick(el.quickList, groups());
    state.quickDirty = false;
  } else {
    state.quickDirty = true;
  }
}

/* Re-render the feed without moving what the reader is looking at:
   the current guideline stays at the same place on screen. */
function refreshFeed() {
  const anchor = currentDoc();
  const before = anchor?.getBoundingClientRect().top;
  const hadFocus = el.feed.contains(document.activeElement);
  renderFeed(el.feed, state.visible.flatMap((g) => g.guidelines), starState(), { onTag: setTagFilter });
  const after = currentDoc();
  if (after && spyPaused) after.scrollIntoView({ block: "start", behavior: scrollBehavior() }); // re-aim a jump that was under way
  else if (after && anchor) scrollBy({ top: after.getBoundingClientRect().top - before, behavior: "instant" });
  else if (anchor && el.detail.offsetParent) scrollTo({ top: 0, behavior: "instant" });
  if (hadFocus) after?.querySelector(".d-title").focus({ preventScroll: true });
  observeFeed();
}

function refreshList() {
  state.visible = groups();
  renderList(el.list, state.visible, state.currentId);
  refreshFeed();
  refreshQuick();
}

function renderAll() {
  renderSources(el.sources, state.sources);
  renderStats(el.stats, state.model, isPending);
  renderChips(el.chips, state.model, state.catFilter);
  refreshList();
  updateStatus();
}

/* ---------- current guideline (scroll spy) ---------- */
/* A guideline is "current" when it is the first one inside the band
   between the toolbar and 35% of the viewport height. */
const inBand = new Set();
let spy = null;
let spyPaused = false;
let spyTimer;

function observeFeed() {
  spy?.disconnect();
  inBand.clear();
  spy = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? inBand.add(e.target) : inBand.delete(e.target);
    if (!spyPaused) syncCurrent();
  }, { rootMargin: `-${el.toolbar.offsetHeight}px 0px -65% 0px` });
  for (const doc of el.feed.querySelectorAll(".g-doc")) spy.observe(doc);
}

function syncCurrent() {
  const first = [...el.feed.children].find((doc) => inBand.has(doc));
  if (first && first.dataset.id !== state.currentId) setCurrent(first.dataset.id, { reveal: true });
}

/* While a scroll we started is running, ignore the guidelines it passes. */
function pauseSpy() {
  spyPaused = true;
  clearTimeout(spyTimer);
  spyTimer = setTimeout(() => { spyPaused = false; syncCurrent(); }, 200);
}
addEventListener("scroll", () => { if (spyPaused) pauseSpy(); }, { passive: true });

/** Keep the current item visible in the sidebar (wide layout only). */
function revealInList(id) {
  if (!wide.matches) return;
  const item = el.list.querySelector(`.g-item[data-id="${CSS.escape(id)}"]`);
  if (!item) return;
  const r = item.getBoundingClientRect();
  const p = el.listPane.getBoundingClientRect();
  const head = 48; // room for the sticky category heading
  if (r.top < p.top + head) el.listPane.scrollTop += r.top - p.top - head;
  else if (r.bottom > p.bottom - 12) el.listPane.scrollTop += r.bottom - p.bottom + 12;
}

function setCurrent(id, { reveal = false } = {}) {
  const G = state.model.byId.get(id);
  if (!G) return;
  state.currentId = id;
  history.replaceState(null, "", `#${encodeURIComponent(id)}`);
  document.title = `${G.number} ${G.title} — WSG Reader`;
  renderList(el.list, state.visible, id);
  if (reveal) revealInList(id);
}

function selectGuideline(id, { initial = false, scroll = true, keepMobileList = false } = {}) {
  if (!state.model.byId.has(id)) return;
  setCurrent(id);
  if (!keepMobileList) document.body.classList.add("show-detail");
  const doc = currentDoc();
  if (!doc || !scroll) return;
  pauseSpy();
  doc.scrollIntoView({ block: "start", behavior: initial ? "instant" : scrollBehavior() });
  /* move focus to the heading so screen readers announce it (not on first load) */
  if (!initial) doc.querySelector(".d-title").focus({ preventScroll: true });
}

function setView(view) {
  state.view = view;
  el.viewReader.setAttribute("aria-pressed", String(view === "reader"));
  el.viewQuick.setAttribute("aria-pressed", String(view === "quick"));
  el.layout.hidden = view !== "reader";
  el.quick.hidden = view !== "quick";
  if (view === "quick") {
    if (state.quickDirty) refreshQuick();
    document.body.classList.remove("show-detail");
    scrollTo({ top: 0, behavior: "instant" });
  } else if (wide.matches) {
    pauseSpy();
    currentDoc()?.scrollIntoView({ block: "start", behavior: "instant" });
  }
}

function setTagFilter(tag) {
  state.tagFilter = tag;
  el.activeTagName.textContent = tag ?? "";
  el.activeTag.classList.toggle("show", Boolean(tag));
  if (innerWidth < 1024) document.body.classList.remove("show-detail");
  refreshList();
}

function showError(keys) {
  el.loading.hidden = true;
  el.main.hidden = true;
  el.error.hidden = false;
  el.errList.replaceChildren(...keys.filter((k) => !state.sources[k].ok).map((k) => {
    const li = document.createElement("li");
    li.textContent = `${SOURCES[k].url} — ${state.sources[k].error}`;
    return li;
  }));
  el.statusText.textContent = "本体ガイドライン API の取得に失敗しました。";
  el.statusDot.className = "dot err";
}

/* ---------- loading ---------- */
/* Core data (guidelines + impact) is enough for the first render.
   Benefits/References and STAR are fetched after it, without blocking. */
async function fetchSource(key, seq) {
  state.sources[key] = { ok: false, pending: true, error: null };
  try {
    const d = await fetchJSON(SOURCES[key].url);
    if (seq !== state.loadSeq) return;
    state.data[key] = d;
    state.sources[key] = { ok: true, pending: false, error: null, edition: d.edition ?? "", lastModified: d.lastModified ?? "" };
  } catch (err) {
    if (seq !== state.loadSeq) return;
    state.sources[key] = { ok: false, pending: false, error: String(err?.message ?? err) };
  }
}

async function loadAll() {
  const seq = ++state.loadSeq;
  state.data = {};
  el.loading.hidden = false;
  el.error.hidden = true;
  el.main.hidden = true;
  el.statusText.textContent = "W3C 公式 JSON API からデータを読み込んでいます…";
  el.statusDot.className = "dot";

  const keys = Object.keys(SOURCES);
  const core = keys.filter((k) => !SOURCES[k].deferred);
  const deferred = keys.filter((k) => SOURCES[k].deferred);
  for (const k of deferred) state.sources[k] = { ok: false, pending: true, error: null };
  const deferredLoad = Promise.all(deferred.map((k) => fetchSource(k, seq)));

  await Promise.all(core.map((k) => fetchSource(k, seq)));
  if (seq !== state.loadSeq) return;
  if (!state.data.guidelines) { showError(core); return; }

  state.model = buildModel(state.data);
  el.loading.hidden = true;
  el.main.hidden = false;
  renderAll();
  let initial = null;
  try {
    const h = decodeURIComponent(location.hash.slice(1));
    if (state.model.byId.has(h)) initial = h;
  } catch { /* malformed hash */ }
  selectGuideline(initial ?? state.model.all[0]?.id, { initial: true, scroll: Boolean(initial), keepMobileList: !initial });

  await deferredLoad;
  if (seq !== state.loadSeq) return;
  state.model = buildModel(state.data);
  renderAll();
}

/* ---------- events (wired once; containers use delegation) ---------- */
el.chips.addEventListener("click", (ev) => {
  const chip = ev.target.closest("[data-cat]");
  if (!chip) return;
  state.catFilter = chip.dataset.cat;
  renderChips(el.chips, state.model, state.catFilter);
  refreshList();
});
el.list.addEventListener("click", (ev) => {
  const item = ev.target.closest(".g-item");
  if (item) selectGuideline(item.dataset.id);
});
el.quick.addEventListener("click", (ev) => {
  const open = ev.target.closest("[data-open]");
  if (!open) return;
  setView("reader");
  selectGuideline(open.dataset.open);
});
el.detail.querySelector(".back-btn").addEventListener("click", () => {
  document.body.classList.remove("show-detail");
  el.list.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "center", behavior: "instant" });
});
/* sticky offsets follow the toolbar height (it wraps on narrow screens) */
new ResizeObserver(() => {
  document.documentElement.style.setProperty("--toolbar-h", `${el.toolbar.offsetHeight}px`);
  if (state.model) observeFeed();
}).observe(el.toolbar);
el.viewReader.addEventListener("click", () => setView("reader"));
el.viewQuick.addEventListener("click", () => setView("quick"));
el.sortBtn.addEventListener("click", () => {
  state.sortByScore = !state.sortByScore;
  el.sortBtn.setAttribute("aria-pressed", String(state.sortByScore));
  refreshList();
});
$("randomBtn").addEventListener("click", () => {
  if (!state.model) return;
  const pool = state.model.all.filter((g) => matches(g, filters()));
  const list = pool.length ? pool : state.model.all;
  setView("reader");
  selectGuideline(list[Math.floor(Math.random() * list.length)].id);
});
$("clearTag").addEventListener("click", () => setTagFilter(null));
$("retryBtn").addEventListener("click", loadAll);
let searchTimer;
el.search.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { state.query = el.search.value; refreshList(); }, 140);
});

loadAll();

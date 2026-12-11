/* App state, loading and event wiring. Rendering lives in ./components/. */
import { SOURCES, fetchJSON, buildModel, matches, visibleGroups } from "./data.js";
import { renderStats, renderChips, renderList, markCurrent, renderSources } from "./components/sidebar.js";
import { renderDetail, wireDetail } from "./components/detail.js";
import { renderQuick } from "./components/quick.js";

const $ = (id) => document.getElementById(id);
const el = {
  main: $("appMain"), loading: $("loadingBox"), error: $("errorBox"), errList: $("errList"),
  statusText: $("statusText"), statusDot: $("statusDot"),
  stats: $("statsRow"), chips: $("catChips"), list: $("glist"), sources: $("srcRows"),
  layout: $("readerLayout"), detail: $("detailPane"), quick: $("quickWrap"), quickList: $("quickList"),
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
  quickDirty: true,
};

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const scrollBehavior = () => (reducedMotion.matches ? "auto" : "smooth");
const isPending = (key) => !state.sources[key] || state.sources[key].pending;
const starState = () => (isPending("star") ? "pending" : state.sources.star.ok ? "ok" : "failed");
const filters = () => ({ query: state.query, catFilter: state.catFilter, tagFilter: state.tagFilter });
const groups = () => visibleGroups(state.model, filters(), state.sortByScore);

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

function refreshList() {
  renderList(el.list, groups(), state.currentId);
  refreshQuick();
}

function renderAll() {
  renderSources(el.sources, state.sources);
  renderStats(el.stats, state.model, isPending);
  renderChips(el.chips, state.model, state.catFilter);
  refreshList();
  updateStatus();
}

function renderCurrent() {
  const G = state.model.byId.get(state.currentId);
  if (!G) return;
  const idx = state.model.all.indexOf(G);
  renderDetail(el.detail, G, { prev: state.model.all[idx - 1], next: state.model.all[idx + 1], starState: starState() });
}

const focusDetailTitle = () => $("detailTitle")?.focus({ preventScroll: true });

function selectGuideline(id, { initial = false, keepMobileList = false } = {}) {
  const G = state.model.byId.get(id);
  if (!G) return;
  state.currentId = id;
  history.replaceState(null, "", `#${encodeURIComponent(id)}`);
  document.title = `${G.number} ${G.title} — WSG Reader`;
  markCurrent(el.list, id);
  renderCurrent();
  if (!keepMobileList) document.body.classList.add("show-detail");
  if (innerWidth < 1024) scrollTo({ top: 0, behavior: scrollBehavior() });
  else el.detail.scrollIntoView({ block: "start" });
  /* move focus to the new heading so screen readers announce it (not on first load) */
  if (!initial) focusDetailTitle();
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
    scrollTo({ top: 0 });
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
  selectGuideline(initial ?? state.model.all[0]?.id, { initial: true, keepMobileList: !initial });

  await deferredLoad;
  if (seq !== state.loadSeq) return;
  state.model = buildModel(state.data);
  renderAll();
  const hadFocus = el.detail.contains(document.activeElement);
  renderCurrent();
  if (hadFocus) focusDetailTitle();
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
wireDetail(el.detail, {
  onBack: () => { document.body.classList.remove("show-detail"); scrollTo({ top: 0, behavior: scrollBehavior() }); },
  onTag: setTagFilter,
  onGoto: (id) => selectGuideline(id),
});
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

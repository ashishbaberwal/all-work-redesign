// Wires data, state and views for the "All work" screen.

import {
  SECTIONS,
  EMPTY_FILTERS,
  VIEWS,
  ROW_LIMIT,
  NO_MATCH_TEXT,
  groupItems,
  needsAction,
  chaseCounts,
  chaseFirst,
  filterItems,
  hasActiveFilters,
  indexPeople,
  normalizeItems,
  normalizeDirectory,
  isIsoDate,
  formatLongDate,
  ownerName,
  datasetFor,
} from "./logic.js";
import { esc, plural, PHONE_QUERY } from "./dom.js";
import { renderSection } from "./view-list.js";
import { renderTiles, renderChase, renderResultBar } from "./view-summary.js";
import { renderEmpty, renderNoMatch, renderLoadError } from "./view-states.js";
import { initTheme } from "./theme.js";
import {
  populateFilters,
  readControls,
  writeControls,
  readUrl,
  writeUrl,
  updateFilterChrome,
} from "./filters.js";

const SEARCH_DEBOUNCE_MS = 150;

const state = {
  dataset: "normal", // demo data set from ?state=: normal, empty or overload
  today: "",
  items: [],
  people: {},
  filters: { ...EMPTY_FILTERS },
  view: "", // the pressed tile: "", "needs", "today" or "next7"
  viewFromChip: false, // true when a chase chip, not the user, switched on Needs action
  openRow: null,
  expanded: new Set(), // sections showing all rows instead of the first ROW_LIMIT
  sectionChoice: new Map(), // section key -> true (open) or false (closed), set by the user
};

let searchTimer;
let allowedValues = {}; // what each select can show; used to validate URLs on Back/Forward
let pushNextUrl = false; // set by discrete actions so the next render adds a history entry
let typingEntry = false; // true while the current history entry belongs to a run of typing
const $ = (id) => document.getElementById(id);

/* ---------- Rendering ---------- */

function renderStateLinks() {
  for (const a of document.querySelectorAll(".states a")) {
    if (a.dataset.state === state.dataset) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

/** Show or hide the controls that only make sense when there are jobs to act on. */
function showControls(visible) {
  $("filters").hidden = !visible;
  document.querySelector(".overview").hidden = !visible;
  if (!visible) $("result-bar").hidden = true;
}

function renderEmptyPage() {
  $("subtitle").textContent = `${formatLongDate(state.today)} · No jobs`;
  showControls(false);
  $("sections").innerHTML = renderEmpty();
  writeUrl(EMPTY_FILTERS, "", state.dataset); // no filters to keep when there is no data
  return { shown: 0 };
}

/** A pressed tile shows only its sections. With filters on, empty sections are hidden. */
function sectionKeys(groups, filtered) {
  if (state.view) return VIEWS[state.view].sections;
  return filtered ? SECTIONS.filter((k) => groups[k].length > 0) : SECTIONS;
}

function render() {
  if (state.items.length === 0) return renderEmptyPage();
  showControls(true);

  const filtered = hasActiveFilters(state.filters);
  const visible = filterItems(state.items, state.filters, state.people);
  const groups = groupItems(visible, state.today);
  const clientCount = new Set(state.items.map((i) => i.client)).size;
  // Two unbreakable parts, so a narrow screen never starts the second line with "·".
  $("subtitle").innerHTML =
    `<span class="nowrap">${esc(formatLongDate(state.today))} ·</span> <span class="nowrap">${esc(plural(state.items.length, "job", "jobs"))} across ${esc(plural(clientCount, "client", "clients"))}</span>`;

  // A detail that was open on a row the filters now hide should not pop open again later.
  if (state.openRow && !visible.some((i) => i.id === state.openRow)) state.openRow = null;

  $("tiles").innerHTML = renderTiles(groups, state.view);
  const na = needsAction(groups);
  $("chase").innerHTML = renderChase(chaseCounts(na, state.people), state.filters, filtered, chaseFirst(na, state.people), state.today);

  const keys = sectionKeys(groups, filtered);
  const shown = keys.reduce((n, k) => n + groups[k].length, 0);

  const bar = $("result-bar");
  bar.hidden = !filtered && !state.view;
  bar.innerHTML = bar.hidden ? "" : renderResultBar(shown, state.items.length, state.view);
  updateFilterChrome(state.filters, state.view);

  if (filtered && shown === 0) {
    $("sections").innerHTML = renderNoMatch(state.filters, state.people, state.view ? VIEWS[state.view].label : "");
  } else {
    const ctx = { ...state, filtered };
    $("sections").innerHTML = keys.map((key) => renderSection(key, groups[key], ctx)).join("");
  }
  writeUrl(state.filters, state.view, state.dataset, { push: pushNextUrl });
  if (pushNextUrl) typingEntry = false;
  pushNextUrl = false;
  return { shown };
}

/** Re-render after a user action (adding a history entry), then restore focus. */
function renderKeepingFocus(selector) {
  pushNextUrl = true;
  const result = render();
  if (selector) document.querySelector(selector)?.focus();
  return result;
}

function announce(message) {
  const live = $("live");
  live.textContent = "";
  // Clearing first, then setting on the next frame, makes screen readers repeat identical messages.
  requestAnimationFrame(() => { live.textContent = message; });
}

/**
 * On a phone the list sits below the tiles and chips, so after one is pressed, scroll the
 * results into view. Focus stays on the control that was pressed.
 */
function revealResultsOnPhone() {
  if (!matchMedia(PHONE_QUERY).matches) return;
  const target = $("result-bar").hidden ? $("sections") : $("result-bar");
  const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
}

/* ---------- Actions ---------- */

/**
 * Search is debounced. Before any other action changes state, take the latest typed text,
 * so a quick click right after typing never writes an older query back into the box.
 */
function flushSearch() {
  clearTimeout(searchTimer);
  state.filters.q = $("f-q").value;
}

function setView(view, focusSelector) {
  flushSearch();
  state.view = state.view === view ? "" : view;
  state.viewFromChip = false;
  const { shown } = renderKeepingFocus(focusSelector);
  if (state.view) revealResultsOnPhone();
  const jobs = plural(shown, "job", "jobs");
  announce(state.view ? `Showing ${VIEWS[state.view].label}: ${jobs}` : `Showing all sections: ${jobs}`);
}

function clearAll(focusSelector = "#f-q") {
  clearTimeout(searchTimer);
  state.filters = { ...EMPTY_FILTERS };
  state.view = "";
  state.viewFromChip = false;
  writeControls(state.filters);
  const { shown } = renderKeepingFocus(focusSelector);
  announce(`Filters cleared: ${plural(shown, "job", "jobs")}`);
}

/** Toggle an owner or client filter from a chase chip. */
function toggleChase(field, value, focusSelector) {
  flushSearch();
  const on = state.filters[field] !== value;
  state.filters[field] = on ? value : "";
  if (on && state.view !== "needs") {
    state.view = "needs";
    state.viewFromChip = true;
  } else if (!on && state.viewFromChip && !state.filters.owner && !state.filters.client) {
    // Turning the last chip off undoes the view the chip chose, not one the user chose.
    state.view = "";
    state.viewFromChip = false;
  }
  writeControls(state.filters);

  const { shown } = renderKeepingFocus(focusSelector);
  if (on) revealResultsOnPhone();
  const name = field === "owner" ? ownerName(value, state.people) : value;
  announce(on ? `Filtered to ${name}: ${plural(shown, "job needs", "jobs need")} action` : `Removed the ${name} filter`);
}

function toggleShowAll(key) {
  const expanding = !state.expanded.has(key);
  expanding ? state.expanded.add(key) : state.expanded.delete(key);
  render();
  // After "Show all", focus the first newly shown row; after "Show fewer", stay on the button.
  const k = CSS.escape(key);
  const target = expanding
    ? document.querySelectorAll(`#section-${k}-list > .job`)[ROW_LIMIT]?.querySelector("[data-row]")
    : document.querySelector(`[data-show-all="${k}"]`);
  target?.focus();
  announce(expanding ? "Showing all rows" : `Showing the first ${ROW_LIMIT} rows`);
}

/* ---------- Events ---------- */

function onFiltersChange({ fromTyping = false } = {}) {
  clearTimeout(searchTimer);
  state.filters = readControls();
  // A run of typing gets one history entry of its own: the first keystroke adds it, later
  // keystrokes update it, so Back never skips the change made before the search.
  pushNextUrl = !fromTyping || !typingEntry;
  const startsTyping = fromTyping && !typingEntry;
  const { shown } = render();
  if (startsTyping) typingEntry = true;
  announce(shown ? `${plural(shown, "job", "jobs")} match` : NO_MATCH_TEXT);
}

function onSearchInput() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => onFiltersChange({ fromTyping: true }), SEARCH_DEBOUNCE_MS);
}

/** Open one row's detail, showing its section if it is folded, and focus it. */
function openRow(id) {
  state.openRow = id;
  for (const key of ["later", "done"]) state.sectionChoice.set(key, true);
  render();
  const row = document.querySelector(`[data-row="${CSS.escape(id)}"]`);
  row?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  row?.focus({ preventScroll: true });
}

function onOverviewClick(event) {
  const start = event.target.closest("[data-open-row]");
  if (start) {
    openRow(start.dataset.openRow);
    return;
  }
  const tile = event.target.closest("[data-view]");
  if (tile) {
    setView(tile.dataset.view, `.tile[data-view="${CSS.escape(tile.dataset.view)}"]`);
    return;
  }
  const owner = event.target.closest("[data-chase-owner]");
  if (owner) {
    const v = owner.dataset.chaseOwner;
    toggleChase("owner", v, `[data-chase-owner="${CSS.escape(v)}"]`);
    return;
  }
  const client = event.target.closest("[data-chase-client]");
  if (client) {
    const v = client.dataset.chaseClient;
    toggleChase("client", v, `[data-chase-client="${CSS.escape(v)}"]`);
  }
}

function onResultBarClick(event) {
  const action = event.target.closest("[data-action]")?.dataset.action;
  // Focus returns to the tile that was filtering, which is now un-pressed.
  if (action === "all-sections") setView(state.view, `.tile[data-view="${CSS.escape(state.view)}"]`);
  if (action === "clear-all") clearAll();
}

function onSectionsClick(event) {
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "clear-all") return clearAll();
  if (action === "reload") return location.reload();

  const showAll = event.target.closest("[data-show-all]");
  if (showAll) return toggleShowAll(showAll.dataset.showAll);

  const row = event.target.closest("[data-row]");
  if (row) {
    const id = row.dataset.row;
    state.openRow = state.openRow === id ? null : id;
    renderKeepingFocus(`[data-row="${CSS.escape(id)}"]`);
    return;
  }
  const toggle = event.target.closest("[data-toggle-section]");
  if (toggle) {
    const key = toggle.dataset.toggleSection;
    state.sectionChoice.set(key, toggle.getAttribute("aria-expanded") !== "true");
    renderKeepingFocus(`[data-toggle-section="${CSS.escape(key)}"]`);
  }
}

function onFiltersToggle() {
  const form = $("filters");
  const open = !form.classList.contains("is-open");
  form.classList.toggle("is-open", open);
  $("filters-toggle").setAttribute("aria-expanded", String(open));
}

function bindEvents() {
  const form = $("filters");
  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("change", (e) => { if (e.target.matches("select")) onFiltersChange(); });
  $("f-q").addEventListener("input", onSearchInput);
  $("f-q").addEventListener("keydown", (e) => {
    if (e.key === "Escape" && e.target.value) { e.target.value = ""; onFiltersChange(); }
  });
  $("filters-clear").addEventListener("click", () => clearAll());

  // Escape closes what is open: a row detail (focus stays on its row), else the phone Filters panel.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.target.matches("input[type=search]")) return;
    if (state.openRow) {
      const id = state.openRow;
      state.openRow = null;
      renderKeepingFocus(`[data-row="${CSS.escape(id)}"]`);
    } else if ($("filters").classList.contains("is-open")) {
      onFiltersToggle();
      $("filters-toggle").focus();
    }
  });

  // Back and Forward step through filter changes.
  window.addEventListener("popstate", () => {
    clearTimeout(searchTimer);
    const fromUrl = readUrl(allowedValues);
    state.filters = fromUrl.filters;
    state.view = fromUrl.view;
    state.viewFromChip = false;
    writeControls(state.filters);
    const { shown } = render();
    announce(`${plural(shown, "job", "jobs")} shown`);
  });
  $("filters-toggle").addEventListener("click", onFiltersToggle);

  document.querySelector(".overview").addEventListener("click", onOverviewClick);
  $("result-bar").addEventListener("click", onResultBarClick);

  // "/" jumps to search, as in most work trackers. Ignored with modifiers or while composing text.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (!e.target.closest("input, select, textarea, [contenteditable]")) {
      e.preventDefault();
      $("f-q").focus();
    }
  });
}

/* ---------- Start ---------- */

// These work even if the data fails to load: the theme toggle, and the list area
// (which also holds the error state's "Try again" button). Bound once, here.
initTheme($("theme-toggle"));
$("sections").addEventListener("click", onSectionsClick);

/** Data that arrived but cannot be used, as opposed to a failed request. */
class DataError extends Error {}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  try {
    return await res.json();
  } catch {
    throw new DataError(`${url} is not valid JSON`);
  }
}

function showLoadError(kind) {
  showControls(false);
  $("subtitle").textContent = "Something went wrong";
  $("sections").innerHTML = renderLoadError(kind);
  announce("The work list could not be loaded");
}

async function main() {
  const [work, directory] = await Promise.all([
    getJson("data/work-items.json"),
    getJson("data/people-and-clients.json"),
  ]);
  if (!isIsoDate(work?.today)) throw new DataError("work-items.json has no valid 'today' date");

  const { people, clients } = normalizeDirectory(directory);
  const { dataset } = readUrl({});
  state.dataset = dataset;
  state.today = work.today;
  state.items = datasetFor(dataset, normalizeItems(work.items));
  state.people = indexPeople(people);

  allowedValues = populateFilters({ people, clients }, state.items);
  const fromUrl = readUrl(allowedValues);
  state.filters = fromUrl.filters;
  state.view = fromUrl.view;
  writeControls(state.filters);

  renderStateLinks();
  bindEvents();
  render();
  document.body.classList.remove("is-loading");
}

main().catch((err) => {
  console.error(err);
  document.body.classList.remove("is-loading");
  showLoadError(err instanceof DataError ? "data" : "network");
});

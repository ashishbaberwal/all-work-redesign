// Wires data, state and views for the "All work" screen.

import {
  SECTIONS,
  EMPTY_FILTERS,
  groupItems,
  needsAction,
  chaseCounts,
  filterItems,
  hasActiveFilters,
  indexPeople,
  formatLongDate,
  datasetFor,
  ROW_LIMIT,
} from "./logic.js";
import { renderEmpty, renderNoMatch } from "./view-states.js";
import { initTheme } from "./theme.js";
import { esc } from "./dom.js";
import { renderSection } from "./view-list.js";
import { VIEWS, renderTiles, renderChase } from "./view-summary.js";
import {
  populateFilters,
  readControls,
  writeControls,
  readUrl,
  writeUrl,
  updateFilterChrome,
} from "./filters.js";

const DATASETS = new Set(["normal", "empty", "overload"]);

const state = {
  dataset: "normal", // from ?state=: normal, empty or overload
  today: "",
  items: [],
  people: {},
  filters: { ...EMPTY_FILTERS },
  view: "", // "", "needs", "today" or "next7"
  openRow: null,
  expanded: new Set(), // sections showing all rows instead of the first ROW_LIMIT
  sectionChoice: new Map(), // section key -> true (open) or false (closed), set by the user
};

const $ = (id) => document.getElementById(id);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function renderResultBar(shown, filtered) {
  const bar = $("result-bar");
  if (!filtered && !state.view) {
    bar.hidden = true;
    bar.innerHTML = "";
    return;
  }
  const parts = [`Showing <strong>${plural(shown, "job", "jobs")}</strong> of ${state.items.length}`];
  if (state.view) parts.push(`in <strong>${esc(VIEWS[state.view].label)}</strong>`);
  bar.hidden = false;
  bar.innerHTML = `
    <span>${parts.join(" ")}</span>
    <span class="result-bar__actions">
      ${state.view ? `<button type="button" class="link-button" data-action="all-sections">Show all sections</button>` : ""}
      <button type="button" class="link-button" data-action="clear-all">Clear all</button>
    </span>`;
}

function renderStateLinks() {
  for (const a of document.querySelectorAll(".states a")) {
    if (a.dataset.state === state.dataset) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

function renderEmptyPage() {
  $("subtitle").textContent = `${formatLongDate(state.today)} · No jobs`;
  $("filters").hidden = true;
  document.querySelector(".overview").hidden = true;
  $("result-bar").hidden = true;
  $("sections").innerHTML = renderEmpty();
  writeUrl(EMPTY_FILTERS, "", state.dataset); // no filters to keep when there is no data
  return { shown: 0 };
}

function render() {
  if (state.items.length === 0) return renderEmptyPage();
  $("filters").hidden = false;
  document.querySelector(".overview").hidden = false;

  const filtered = hasActiveFilters(state.filters);
  const visible = filterItems(state.items, state.filters, state.people);
  const groups = groupItems(visible, state.today);
  const clients = new Set(state.items.map((i) => i.client));

  $("subtitle").textContent =
    `${formatLongDate(state.today)} · ${state.items.length} jobs across ${clients.size} clients`;

  $("tiles").innerHTML = renderTiles(groups, state.view);
  $("chase").innerHTML = renderChase(chaseCounts(needsAction(groups), state.people), state.filters, filtered);

  // A chosen tile shows only its sections. With filters on, empty sections are hidden.
  let keys = state.view ? VIEWS[state.view].sections : SECTIONS;
  if (filtered && !state.view) keys = keys.filter((k) => groups[k].length > 0);
  const shown = keys.reduce((n, k) => n + groups[k].length, 0);

  renderResultBar(shown, filtered);
  updateFilterChrome(state.filters);
  writeUrl(state.filters, state.view, state.dataset);

  if (filtered && shown === 0) {
    $("sections").innerHTML = renderNoMatch(state.filters, state.people, state.view ? VIEWS[state.view].label : "");
    return { shown };
  }

  const ctx = {
    today: state.today,
    people: state.people,
    openRow: state.openRow,
    sectionChoice: state.sectionChoice,
    expanded: state.expanded,
    filtered,
  };
  $("sections").innerHTML = keys.map((key) => renderSection(key, groups[key], ctx)).join("");

  return { shown };
}

/** Re-render, then put focus back on the control that triggered it. */
function renderKeepingFocus(selector) {
  const result = render();
  if (selector) document.querySelector(selector)?.focus();
  return result;
}

function announce(message) {
  const live = $("live");
  live.textContent = "";
  requestAnimationFrame(() => { live.textContent = message; });
}

function setView(view, focusSelector) {
  state.view = state.view === view ? "" : view;
  const { shown } = renderKeepingFocus(focusSelector);
  announce(state.view ? `Showing ${VIEWS[state.view].label}: ${plural(shown, "job", "jobs")}` : `Showing all sections: ${plural(shown, "job", "jobs")}`);
}

function clearAll(focusSelector = "#f-q") {
  state.filters = { ...EMPTY_FILTERS };
  state.view = "";
  writeControls(state.filters);
  const { shown } = renderKeepingFocus(focusSelector);
  announce(`Filters cleared: ${plural(shown, "job", "jobs")}`);
}

/* ---------- Events ---------- */

function onFiltersChange() {
  state.filters = readControls();
  const { shown } = render();
  announce(shown ? `${plural(shown, "job", "jobs")} match` : "No jobs match these filters");
}

let searchTimer;
function onSearchInput() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(onFiltersChange, 150);
}

function onOverviewClick(event) {
  const tile = event.target.closest("[data-view]");
  if (tile) {
    setView(tile.dataset.view, `.tile[data-view="${tile.dataset.view}"]`);
    return;
  }
  const owner = event.target.closest("[data-chase-owner]");
  const client = event.target.closest("[data-chase-client]");
  if (!owner && !client) return;

  const field = owner ? "owner" : "client";
  const value = owner ? owner.dataset.chaseOwner : client.dataset.chaseClient;
  const on = state.filters[field] !== value;
  state.filters[field] = on ? value : "";
  if (on) state.view = "needs";
  // Turning the last chase chip off returns to the full list it came from.
  else if (state.view === "needs" && !state.filters.owner && !state.filters.client) state.view = "";
  writeControls(state.filters);

  const attr = owner ? "data-chase-owner" : "data-chase-client";
  const { shown } = renderKeepingFocus(`[${attr}="${CSS.escape(value)}"]`);
  const name = owner ? (state.people[value]?.name ?? value) : value;
  announce(on ? `Filtered to ${name}: ${plural(shown, "job needs", "jobs need")} action` : `Removed the ${name} filter`);
}

function onResultBarClick(event) {
  const action = event.target.closest("[data-action]")?.dataset.action;
  // Focus returns to the tile that was filtering, which is now un-pressed.
  if (action === "all-sections") setView(state.view, `.tile[data-view="${state.view}"]`);
  if (action === "clear-all") clearAll();
}

function onSectionsClick(event) {
  if (event.target.closest('[data-action="clear-all"]')) {
    clearAll();
    return;
  }
  const showAll = event.target.closest("[data-show-all]");
  if (showAll) {
    const key = showAll.dataset.showAll;
    const expanding = !state.expanded.has(key);
    expanding ? state.expanded.add(key) : state.expanded.delete(key);
    render();
    // After "Show all", move focus to the first newly shown row; after "Show fewer", stay on the button.
    const target = expanding
      ? document.querySelectorAll(`#section-${key}-list > .job`)[ROW_LIMIT]?.querySelector("[data-row]")
      : document.querySelector(`[data-show-all="${key}"]`);
    target?.focus();
    announce(expanding ? "Showing all rows" : `Showing the first ${ROW_LIMIT} rows`);
    return;
  }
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
    renderKeepingFocus(`[data-toggle-section="${key}"]`);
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
  $("filters-toggle").addEventListener("click", onFiltersToggle);

  document.querySelector(".overview").addEventListener("click", onOverviewClick);
  $("result-bar").addEventListener("click", onResultBarClick);
  $("sections").addEventListener("click", onSectionsClick);

  // "/" jumps to search, as in most work trackers.
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !e.target.closest("input, select, textarea")) {
      e.preventDefault();
      $("f-q").focus();
    }
  });
}

// The theme toggle works even if the data fails to load.
initTheme(document.getElementById("theme-toggle"));

async function main() {
  const [work, directory] = await Promise.all([
    fetch("data/work-items.json").then((r) => r.json()),
    fetch("data/people-and-clients.json").then((r) => r.json()),
  ]);
  const param = new URLSearchParams(location.search).get("state") ?? "normal";
  state.dataset = DATASETS.has(param) ? param : "normal";
  state.today = work.today;
  state.items = datasetFor(state.dataset, work.items);
  state.people = indexPeople(directory.people);

  populateFilters(directory, state.items);
  const fromUrl = readUrl();
  state.filters = fromUrl.filters;
  state.view = fromUrl.view;
  writeControls(state.filters);

  renderStateLinks();
  bindEvents();
  render();
}

main().catch((err) => {
  console.error(err);
  $("subtitle").textContent = "The work list could not be loaded. Refresh the page to try again.";
});

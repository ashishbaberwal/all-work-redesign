// Wires data, state and views for the "All work" screen.

import {
  SECTIONS,
  EMPTY_FILTERS,
  groupItems,
  needsAction,
  chaseCounts,
  filterItems,
  indexPeople,
  formatLongDate,
} from "./logic.js";
import { esc } from "./dom.js";
import { renderSection } from "./view-list.js";
import { VIEWS, renderTiles, renderChase } from "./view-summary.js";

const state = {
  today: "",
  items: [],
  people: {},
  filters: { ...EMPTY_FILTERS },
  view: "", // "", "needs", "today" or "next7"
  openRow: null,
  openSections: new Set(),
};

const $ = (id) => document.getElementById(id);

function render() {
  const visible = filterItems(state.items, state.filters, state.people);
  const groups = groupItems(visible, state.today);
  const clients = new Set(state.items.map((i) => i.client));

  $("subtitle").textContent =
    `${formatLongDate(state.today)} · ${state.items.length} jobs across ${clients.size} clients`;

  $("tiles").innerHTML = renderTiles(groups, state.view);
  $("chase").innerHTML = renderChase(chaseCounts(needsAction(groups), state.people), state.filters);

  const viewBar = $("view-bar");
  if (state.view) {
    viewBar.hidden = false;
    viewBar.innerHTML = `
      <span>Showing <strong>${esc(VIEWS[state.view].label)}</strong> only</span>
      <button type="button" class="link-button" data-view="${state.view}">Show all sections</button>`;
  } else {
    viewBar.hidden = true;
    viewBar.innerHTML = "";
  }

  const keys = state.view ? VIEWS[state.view].sections : SECTIONS;
  const ctx = { today: state.today, people: state.people, openRow: state.openRow, openSections: state.openSections };
  $("sections").innerHTML = keys.map((key) => renderSection(key, groups[key], ctx)).join("");

  return { visible, groups, keys };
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
  // A fresh text node makes screen readers repeat identical messages.
  requestAnimationFrame(() => { live.textContent = message; });
}

function shownCount({ groups, keys }) {
  return keys.reduce((n, k) => n + groups[k].length, 0);
}

function setView(view, focusSelector) {
  state.view = state.view === view ? "" : view;
  const result = renderKeepingFocus(focusSelector);
  announce(state.view
    ? `Showing ${VIEWS[state.view].label}: ${shownCount(result)} jobs`
    : `Showing all sections: ${shownCount(result)} jobs`);
}

function onOverviewClick(event) {
  const tile = event.target.closest("[data-view]");
  if (tile) {
    setView(tile.dataset.view, `.tile[data-view="${tile.dataset.view}"]`);
    return;
  }
  const owner = event.target.closest("[data-chase-owner]");
  const client = event.target.closest("[data-chase-client]");
  if (owner || client) {
    const field = owner ? "owner" : "client";
    const value = owner ? owner.dataset.chaseOwner : client.dataset.chaseClient;
    const on = state.filters[field] !== value;
    state.filters[field] = on ? value : "";
    if (on) state.view = "needs";
    const attr = owner ? "data-chase-owner" : "data-chase-client";
    const result = renderKeepingFocus(`[${attr}="${CSS.escape(value)}"]`);
    const name = owner ? (state.people[value]?.name ?? value) : value;
    announce(on ? `Filtered to ${name}: ${shownCount(result)} jobs need action` : `Filter removed`);
  }
}

function onViewBarClick(event) {
  if (event.target.closest("[data-view]")) setView(state.view, "#sections");
}

function onSectionsClick(event) {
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
    state.openSections.has(key) ? state.openSections.delete(key) : state.openSections.add(key);
    renderKeepingFocus(`[data-toggle-section="${key}"]`);
  }
}

async function main() {
  const [work, directory] = await Promise.all([
    fetch("data/work-items.json").then((r) => r.json()),
    fetch("data/people-and-clients.json").then((r) => r.json()),
  ]);
  state.today = work.today;
  state.items = work.items;
  state.people = indexPeople(directory.people);

  document.querySelector(".overview").addEventListener("click", onOverviewClick);
  $("view-bar").addEventListener("click", onViewBarClick);
  $("sections").addEventListener("click", onSectionsClick);
  render();
}

main().catch((err) => {
  console.error(err);
  $("subtitle").textContent = "The work list could not be loaded. Refresh the page to try again.";
});

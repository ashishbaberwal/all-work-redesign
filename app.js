// Wires data, state and views for the "All work" screen.

import { SECTIONS, groupItems, indexPeople, formatLongDate } from "./logic.js";
import { renderSection } from "./view-list.js";

const state = {
  today: "",
  items: [],
  people: {},
  openRow: null,
  openSections: new Set(),
};

const $ = (id) => document.getElementById(id);

function render() {
  const groups = groupItems(state.items, state.today);
  const clients = new Set(state.items.map((i) => i.client));
  $("subtitle").textContent =
    `${formatLongDate(state.today)} · ${state.items.length} jobs across ${clients.size} clients`;

  const ctx = { today: state.today, people: state.people, openRow: state.openRow, openSections: state.openSections };
  $("sections").innerHTML = SECTIONS.map((key) => renderSection(key, groups[key], ctx)).join("");
}

/** Re-render, then put focus back on the control that triggered it. */
function renderKeepingFocus(selector) {
  render();
  if (selector) document.querySelector(selector)?.focus();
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

  $("sections").addEventListener("click", onSectionsClick);
  render();
}

main().catch((err) => {
  console.error(err);
  $("subtitle").textContent = "The work list could not be loaded. Refresh the page to try again.";
});

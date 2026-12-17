// Filter controls: fill the selects, read and write them, and mirror them in the URL.
// The query parsing itself is pure and lives in logic.js (parseQuery, buildQuery).

import {
  STATUS_LABELS,
  PRIORITY_LABELS,
  EMPTY_FILTERS,
  labelFor,
  activeFilterCount,
  parseQuery,
  buildQuery,
} from "./logic.js";

const FIELDS = Object.keys(EMPTY_FILTERS); // client, owner, status, priority, q

const $ = (id) => document.getElementById(id);
const control = (field) => $(`f-${field}`);

function addOptions(select, options) {
  for (const { value, label } of options) {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = label; // textContent, so data is never parsed as HTML
    select.append(opt);
  }
}

/** Values in the data that the directory or label lists do not know about, so no job is unfilterable. */
function extras(known, values) {
  return [...new Set(values)].filter((v) => v && !known.includes(v)).sort();
}

/**
 * Fill the selects from the directory, plus any client, owner, status or priority found only
 * in the data. Returns the values each select can show, for validating URLs.
 */
export function populateFilters(directory, items) {
  const clientNames = directory.clients.map((c) => c.name);
  const clients = [...clientNames, ...extras(clientNames, items.map((i) => i.client))].sort();
  addOptions(control("client"), clients.map((c) => ({ value: c, label: c })));

  const people = [...directory.people].sort((a, b) => a.name.localeCompare(b.name));
  const unknownOwners = extras(people.map((p) => p.initials), items.flatMap((i) => i.owners));
  addOptions(control("owner"), [
    ...people.map((p) => ({ value: p.initials, label: p.name })),
    ...unknownOwners.map((o) => ({ value: o, label: o })),
  ]);

  const statuses = [...Object.keys(STATUS_LABELS), ...extras(Object.keys(STATUS_LABELS), items.map((i) => i.status))];
  addOptions(control("status"), statuses.map((v) => ({ value: v, label: labelFor(STATUS_LABELS, v) })));
  const priorities = [...Object.keys(PRIORITY_LABELS), ...extras(Object.keys(PRIORITY_LABELS), items.map((i) => i.priority))];
  addOptions(control("priority"), priorities.map((v) => ({ value: v, label: labelFor(PRIORITY_LABELS, v) })));

  return {
    client: new Set(clients),
    owner: new Set([...people.map((p) => p.initials), ...unknownOwners]),
    status: new Set(statuses),
    priority: new Set(priorities),
  };
}

export function writeControls(filters) {
  for (const f of FIELDS) control(f).value = filters[f] ?? "";
}

export function readControls() {
  return Object.fromEntries(FIELDS.map((f) => [f, control(f).value]));
}

export function readUrl(allowed) {
  return parseQuery(location.search, allowed);
}

/**
 * Mirror filters in the address bar so a view can be shared. Writes only when the query
 * actually changes (browsers rate-limit replaceState), and never lets a failure break rendering.
 */
export function writeUrl(filters, view, dataset, { push = false } = {}) {
  const query = buildQuery(filters, view, dataset);
  if (query === location.search) return;
  try {
    // Discrete actions (tiles, chips, selects, clear) add a history entry so Back undoes them;
    // typing in search replaces the entry, so Back does not step through every keystroke.
    history[push ? "pushState" : "replaceState"](null, "", query || location.pathname);
  } catch {
    /* the URL is a convenience; the page works without it */
  }
}

/**
 * Show the count of active filters on the clear button and the phone toggle. A pressed tile
 * counts too, because Clear filters resets it as well.
 */
export function updateFilterChrome(filters, view = "") {
  const fields = activeFilterCount(filters);
  const n = fields + (view ? 1 : 0);
  const clear = $("filters-clear");
  clear.disabled = n === 0;
  clear.textContent = n ? `Clear filters (${n})` : "Clear filters";
  const badge = $("filters-badge");
  badge.hidden = fields === 0;
  badge.textContent = fields ? String(fields) : "";
  for (const f of FIELDS) control(f).classList.toggle("is-set", String(filters[f] ?? "").trim() !== "");
}

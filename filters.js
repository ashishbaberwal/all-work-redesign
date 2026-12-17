// Filter controls: fill the selects, read and write them, and mirror them in the URL.

import { STATUS_LABELS, PRIORITY_LABELS, EMPTY_FILTERS, VIEWS, labelFor, activeFilterCount } from "./logic.js";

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

/** Fill the selects from the directory, plus any client, owner, status or priority found only in the data. */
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
}

/** Keep only values a select can actually show, so a bad URL can't create a hidden filter. */
function validFor(field, value) {
  if (field === "q") return value;
  const select = control(field);
  return [...select.options].some((o) => o.value === value) ? value : "";
}

export function writeControls(filters) {
  for (const f of FIELDS) control(f).value = filters[f] ?? "";
}

export function readControls() {
  return Object.fromEntries(FIELDS.map((f) => [f, control(f).value]));
}

export function readUrl() {
  const params = new URLSearchParams(location.search);
  const filters = { ...EMPTY_FILTERS };
  for (const f of FIELDS) filters[f] = validFor(f, params.get(f) ?? "");
  const view = Object.hasOwn(VIEWS, params.get("view") ?? "") ? params.get("view") : "";
  return { filters, view };
}

/**
 * Mirror filters in the address bar so a view can be shared. Writes only when the query
 * actually changes (browsers rate-limit replaceState), and never lets a failure break rendering.
 */
export function writeUrl(filters, view, dataset = "normal") {
  const params = new URLSearchParams();
  if (dataset !== "normal") params.set("state", dataset);
  for (const f of FIELDS) {
    const v = String(filters[f] ?? "").trim();
    if (v) params.set(f, v);
  }
  if (view) params.set("view", view);
  const qs = params.toString();
  const next = qs ? `?${qs}` : location.pathname;
  if ((qs ? `?${qs}` : "") === location.search) return;
  try {
    history.replaceState(null, "", next);
  } catch {
    /* the URL is a convenience; the page works without it */
  }
}

/** Show the count of active filters on the clear button and the phone toggle. */
export function updateFilterChrome(filters) {
  const n = activeFilterCount(filters);
  const clear = $("filters-clear");
  clear.disabled = n === 0;
  clear.textContent = n ? `Clear filters (${n})` : "Clear filters";
  const badge = $("filters-badge");
  badge.hidden = n === 0;
  badge.textContent = n ? String(n) : "";
  for (const f of FIELDS) control(f).classList.toggle("is-set", String(filters[f] ?? "").trim() !== "");
}

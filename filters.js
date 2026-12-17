// Filter controls: fill the selects, read and write them, and mirror them in the URL.

import { STATUS_LABELS, PRIORITY_LABELS, EMPTY_FILTERS } from "./logic.js";

const FIELDS = Object.keys(EMPTY_FILTERS); // client, owner, status, priority, q
const VIEW_VALUES = new Set(["needs", "today", "next7"]);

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

/** Fill the selects from the directory and the statuses and priorities in use. */
export function populateFilters(directory, items) {
  const clientNames = directory.clients.map((c) => c.name);
  for (const c of items.map((i) => i.client)) if (!clientNames.includes(c)) clientNames.push(c);
  addOptions(control("client"), clientNames.sort().map((c) => ({ value: c, label: c })));

  const people = [...directory.people].sort((a, b) => a.name.localeCompare(b.name));
  addOptions(control("owner"), people.map((p) => ({ value: p.initials, label: p.name })));

  addOptions(control("status"), Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })));
  addOptions(control("priority"), Object.entries(PRIORITY_LABELS).map(([value, label]) => ({ value, label })));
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

export function activeFilterCount(filters) {
  return FIELDS.filter((f) => String(filters[f] ?? "").trim() !== "").length;
}

export function readUrl() {
  const params = new URLSearchParams(location.search);
  const filters = { ...EMPTY_FILTERS };
  for (const f of FIELDS) filters[f] = validFor(f, params.get(f) ?? "");
  const view = VIEW_VALUES.has(params.get("view")) ? params.get("view") : "";
  return { filters, view };
}

export function writeUrl(filters, view, dataset = "normal") {
  const params = new URLSearchParams(location.search);
  // Keep ?state= only when it names a real demo state other than the default.
  dataset === "normal" ? params.delete("state") : params.set("state", dataset);
  for (const f of FIELDS) {
    const v = String(filters[f] ?? "").trim();
    v ? params.set(f, v) : params.delete(f);
  }
  view ? params.set("view", view) : params.delete("view");
  const qs = params.toString();
  history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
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

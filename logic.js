// Pure grouping, sorting, filtering and date functions. No DOM, no clock.
// "today" is always passed in (it comes from data/work-items.json).
// Naming: the data calls a job an "item"; the UI and CSS call it a "job". They are the same thing.

export const SECTIONS = ["late", "blocked", "today", "next7", "later", "done"];
export const PRIORITY_RANK = { urgent: 0, high: 1, normal: 2, low: 3 };
const UNKNOWN_PRIORITY_RANK = 9; // any priority not in PRIORITY_RANK sorts after low

export const STATUS_LABELS = {
  todo: "To do",
  in_progress: "In progress",
  client_review: "Client review",
  blocked: "Blocked",
  done: "Done",
};

export const PRIORITY_LABELS = { urgent: "Urgent", high: "High", normal: "Normal", low: "Low" };

/** Summary tiles: the label and the sections each one filters to. */
export const VIEWS = {
  needs: { label: "Needs action", sections: ["late", "blocked"] },
  today: { label: "Due today", sections: ["today"] },
  next7: { label: "Next 7 days", sections: ["next7"] },
};

export const ROW_LIMIT = 15; // rows per section before "Show all"
const OVERLOAD_TIMES = 5; // ?state=overload repeats the 50 real jobs this many times

/** Wording shared by the no-match state and its screen-reader announcement. */
export const NO_MATCH_TEXT = "No jobs match these filters";
/** Shown wherever a job has no owners. */
export const NO_OWNER_TEXT = "Unassigned";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** [year, month (1-12), day] from "YYYY-MM-DD". Call only after isIsoDate. */
function parseIso(iso) {
  return iso.split("-").map(Number);
}

/** The date as a UTC Date at midnight, so day maths never meets daylight-saving shifts. */
function utcDate(iso) {
  const [y, m, d] = parseIso(iso);
  return new Date(Date.UTC(y, m - 1, d));
}

/** True for a real calendar date written YYYY-MM-DD. */
export function isIsoDate(value) {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const [y, m, d] = parseIso(value);
  const t = utcDate(value);
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** "YYYY-MM-DD" plus n days. */
export function addDays(iso, n) {
  const t = utcDate(iso);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** Label for a status or priority, falling back to the raw value in sentence case. */
export function labelFor(labels, value) {
  // Own keys only, so a value such as "constructor" or "toString" is treated as unknown text.
  if (Object.hasOwn(labels, value)) return labels[value];
  const text = String(value ?? "").replace(/_/g, " ").trim();
  return text ? text[0].toUpperCase() + text.slice(1) : "Unknown";
}

/**
 * Make every item safe to render: strings where strings are expected, owners as an array,
 * and unique ids. Bad values are kept visible rather than dropped, so nothing disappears.
 */
export function normalizeItems(raw) {
  const seen = new Map();
  // Only text and numbers become text; objects, arrays and other values count as missing.
  const str = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : "");
  const out = [];
  (Array.isArray(raw) ? raw : []).forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    let id = str(item.id) || `item-${index + 1}`;
    const n = (seen.get(id) ?? 0) + 1;
    seen.set(id, n);
    if (n > 1) id = `${id} (${n})`;
    out.push({
      ...item,
      id,
      title: str(item.title) || "Untitled job",
      client: str(item.client) || "No client",
      brand: str(item.brand),
      type: str(item.type),
      status: str(item.status) || "todo",
      priority: str(item.priority) || "normal",
      owners: Array.isArray(item.owners) ? item.owners.map(str).filter(Boolean) : [],
      due: isIsoDate(item.due) ? item.due : "",
    });
  });
  return out;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Fri 20 Nov" */
export function formatShortDate(iso) {
  if (!isIsoDate(iso)) return "No due date";
  const t = utcDate(iso);
  return `${WEEKDAYS[t.getUTCDay()]} ${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}`;
}

/** "Tue 17 Nov 2026" */
export function formatFullDate(iso) {
  if (!isIsoDate(iso)) return "No due date";
  return `${formatShortDate(iso)} ${utcDate(iso).getUTCFullYear()}`;
}

/** "Friday 20 November 2026" */
export function formatLongDate(iso) {
  if (!isIsoDate(iso)) return "";
  const t = utcDate(iso);
  return `${WEEKDAYS_LONG[t.getUTCDay()]} ${t.getUTCDate()} ${MONTHS_LONG[t.getUTCMonth()]} ${t.getUTCFullYear()}`;
}

/** Map of initials to { name, role }. */
export function indexPeople(people = []) {
  return Object.fromEntries(people.map((p) => [p.initials, { name: p.name, role: p.role }]));
}

/** Full name for initials, falling back to the initials themselves. Own keys only. */
export function ownerName(initials, peopleIndex) {
  return Object.hasOwn(peopleIndex, initials) ? peopleIndex[initials].name : initials;
}

/**
 * Clean the people-and-clients file so one bad entry cannot break the page: people need
 * initials (a missing name falls back to them), clients need a name. Anything else is skipped.
 */
export function normalizeDirectory(raw) {
  const text = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : "");
  const people = (Array.isArray(raw?.people) ? raw.people : [])
    .filter((p) => p && typeof p === "object" && text(p.initials))
    .map((p) => ({ initials: text(p.initials), name: text(p.name) || text(p.initials), role: text(p.role) }));
  const clients = (Array.isArray(raw?.clients) ? raw.clients : [])
    .filter((c) => c && typeof c === "object" && text(c.name))
    .map((c) => ({ name: text(c.name), brands: Array.isArray(c.brands) ? c.brands.map(text).filter(Boolean) : [] }));
  return { people, clients };
}

const DAY_MS = 86400000;

/** Whole days from `today` to `due`. Negative means late. NaN when `due` is missing. */
export function daysUntil(due, today) {
  if (!isIsoDate(due)) return NaN;
  return Math.round((utcDate(due) - utcDate(today)) / DAY_MS);
}

/**
 * First match wins: done, late, blocked, today, next7, later.
 * A job with no due date cannot be late or due, so it goes to Blocked if blocked, else Later.
 */
export function sectionOf(item, today) {
  if (item.status === "done") return "done";
  const days = daysUntil(item.due, today);
  if (days < 0) return "late";
  if (item.status === "blocked") return "blocked";
  if (days === 0) return "today";
  if (days <= 7) return "next7";
  return "later";
}

const NO_DATE_KEY = "9999-12-31"; // jobs with no due date sort last
const rank = (p) => (Object.hasOwn(PRIORITY_RANK, p) ? PRIORITY_RANK[p] : UNKNOWN_PRIORITY_RANK);

/** Earliest due first (most late at the top), then higher priority, then id. */
export function compareItems(a, b) {
  const ad = a.due || NO_DATE_KEY;
  const bd = b.due || NO_DATE_KEY;
  if (ad !== bd) return ad < bd ? -1 : 1;
  const p = rank(a.priority) - rank(b.priority);
  if (p !== 0) return p;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Returns { late, blocked, today, next7, later, done }, each sorted. */
export function groupItems(items, today) {
  const groups = Object.fromEntries(SECTIONS.map((s) => [s, []]));
  for (const item of items) groups[sectionOf(item, today)].push(item);
  for (const s of SECTIONS) groups[s].sort(compareItems);
  return groups;
}

/** Late + Blocked. A late, blocked job is counted once (it sits in late). */
export function needsAction(groups) {
  return [...groups.late, ...groups.blocked].sort(compareItems);
}

/** Text such as "3 days late", "Today", "Tomorrow", "in 4 days". */
export function relativeDue(due, today) {
  const d = daysUntil(due, today);
  if (Number.isNaN(d)) return "No due date";
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  const n = Math.abs(d);
  const unit = n === 1 ? "day" : "days";
  return d < 0 ? `${n} ${unit} late` : `in ${n} ${unit}`;
}

/**
 * Who to chase among the open Needs action jobs.
 * byOwner: one entry per owner (initials + full name), counting the jobs they own.
 * byClient: one entry per client, counting its jobs and how many sit in client review,
 * because a job in client review is chased with the client, not the owner.
 */
export function chaseCounts(needsActionItems, peopleIndex = {}) {
  const byOwner = new Map();
  const byClient = new Map();
  for (const item of needsActionItems) {
    for (const o of item.owners) {
      const entry = byOwner.get(o) ?? { key: o, name: ownerName(o, peopleIndex), count: 0 };
      entry.count += 1;
      byOwner.set(o, entry);
    }
    const c = byClient.get(item.client) ?? { key: item.client, name: item.client, count: 0, inReview: 0 };
    c.count += 1;
    if (item.status === "client_review") c.inReview += 1;
    byClient.set(item.client, c);
  }
  const sort = (m) => [...m.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return { byOwner: sort(byOwner), byClient: sort(byClient) };
}

/**
 * The single most urgent Needs action job and who to chase for it: the client when the job
 * is in client review, otherwise its owners. Needs action is already sorted most late first,
 * then by priority, so the first job is the one to start with. Null when nothing needs action.
 */
export function chaseFirst(needsActionItems, peopleIndex = {}) {
  const item = needsActionItems[0];
  if (!item) return null;
  const viaClient = item.status === "client_review";
  return {
    item,
    who: viaClient ? item.client : item.owners.map((o) => ownerName(o, peopleIndex)).join(", ") || NO_OWNER_TEXT,
    viaClient,
  };
}

export const EMPTY_FILTERS = Object.freeze({ client: "", owner: "", status: "", priority: "", q: "" });

/** How many filters are set (blank search does not count). */
export function activeFilterCount(filters) {
  return Object.keys(EMPTY_FILTERS).filter((k) => String(filters[k] ?? "").trim() !== "").length;
}

export function hasActiveFilters(filters) {
  return activeFilterCount(filters) > 0;
}

/**
 * Apply the combined filters. `owner` is initials; search matches title, id, client,
 * brand, type and owner full names, case-insensitively, every word must match.
 */
export function filterItems(items, filters, peopleIndex = {}) {
  const words = String(filters.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (filters.client && item.client !== filters.client) return false;
    if (filters.owner && !item.owners.includes(filters.owner)) return false;
    if (filters.status && item.status !== filters.status) return false;
    if (filters.priority && item.priority !== filters.priority) return false;
    if (words.length) {
      const hay = [item.title, item.id, item.client, item.brand, item.type,
        ...item.owners.map((o) => ownerName(o, peopleIndex))].join(" ").toLowerCase();
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}

/**
 * The overloaded state: the real jobs repeated `times` times (OVERLOAD_TIMES x 50 = 250).
 * The first copy is unchanged; later copies get an id suffix (so every id stays unique)
 * and "(copy n)" in the title.
 */
export function makeOverload(items, times = OVERLOAD_TIMES) {
  const out = [];
  for (let n = 1; n <= times; n++) {
    // Copies are labelled in the title so the stress test never looks like a duplication bug.
    for (const item of items) {
      out.push(n === 1 ? { ...item } : { ...item, id: `${item.id}-${n}`, title: `${item.title} (copy ${n})` });
    }
  }
  return out;
}

const DATASETS = ["normal", "empty", "overload"];

/** The demo data set named by ?state=, defaulting to normal. */
export function datasetName(stateParam) {
  return DATASETS.includes(stateParam) ? stateParam : "normal";
}

/** The jobs for a demo data set (the URL calls it ?state=; the code calls it a dataset). */
export function datasetFor(stateParam, items) {
  if (stateParam === "empty") return [];
  if (stateParam === "overload") return makeOverload(items);
  return items;
}

/* ---------- URL query (pure, so it can be tested without a browser) ---------- */

const QUERY_FIELDS = Object.keys(EMPTY_FILTERS);

/**
 * Read filters, view and dataset from a query string. `allowed` maps each select field
 * to the values it can show, so a bad or stale URL can never create a hidden filter.
 */
export function parseQuery(search, allowed = {}) {
  const params = new URLSearchParams(search);
  const filters = { ...EMPTY_FILTERS };
  for (const f of QUERY_FIELDS) {
    const v = params.get(f) ?? "";
    filters[f] = f === "q" || allowed[f]?.has(v) ? v : "";
  }
  const viewParam = params.get("view") ?? "";
  const view = Object.hasOwn(VIEWS, viewParam) ? viewParam : "";
  return { filters, view, dataset: datasetName(params.get("state")) };
}

/** The query string ("" or "?…") for this state, with defaults left out. */
export function buildQuery(filters, view, dataset = "normal") {
  const params = new URLSearchParams();
  if (dataset !== "normal") params.set("state", dataset);
  for (const f of QUERY_FIELDS) {
    const v = String(filters[f] ?? "").trim();
    if (v) params.set(f, v);
  }
  if (view) params.set("view", view);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

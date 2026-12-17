// Pure grouping, sorting and counting functions. No DOM, no clock.
// "today" is always passed in (it comes from data/work-items.json).

export const SECTIONS = ["late", "blocked", "today", "next7", "later", "done"];
export const PRIORITY_RANK = { urgent: 0, high: 1, normal: 2, low: 3 };

export const STATUS_LABELS = {
  todo: "To do",
  in_progress: "In progress",
  client_review: "Client review",
  blocked: "Blocked",
  done: "Done",
};

export const PRIORITY_LABELS = { urgent: "Urgent", high: "High", normal: "Normal", low: "Low" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Tue 17 Nov 2026" */
export function formatFullDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${WEEKDAYS[wd]} ${d} ${MONTHS[m - 1]} ${y}`;
}

/** "Friday 20 November 2026" */
export function formatLongDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${WEEKDAYS_LONG[wd]} ${d} ${MONTHS_LONG[m - 1]} ${y}`;
}

/** Map of initials to { name, role }. */
export function indexPeople(people = []) {
  return Object.fromEntries(people.map((p) => [p.initials, { name: p.name, role: p.role }]));
}

/** Full name for initials, falling back to the initials themselves. */
export function ownerName(initials, peopleIndex) {
  return peopleIndex[initials]?.name ?? initials;
}

const DAY_MS = 86400000;

function toUtc(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Whole days from `today` to `due`. Negative means late. */
export function daysUntil(due, today) {
  return Math.round((toUtc(due) - toUtc(today)) / DAY_MS);
}

/** First match wins: done, late, blocked, today, next7, later. */
export function sectionOf(item, today) {
  if (item.status === "done") return "done";
  const days = daysUntil(item.due, today);
  if (days < 0) return "late";
  if (item.status === "blocked") return "blocked";
  if (days === 0) return "today";
  if (days <= 7) return "next7";
  return "later";
}

/** Earliest due first (most late at the top), then higher priority. */
export function compareItems(a, b) {
  if (a.due !== b.due) return a.due < b.due ? -1 : 1;
  const p = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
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

export function summaryCounts(groups) {
  return {
    needsAction: groups.late.length + groups.blocked.length,
    today: groups.today.length,
    next7: groups.next7.length,
  };
}

/** Text such as "3 days late", "Today", "in 4 days". */
export function relativeDue(due, today) {
  const d = daysUntil(due, today);
  if (d === 0) return "Today";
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

export const EMPTY_FILTERS = Object.freeze({ client: "", owner: "", status: "", priority: "", q: "" });

export function hasActiveFilters(filters) {
  return Object.keys(EMPTY_FILTERS).some((k) => String(filters[k] ?? "").trim() !== "");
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

export const ROW_LIMIT = 15;

/**
 * The overloaded state: the real jobs repeated `times` times (5 x 50 = 250).
 * The first copy keeps its id; later copies get a suffix so every id stays unique.
 */
export function makeOverload(items, times = 5) {
  const out = [];
  for (let n = 1; n <= times; n++) {
    for (const item of items) out.push(n === 1 ? { ...item } : { ...item, id: `${item.id}-${n}` });
  }
  return out;
}

/** Which data set to show, from ?state= (normal, empty or overload). */
export function datasetFor(stateParam, items) {
  if (stateParam === "empty") return [];
  if (stateParam === "overload") return makeOverload(items, 5);
  return items;
}

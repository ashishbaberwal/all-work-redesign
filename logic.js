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
 * Open Needs action jobs counted by owner and by client.
 * `people` maps initials to full names. Owners with no match keep their initials.
 */
export function chaseCounts(needsActionItems, people = {}) {
  const byOwner = new Map();
  const byClient = new Map();
  for (const item of needsActionItems) {
    for (const o of item.owners) {
      const name = people[o] ?? o;
      byOwner.set(name, (byOwner.get(name) ?? 0) + 1);
    }
    byClient.set(item.client, (byClient.get(item.client) ?? 0) + 1);
  }
  const sort = (m) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return { byOwner: sort(byOwner), byClient: sort(byClient) };
}

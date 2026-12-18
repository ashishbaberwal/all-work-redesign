// Tests for the pure logic. Run with: npm test (node --test).

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  PRIORITY_RANK,
  STATUS_LABELS,
  EMPTY_FILTERS,
  groupItems,
  needsAction,
  sectionOf,
  compareItems,
  daysUntil,
  relativeDue,
  addDays,
  isIsoDate,
  formatShortDate,
  formatFullDate,
  formatLongDate,
  filterItems,
  hasActiveFilters,
  activeFilterCount,
  chaseCounts,
  chaseFirst,
  indexPeople,
  labelFor,
  normalizeItems,
  normalizeDirectory,
  ownerName,
  makeOverload,
  datasetFor,
  datasetName,
  parseQuery,
  buildQuery,
} from "../logic.js";
import { esc, idPart, plural } from "../dom.js";

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const { today, items } = readJson("../data/work-items.json");
const people = indexPeople(readJson("../data/people-and-clients.json").people);
const counts = (groups) => Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length]));
const job = (over) => ({ id: "J", title: "T", client: "C", status: "todo", priority: "normal", owners: [], due: today, ...over });

describe("sections (the brief's expected counts)", () => {
  const groups = groupItems(items, today);

  it("reads today from the data file", () => {
    assert.equal(today, "2026-11-20");
  });

  it("matches Late 10, Blocked 3, Due today 5, Next 7 days 12, Later 11, Done 9", () => {
    assert.deepEqual(counts(groups), { late: 10, blocked: 3, today: 5, next7: 12, later: 11, done: 9 });
  });

  it("places every job exactly once", () => {
    assert.equal(Object.values(groups).flat().length, items.length);
  });

  it("counts Needs action as 13, each job once", () => {
    const na = needsAction(groups);
    assert.equal(na.length, 13);
    assert.equal(new Set(na.map((i) => i.id)).size, 13);
  });

  it("keeps the one late, blocked job in Late with its blocked status", () => {
    const lateBlocked = groups.late.filter((i) => i.status === "blocked");
    assert.equal(lateBlocked.length, 1);
    assert.equal(groups.blocked.some((i) => i.id === lateBlocked[0].id), false);
  });

  it("sorts each section by due date, then priority", () => {
    for (const list of Object.values(groups)) {
      for (let i = 1; i < list.length; i++) {
        const [a, b] = [list[i - 1], list[i]];
        const ok = a.due < b.due || (a.due === b.due && PRIORITY_RANK[a.priority] <= PRIORITY_RANK[b.priority]);
        assert.ok(ok, `${a.id} should come before ${b.id}`);
      }
    }
  });
});

describe("sectionOf rules (first match wins)", () => {
  it("puts done first, whatever the date", () => assert.equal(sectionOf(job({ status: "done", due: "2026-11-01" }), today), "done"));
  it("puts a blocked job due today in Blocked", () => assert.equal(sectionOf(job({ status: "blocked" }), today), "blocked"));
  it("puts a blocked, overdue job in Late", () => assert.equal(sectionOf(job({ status: "blocked", due: "2026-11-19" }), today), "late"));
  it("treats day 7 as Next 7 days and day 8 as Later", () => {
    assert.equal(sectionOf(job({ due: "2026-11-27" }), today), "next7");
    assert.equal(sectionOf(job({ due: "2026-11-28" }), today), "later");
  });
  it("puts a job with no date in Later, or Blocked if blocked", () => {
    assert.equal(sectionOf(job({ due: "" }), today), "later");
    assert.equal(sectionOf(job({ due: "", status: "blocked" }), today), "blocked");
  });
});

describe("sorting tiebreaks", () => {
  const same = [
    job({ id: "C", due: "2026-11-21", priority: "critical" }),
    job({ id: "B", due: "2026-11-21", priority: "low" }),
    job({ id: "A", due: "2026-11-21", priority: "urgent" }),
    job({ id: "D", due: "2026-11-21", priority: "critical" }),
  ];
  it("orders by priority, unknown after low, then id, whatever the input order", () => {
    assert.deepEqual([...same].sort(compareItems).map((i) => i.id), ["A", "B", "C", "D"]);
    assert.deepEqual([...same].reverse().sort(compareItems).map((i) => i.id), ["A", "B", "C", "D"]);
  });
  it("sorts jobs with no due date last", () => {
    const sorted = [job({ id: "X", due: "" }), job({ id: "Y", due: "2027-01-01" })].sort(compareItems);
    assert.deepEqual(sorted.map((i) => i.id), ["Y", "X"]);
  });
});

describe("dates", () => {
  it("counts days across month, year and leap-day boundaries", () => {
    assert.equal(daysUntil("2026-12-01", "2026-11-30"), 1);
    assert.equal(daysUntil("2027-01-02", "2026-12-31"), 2);
    assert.equal(daysUntil("2024-03-01", "2024-02-28"), 2);
    assert.ok(Number.isNaN(daysUntil("", today)));
  });
  it("writes relative due text", () => {
    assert.equal(relativeDue("2026-11-17", today), "3 days late");
    assert.equal(relativeDue("2026-11-19", today), "1 day late");
    assert.equal(relativeDue("2026-11-20", today), "Today");
    assert.equal(relativeDue("2026-11-21", today), "Tomorrow");
    assert.equal(relativeDue("2026-11-24", today), "in 4 days");
    assert.equal(relativeDue("", today), "No due date");
  });
  it("adds days across boundaries", () => {
    assert.equal(addDays("2026-11-27", 7), "2026-12-04");
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  });
  it("validates real calendar dates only", () => {
    assert.ok(isIsoDate("2026-11-20"));
    assert.ok(!isIsoDate("2026-02-30"));
    assert.ok(!isIsoDate("20-11-2026"));
    assert.ok(!isIsoDate(undefined));
  });
  it("formats short, full and long dates", () => {
    assert.equal(formatShortDate("2026-11-20"), "Fri 20 Nov");
    assert.equal(formatFullDate("2026-11-17"), "Tue 17 Nov 2026");
    assert.equal(formatLongDate("2026-11-20"), "Friday 20 November 2026");
    assert.equal(formatFullDate(""), "No due date");
    assert.equal(formatLongDate("bad"), "");
  });
});

describe("filters", () => {
  const run = (f) => filterItems(items, { ...EMPTY_FILTERS, ...f }, people);
  const nonEmptyAndAll = (list, pred) => list.length > 0 && list.every(pred);

  it("returns everything with no filters", () => assert.equal(run({}).length, 50));
  it("filters by client", () => assert.ok(nonEmptyAndAll(run({ client: "Bloom Skincare" }), (i) => i.client === "Bloom Skincare")));
  it("filters by owner initials", () => assert.ok(nonEmptyAndAll(run({ owner: "PS" }), (i) => i.owners.includes("PS"))));
  it("filters by status and priority", () => {
    assert.ok(nonEmptyAndAll(run({ status: "client_review" }), (i) => i.status === "client_review"));
    assert.ok(nonEmptyAndAll(run({ priority: "urgent" }), (i) => i.priority === "urgent"));
  });
  it("combines filters", () => {
    const both = run({ client: "Bloom Skincare", status: "client_review" });
    assert.ok(nonEmptyAndAll(both, (i) => i.client === "Bloom Skincare" && i.status === "client_review"));
    assert.ok(both.length < run({ client: "Bloom Skincare" }).length);
  });
  it("searches owner full names, case-insensitively", () => {
    assert.deepEqual(run({ q: "pranav" }).map((i) => i.id), items.filter((i) => i.owners.includes("PS")).map((i) => i.id));
  });
  it("needs every search word to match, in any field and order", () => {
    assert.ok(nonEmptyAndAll(run({ q: "thumbnails halo" }), (i) => i.title.includes("Halo") && i.title.includes("thumbnails")));
    assert.equal(run({ q: "WRD-128" }).length, 1);
    assert.equal(run({ q: "zzz-no-match" }).length, 0);
  });
  it("counts active filters, ignoring blank search", () => {
    assert.equal(hasActiveFilters(EMPTY_FILTERS), false);
    assert.equal(hasActiveFilters({ ...EMPTY_FILTERS, q: "  " }), false);
    assert.equal(activeFilterCount({ ...EMPTY_FILTERS, q: "x", owner: "PS" }), 2);
  });
});

describe("chase counts", () => {
  const na = needsAction(groupItems(items, today));
  const chase = chaseCounts(na, people);

  it("counts each owner's Needs action jobs, by full name", () => {
    for (const o of chase.byOwner) {
      assert.equal(o.count, na.filter((i) => i.owners.includes(o.key)).length);
      assert.notEqual(o.name, o.key);
    }
  });
  it("counts clients and how many of their jobs are in client review", () => {
    assert.equal(chase.byClient.reduce((a, c) => a + c.count, 0), 13);
    assert.equal(chase.byClient.reduce((a, c) => a + c.inReview, 0), na.filter((i) => i.status === "client_review").length);
  });
  it("sorts by count, then name", () => {
    for (const list of [chase.byOwner, chase.byClient]) {
      for (let i = 1; i < list.length; i++) {
        const [a, b] = [list[i - 1], list[i]];
        assert.ok(a.count > b.count || (a.count === b.count && a.name.localeCompare(b.name) <= 0));
      }
    }
  });
  it("names one job to start with: the most late, then highest priority", () => {
    const first = chaseFirst(na, people);
    assert.equal(first.item.id, na[0].id);
    assert.equal(first.item.due, na.map((i) => i.due).sort()[0]);
    assert.equal(chaseFirst([], people), null);
  });
  it("chases the client for a job in client review, else the owners", () => {
    assert.deepEqual(chaseFirst([job({ status: "client_review", client: "Acme", owners: ["PS"] })], people).who, "Acme");
    assert.equal(chaseFirst([job({ owners: ["PS", "RM"] })], people).who, "Pranav Shah, Riya Menon");
    assert.equal(chaseFirst([job({ owners: [] })], people).who, "Unassigned");
  });
  it("gives no owner chips for a job with no owners", () => {
    assert.deepEqual(chaseCounts([job({ owners: [] })], people).byOwner, []);
  });
});

describe("normalising data", () => {
  const messy = normalizeItems([
    { id: "X1", title: "No owners or date", client: "C" },
    { id: "X1", title: "Duplicate id", due: "2026-02-30", owners: ["RM"], status: "blocked" },
    null,
    { title: 42, due: "2026-11-19", owners: "RM", status: "on_hold" },
  ]);

  it("skips non-objects and keeps ids unique and positional", () => {
    assert.deepEqual(messy.map((i) => i.id), ["X1", "X1 (2)", "item-4"]);
  });
  it("defaults owners, dates, status and priority", () => {
    assert.deepEqual(messy[0].owners, []);
    assert.equal(messy[0].due, "");
    assert.equal(messy[0].status, "todo");
    assert.equal(messy[0].priority, "normal");
    assert.equal(messy[1].due, "", "30 Feb is not a date");
    assert.equal(messy[2].title, "42");
  });
  it("leaves the real data unchanged", () => assert.deepEqual(normalizeItems(items), items));
  it("treats objects and arrays in text fields as missing", () => {
    const [o] = normalizeItems([{ id: "O", title: { a: 1 }, client: ["x"], owners: [{ a: 1 }, "PS", 7], due: "2026-11-20" }]);
    assert.equal(o.title, "Untitled job");
    assert.equal(o.client, "No client");
    assert.deepEqual(o.owners, ["PS", "7"]);
  });
  it("does not read built-in object keys as labels, ranks or people", () => {
    assert.equal(labelFor(STATUS_LABELS, "constructor"), "Constructor");
    assert.equal(labelFor(STATUS_LABELS, "toString"), "ToString");
    assert.equal(ownerName("constructor", people), "constructor");
    const sorted = [job({ id: "B", priority: "toString" }), job({ id: "A", priority: "low" })].sort(compareItems);
    assert.deepEqual(sorted.map((i) => i.id), ["A", "B"]);
  });
  it("labels unknown values readably", () => {
    assert.equal(labelFor(STATUS_LABELS, "on_hold"), "On hold");
    assert.equal(labelFor(STATUS_LABELS, "client_review"), "Client review");
    assert.equal(labelFor(STATUS_LABELS, ""), "Unknown");
  });
});

describe("normalising the people and clients file", () => {
  const dir = normalizeDirectory({
    people: [{ initials: "AB" }, { initials: "CD", name: 42, role: { x: 1 } }, null, { name: "No initials" }, "junk"],
    clients: [{ name: "Acme", brands: ["A", 3, null] }, null, { brands: [] }, { name: "" }],
  });
  it("keeps people with initials, falling back to them for a missing name", () => {
    assert.deepEqual(dir.people, [{ initials: "AB", name: "AB", role: "" }, { initials: "CD", name: "42", role: "" }]);
  });
  it("keeps clients with a name", () => {
    assert.deepEqual(dir.clients, [{ name: "Acme", brands: ["A", "3"] }]);
  });
  it("survives a missing or wrong-shaped file", () => {
    assert.deepEqual(normalizeDirectory(null), { people: [], clients: [] });
    assert.deepEqual(normalizeDirectory({ people: "x", clients: 1 }), { people: [], clients: [] });
  });
  it("leaves the real file unchanged", () => {
    const real = readJson("../data/people-and-clients.json");
    assert.deepEqual(normalizeDirectory(real), real);
  });
});

describe("demo states", () => {
  const big = makeOverload(items);
  it("makes 250 jobs with unique ids and labelled copies", () => {
    assert.equal(big.length, 250);
    assert.equal(new Set(big.map((i) => i.id)).size, 250);
    assert.ok(big[50].title.endsWith("(copy 2)"));
    assert.equal(big[0].title, items[0].title);
  });
  it("scales every section count by 5", () => {
    assert.deepEqual(counts(groupItems(big, today)), { late: 50, blocked: 15, today: 25, next7: 60, later: 55, done: 45 });
  });
  it("picks the data set from ?state=", () => {
    assert.equal(datasetFor("empty", items).length, 0);
    assert.equal(datasetFor("overload", items).length, 250);
    assert.equal(datasetFor("anything-else", items), items);
    assert.equal(datasetName("bogus"), "normal");
    assert.equal(datasetName(null), "normal");
  });
});

describe("URL query", () => {
  const allowed = { client: new Set(["Halo Jewellers"]), owner: new Set(["PS"]), status: new Set(["blocked"]), priority: new Set(["high"]) };

  it("reads known values and drops unknown ones", () => {
    const r = parseQuery("?client=Halo%20Jewellers&owner=ZZ&q=film&view=needs&state=overload", allowed);
    assert.deepEqual(r.filters, { ...EMPTY_FILTERS, client: "Halo Jewellers", q: "film" });
    assert.equal(r.view, "needs");
    assert.equal(r.dataset, "overload");
  });
  it("ignores an unknown view and state", () => {
    const r = parseQuery("?view=nope&state=bogus", allowed);
    assert.equal(r.view, "");
    assert.equal(r.dataset, "normal");
  });
  it("writes only non-default values, and round-trips", () => {
    assert.equal(buildQuery(EMPTY_FILTERS, "", "normal"), "");
    const q = buildQuery({ ...EMPTY_FILTERS, owner: "PS", q: " film " }, "today", "overload");
    assert.equal(q, "?state=overload&owner=PS&q=film&view=today");
    const back = parseQuery(q, allowed);
    assert.equal(back.filters.owner, "PS");
    assert.equal(back.view, "today");
  });
});

describe("escaping and helpers", () => {
  it("escapes HTML special characters", () => {
    assert.equal(esc(`<img src=x onerror="a('b')">&`), "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;");
    assert.equal(esc(null), "");
  });
  it("makes safe, collision-free ids", () => {
    assert.equal(idPart("WRD-101"), "WRD-101");
    assert.notEqual(idPart("A.1"), idPart("A_1"));
    assert.match(idPart("WRD 1 (2)"), /^[A-Za-z0-9_-]+$/);
  });
  it("pluralises", () => {
    assert.equal(plural(1, "job", "jobs"), "1 job");
    assert.equal(plural(3, "job", "jobs"), "3 jobs");
  });
});

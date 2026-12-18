// Renders the sectioned work list: section headers, rows and row details.

// Every value interpolated into HTML goes through esc(), constants included, so the rule
// has no exceptions. Parameters that already hold escaped HTML end in "Html".

import { esc, idPart } from "./dom.js";
import {
  ROW_LIMIT,
  VIEWS,
  NO_OWNER_TEXT,
  labelFor,
  STATUS_LABELS,
  PRIORITY_LABELS,
  relativeDue,
  daysUntil,
  addDays,
  formatShortDate,
  formatFullDate,
  ownerName,
} from "./logic.js";

const SECTION_META = {
  late: { title: "Late", noun: "late jobs", collapsible: false, empty: "Nothing is late." },
  blocked: { title: "Blocked", noun: "blocked jobs", collapsible: false, empty: "Nothing is blocked." },
  today: { title: VIEWS.today.label, noun: "jobs due today", collapsible: false, empty: "Nothing is due today." },
  next7: { title: VIEWS.next7.label, noun: "jobs due in the next 7 days", collapsible: false, empty: "Nothing is due in the next 7 days." },
  later: { title: "Later", noun: "later jobs", collapsible: true, empty: "Nothing is due later." },
  done: { title: "Done", noun: "done jobs", collapsible: true, empty: "Nothing is done yet." },
};

/** Short line under each section title, built from the data's own "today". */
function sectionHint(key, today) {
  switch (key) {
    case "late": return "Past the due date and not done";
    case "blocked": return "Marked blocked, not yet late";
    case "today": return formatShortDate(today);
    case "next7": return `${formatShortDate(addDays(today, 1))} to ${formatShortDate(addDays(today, 7))}`;
    case "later": return `After ${formatShortDate(addDays(today, 7))}`;
    case "done": return "Finished";
    default: return "";
  }
}

function dueCell(item, section, today) {
  if (section === "done") {
    return `<span class="due due--done">Done</span>`;
  }
  const days = daysUntil(item.due, today);
  const tone = Number.isNaN(days) ? "none" : days < 0 ? "late" : days === 0 ? "today" : "upcoming";
  return `<span class="due due--${esc(tone)}">${esc(relativeDue(item.due, today))}</span>`;
}

function statusPill(status) {
  // Known statuses get their own style; anything else shares one neutral "other" style.
  const kind = Object.hasOwn(STATUS_LABELS, status) ? status : "other";
  return `<span class="status status--${esc(kind)}">${esc(labelFor(STATUS_LABELS, status))}</span>`;
}

function priorityFlag(priority) {
  if (priority !== "high" && priority !== "urgent") return `<span class="job__priority"></span>`;
  return `<span class="job__priority"><span class="flag flag--${esc(priority)}">${esc(PRIORITY_LABELS[priority])}<span class="visually-hidden"> priority</span></span></span>`;
}

function chaseLine(item, people) {
  if (item.status === "client_review") {
    return `${esc(item.client)}: the job is waiting on client review`;
  }
  return item.owners.length ? item.owners.map((o) => esc(ownerName(o, people))).join(", ") : esc(NO_OWNER_TEXT);
}

/**
 * Who to chase, on the row itself. For a job in client review the ball is with the client,
 * so the row says "Chase <client>" first and keeps the owners underneath.
 */
function ownersCell(item, ownersHtml) {
  if (item.status === "client_review") {
    return `<span class="job__owners job__owners--client">
      <span class="job__chase">Chase ${esc(item.client)}</span>
      <span class="job__owners-list"><span class="visually-hidden">Owners: </span>${ownersHtml}</span>
    </span>`;
  }
  return `<span class="job__owners"><span class="visually-hidden">Owners: </span>${ownersHtml}</span>`;
}

function rowDetail(item, people, detailId, open) {
  const ownersHtml = item.owners.length
    ? item.owners
      .map((o) => {
        const p = Object.hasOwn(people, o) ? people[o] : null;
        return p ? `${esc(p.name)} <span class="muted">(${esc(p.role)})</span>` : esc(o);
      })
      .join("<br>")
    : esc(NO_OWNER_TEXT);
  return `
    <div class="job__detail" id="${detailId}"${open ? "" : " hidden"}>
      <dl class="facts">
        <div><dt>ID</dt><dd class="mono">${esc(item.id)}</dd></div>
        <div><dt>Type</dt><dd>${esc(item.type || "Not set")}</dd></div>
        <div><dt>Due</dt><dd>${esc(formatFullDate(item.due))}</dd></div>
        <div><dt>Priority</dt><dd>${esc(labelFor(PRIORITY_LABELS, item.priority))}</dd></div>
        <div><dt>Status</dt><dd>${esc(labelFor(STATUS_LABELS, item.status))}</dd></div>
        <div class="facts__owners"><dt>Owners</dt><dd>${ownersHtml}</dd></div>
        <div class="facts__wide"><dt>Chase</dt><dd>${chaseLine(item, people)}</dd></div>
      </dl>
    </div>`;
}

function renderRow(item, section, ctx) {
  const { today, people, openRow } = ctx;
  const base = `job-${idPart(item.id)}`;
  const open = openRow === item.id;
  const ownersHtml = item.owners.length
    ? item.owners.map((o) => esc(ownerName(o, people))).join(", ")
    : `<span class="muted">${esc(NO_OWNER_TEXT)}</span>`;
  const brand = item.brand ? ` · ${esc(item.brand)}` : "";
  return `
    <li class="job${section === "done" ? " job--done" : ""}${open ? " is-open" : ""}">
      <button type="button" class="job__summary" id="${base}" data-row="${esc(item.id)}"
        aria-expanded="${open}" aria-controls="${base}-detail">
        ${dueCell(item, section, today)}
        <span class="job__main">
          <span class="job__title">${esc(item.title)}</span>
          <span class="job__meta">${esc(item.client)}${brand}</span>
        </span>
        <span class="job__status"><span class="visually-hidden">Status: </span>${statusPill(item.status)}</span>
        ${ownersCell(item, ownersHtml)}
        ${priorityFlag(item.priority)}
        <span class="job__chevron" aria-hidden="true"></span>
      </button>
      ${rowDetail(item, people, `${base}-detail`, open)}
    </li>`;
}

/** Later and Done start collapsed, but open while filtering so matches are not hidden. A user's toggle wins. */
function isCollapsed(key, ctx) {
  if (!SECTION_META[key].collapsible) return false;
  const chosen = ctx.sectionChoice.get(key);
  return chosen !== undefined ? !chosen : !ctx.filtered;
}

function sectionTitle(key, count, collapsed, listId) {
  const meta = SECTION_META[key];
  const countHtml = `<span class="section__count">${count}<span class="visually-hidden"> ${count === 1 ? "job" : "jobs"}</span></span>`;
  const nameHtml = `<span class="section__name">${esc(meta.title)}</span>${countHtml}`;
  if (!meta.collapsible) return nameHtml;
  return `<button type="button" class="section__toggle" data-toggle-section="${esc(key)}"
      aria-expanded="${!collapsed}" aria-controls="${esc(listId)}">
      ${nameHtml}<span class="section__chevron" aria-hidden="true"></span>
    </button>`;
}

/** The rows, capped at ROW_LIMIT with a "Show all" button, or a one-line empty message. */
function sectionBody(key, items, ctx, collapsed, listId) {
  const meta = SECTION_META[key];
  if (collapsed) return `<div id="${esc(listId)}" hidden></div>`;
  if (!items.length) return `<p class="section__empty" id="${esc(listId)}">${esc(meta.empty)}</p>`;

  const expanded = ctx.expanded.has(key);
  const rows = items.length > ROW_LIMIT && !expanded ? items.slice(0, ROW_LIMIT) : items;
  const more = items.length > ROW_LIMIT
    ? `<div class="section__more">
        <button type="button" class="button" data-show-all="${esc(key)}" aria-controls="${esc(listId)}" aria-expanded="${expanded}">
          ${expanded ? "Show fewer" : `Show all ${items.length} ${esc(meta.noun)}`}
        </button>
        <span class="section__more-note">${expanded ? `Showing all ${items.length}` : `Showing ${ROW_LIMIT} of ${items.length}`}</span>
      </div>`
    : "";
  return `<ul class="jobs" id="${esc(listId)}">${rows.map((i) => renderRow(i, key, ctx)).join("")}</ul>${more}`;
}

export function renderSection(key, items, ctx) {
  const headingId = `section-${key}-title`;
  const listId = `section-${key}-list`;
  const collapsed = isCollapsed(key, ctx);
  return `
    <section class="section section--${esc(key)}" aria-labelledby="${esc(headingId)}">
      <header class="section__head">
        <h2 id="${esc(headingId)}">${sectionTitle(key, items.length, collapsed, listId)}</h2>
        <p class="section__hint">${esc(sectionHint(key, ctx.today))}</p>
      </header>
      ${sectionBody(key, items, ctx, collapsed, listId)}
    </section>`;
}

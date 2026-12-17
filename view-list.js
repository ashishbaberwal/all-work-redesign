// Renders the sectioned work list: section headers, rows and row details.

import { esc, idPart } from "./dom.js";
import {
  ROW_LIMIT,
  labelFor,
  STATUS_LABELS,
  PRIORITY_LABELS,
  relativeDue,
  daysUntil,
  formatFullDate,
  ownerName,
} from "./logic.js";

const SECTION_META = {
  late: { title: "Late", noun: "late jobs", collapsible: false, empty: "Nothing is late." },
  blocked: { title: "Blocked", noun: "blocked jobs", collapsible: false, empty: "Nothing is blocked." },
  today: { title: "Due today", noun: "jobs due today", collapsible: false, empty: "Nothing is due today." },
  next7: { title: "Next 7 days", noun: "jobs due in the next 7 days", collapsible: false, empty: "Nothing is due in the next 7 days." },
  later: { title: "Later", noun: "later jobs", collapsible: true, empty: "Nothing is due later." },
  done: { title: "Done", noun: "done jobs", collapsible: true, empty: "Nothing is done yet." },
};

/** Short line under each section title, built from the data's own "today". */
function sectionHint(key, today) {
  const plus = (n) => {
    const [y, m, d] = today.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  };
  const short = (iso) => formatFullDate(iso).split(" ").slice(0, 3).join(" ");
  switch (key) {
    case "late": return "Past the due date and not done";
    case "blocked": return "Marked blocked, not yet late";
    case "today": return short(today);
    case "next7": return `${short(plus(1))} to ${short(plus(7))}`;
    case "later": return `After ${short(plus(7))}`;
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
  return `<span class="due due--${tone}">${esc(relativeDue(item.due, today))}</span>`;
}

function statusPill(status) {
  // Known statuses get their own style; anything else shares one neutral "other" style.
  const kind = Object.hasOwn(STATUS_LABELS, status) ? status : "other";
  return `<span class="status status--${kind}">${esc(labelFor(STATUS_LABELS, status))}</span>`;
}

function priorityFlag(priority) {
  if (priority !== "high" && priority !== "urgent") return `<span class="job__priority"></span>`;
  return `<span class="job__priority"><span class="flag flag--${priority}">${PRIORITY_LABELS[priority]}<span class="visually-hidden"> priority</span></span></span>`;
}

function chaseLine(item, people) {
  if (item.status === "client_review") {
    return `${esc(item.client)}: the job is waiting on client review`;
  }
  return item.owners.length ? item.owners.map((o) => esc(ownerName(o, people))).join(", ") : "Nobody assigned yet";
}

/**
 * Who to chase, on the row itself. For a job in client review the ball is with the client,
 * so the row says "Chase <client>" first and keeps the owners underneath.
 */
function ownersCell(item, owners) {
  if (item.status === "client_review") {
    return `<span class="job__owners job__owners--client">
      <span class="job__chase">Chase ${esc(item.client)}</span>
      <span class="job__owners-list"><span class="visually-hidden">Owners: </span>${owners}</span>
    </span>`;
  }
  return `<span class="job__owners"><span class="visually-hidden">Owners: </span>${owners}</span>`;
}

function rowDetail(item, people, detailId, open) {
  const owners = item.owners.length
    ? item.owners
      .map((o) => {
        const p = people[o];
        return p ? `${esc(p.name)} <span class="muted">(${esc(p.role)})</span>` : esc(o);
      })
      .join("<br>")
    : "Nobody assigned";
  return `
    <div class="job__detail" id="${detailId}"${open ? "" : " hidden"}>
      <dl class="facts">
        <div><dt>ID</dt><dd class="mono">${esc(item.id)}</dd></div>
        <div><dt>Type</dt><dd>${esc(item.type || "Not set")}</dd></div>
        <div><dt>Due</dt><dd>${esc(formatFullDate(item.due))}</dd></div>
        <div><dt>Priority</dt><dd>${esc(labelFor(PRIORITY_LABELS, item.priority))}</dd></div>
        <div><dt>Status</dt><dd>${esc(labelFor(STATUS_LABELS, item.status))}</dd></div>
        <div class="facts__owners"><dt>Owners</dt><dd>${owners}</dd></div>
        <div class="facts__wide"><dt>Chase</dt><dd>${chaseLine(item, people)}</dd></div>
      </dl>
    </div>`;
}

function renderRow(item, section, ctx) {
  const { today, people, openRow } = ctx;
  const base = `job-${idPart(item.id)}`;
  const open = openRow === item.id;
  const owners = item.owners.length
    ? item.owners.map((o) => esc(ownerName(o, people))).join(", ")
    : `<span class="muted">Unassigned</span>`;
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
        ${ownersCell(item, owners)}
        ${priorityFlag(item.priority)}
        <span class="job__chevron" aria-hidden="true"></span>
      </button>
      ${rowDetail(item, people, `${base}-detail`, open)}
    </li>`;
}

export function renderSection(key, items, ctx) {
  const meta = SECTION_META[key];
  const headingId = `section-${key}-title`;
  const listId = `section-${key}-list`;
  // Later and Done start collapsed, but open while filtering so matches are not hidden.
  // A section the user toggled keeps their choice.
  const chosen = ctx.sectionChoice.get(key);
  const collapsed = meta.collapsible && (chosen !== undefined ? !chosen : !ctx.filtered);
  const count = `<span class="section__count">${items.length}<span class="visually-hidden"> ${items.length === 1 ? "job" : "jobs"}</span></span>`;

  const title = meta.collapsible
    ? `<button type="button" class="section__toggle" data-toggle-section="${key}"
         aria-expanded="${!collapsed}" aria-controls="${listId}">
         <span class="section__name">${meta.title}</span>${count}
         <span class="section__chevron" aria-hidden="true"></span>
       </button>`
    : `<span class="section__name">${meta.title}</span>${count}`;

  let body = "";
  if (!collapsed && items.length) {
    // Long sections show the first ROW_LIMIT rows, then a "Show all" button.
    const expanded = ctx.expanded.has(key);
    const limited = items.length > ROW_LIMIT && !expanded;
    const rows = limited ? items.slice(0, ROW_LIMIT) : items;
    const more = items.length > ROW_LIMIT
      ? `<div class="section__more">
           <button type="button" class="button" data-show-all="${key}" aria-controls="${listId}" aria-expanded="${expanded}">
             ${expanded ? `Show fewer` : `Show all ${items.length} ${meta.noun}`}
           </button>
           <span class="section__more-note">${expanded ? `Showing all ${items.length}` : `Showing ${ROW_LIMIT} of ${items.length}`}</span>
         </div>`
      : "";
    body = `<ul class="jobs" id="${listId}">${rows.map((i) => renderRow(i, key, ctx)).join("")}</ul>${more}`;
  } else if (!collapsed) {
    body = `<p class="section__empty" id="${listId}">${meta.empty}</p>`;
  } else {
    body = `<div id="${listId}" hidden></div>`;
  }

  return `
    <section class="section section--${key}" aria-labelledby="${headingId}">
      <header class="section__head">
        <h2 id="${headingId}">${title}</h2>
        <p class="section__hint">${esc(sectionHint(key, ctx.today))}</p>
      </header>
      ${body}
    </section>`;
}

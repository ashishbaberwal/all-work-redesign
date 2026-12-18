// Summary tiles (questions 1 and 2) and the chase strip (question 3).

import { esc, plural } from "./dom.js";
import { VIEWS, relativeDue, STATUS_LABELS, labelFor } from "./logic.js";

function highCount(list) {
  return list.filter((i) => i.priority === "high" || i.priority === "urgent").length;
}

function tile(key, count, detail, activeView) {
  const pressed = activeView === key;
  return `
    <button type="button" class="tile tile--${esc(key)}${count === 0 ? " is-zero" : ""}"
      data-view="${esc(key)}" aria-pressed="${pressed}">
      <span class="tile__label">${esc(VIEWS[key].label)}</span>
      <span class="tile__count">${count}</span>
      <span class="tile__detail">${esc(detail)}</span>
    </button>`;
}

export function renderTiles(groups, activeView) {
  const late = groups.late.length;
  const blocked = groups.blocked.length;
  const needs = late + blocked;

  const needsDetail = needs === 0 ? "Nothing late or blocked" : `${late} late · ${blocked} blocked, not yet late`;

  const t = groups.today.length;
  const todayHigh = highCount(groups.today);
  const todayDetail = t === 0 ? "Nothing due today" : todayHigh ? `${todayHigh} high or urgent` : "None high or urgent";

  const n = groups.next7.length;
  const nextHigh = highCount(groups.next7);
  const nextDetail = n === 0 ? "Nothing due in the next 7 days" : nextHigh ? `${nextHigh} high or urgent` : "None high or urgent";

  return [
    tile("needs", needs, needsDetail, activeView),
    tile("today", t, todayDetail, activeView),
    tile("next7", n, nextDetail, activeView),
  ].join("");
}

// The visible text is the accessible name (so voice control matches what is on screen);
// hidden words only add context after it.
function chip(kind, entry, active, extra = "") {
  return `
    <li><button type="button" class="chip${active ? " is-active" : ""}" data-chase-${kind}="${esc(entry.key)}"
      aria-pressed="${active}">
      <span class="chip__name">${esc(entry.name)}</span>
      <span class="chip__count">${entry.count}<span class="visually-hidden"> ${entry.count === 1 ? "job needs" : "jobs need"} action</span></span>
      ${extra ? `<span class="chip__extra">${esc(extra)}</span>` : ""}
    </button></li>`;
}

/** "Start with": one job and one name, so question 3 has a single answer before the lists. */
function startWith(first, today) {
  if (!first) return "";
  const { item, who, viaClient } = first;
  const why = viaClient
    ? "waiting on client review"
    : labelFor(STATUS_LABELS, item.status).toLowerCase();
  return `
    <p class="chase__first">
      <span class="chase__first-label">Start with</span>
      <button type="button" class="link-button chase__first-job" data-open-row="${esc(item.id)}">
        <strong>${esc(who)}</strong>: ${esc(item.title)}
      </button>
      <span class="chase__first-why">${esc(relativeDue(item.due, today))}, ${esc(why)}</span>
    </p>`;
}

export function renderChase(chase, filters, filtered = false, first = null, today = "") {
  if (!chase.byOwner.length && !chase.byClient.length) {
    const why = filtered ? "none of the filtered jobs are late or blocked" : "nothing is late or blocked";
    return `<p class="chase__none">Nobody to chase: ${why}.</p>`;
  }
  const owners = chase.byOwner.map((o) => chip("owner", o, filters.owner === o.key)).join("");
  const clients = chase.byClient
    .map((c) => chip("client", c, filters.client === c.key, c.inReview ? `${c.inReview} late, waiting on client` : ""))
    .join("");
  return `
    ${startWith(first, today)}
    <div class="chase__group">
      <h3 class="chase__label" id="chase-owners">Owners</h3>
      <ul class="chips" aria-labelledby="chase-owners">${owners}</ul>
    </div>
    <div class="chase__group">
      <h3 class="chase__label" id="chase-clients">Clients</h3>
      <ul class="chips" aria-labelledby="chase-clients">${clients}</ul>
    </div>`;
}

/**
 * "Showing 4 jobs of 50 in Needs action", with the actions to widen the view again.
 * With no matches the no-match message has its own Clear filters button, so this one is left out.
 */
export function renderResultBar(shown, total, view) {
  const viewHtml = view ? ` in <strong>${esc(VIEWS[view].label)}</strong>` : "";
  return `
    <span>Showing <strong>${esc(plural(shown, "job", "jobs"))}</strong> of ${total}${viewHtml}</span>
    <span class="result-bar__actions">
      ${view ? `<button type="button" class="link-button" data-action="all-sections">Show all sections</button>` : ""}
      ${shown ? `<button type="button" class="link-button" data-action="clear-all">Clear filters</button>` : ""}
    </span>`;
}

# All work: “What do I do first?”

A redesign of the **All work** screen of a studio work tracker, so a producer opening it at 10 am can see what is late, what is due, and who to chase, in seconds.

**Live:** https://all-work-redesign.vercel.app ([empty](https://all-work-redesign.vercel.app/?state=empty) · [250 jobs](https://all-work-redesign.vercel.app/?state=overload)) · **Repo:** https://github.com/ashishbaberwal/all-work-redesign

| Before | After |
| --- | --- |
| ![The starting screen: one flat table of 50 jobs](docs/starting-screen.png) | ![The redesign: summary tiles, chase strip and urgency sections](docs/screenshots/laptop-light.png) |

## The three questions

The user is a producer or account lead deciding what to do first at 10 am.

1. **What is late or blocked?** It needs action now.
2. **What is due today, and in the next 7 days?** It sets the order of the day.
3. **Who do I chase?** The owner, or the client when the job is waiting on client review.

Each one has a fixed place on the screen: the **Needs action** tile and the Late and Blocked sections (1), the **Due today** and **Next 7 days** tiles and sections (2), and the **Who to chase** strip (3).

## What changed and why

**Grouped.** The flat 50-row table became sections in order of urgency: Late, Blocked, Due today, Next 7 days, Later, Done. Each job sits in one section (first match: Done, Late, Blocked, Due today, Next 7 days, Later), so position tells you urgency before you read anything. A job that is both late and blocked sits in Late and keeps its Blocked label. Within a section, jobs sort by due date (most days late first), then priority.

**Added.** Three summary tiles, *Needs action 13*, *Due today 5* and *Next 7 days 12*, answer questions 1 and 2 at a glance. Pressing a tile filters the list to its sections. A **Who to chase** strip counts the Needs action jobs by owner (full name) and by client, and each chip filters the list. Client chips also say how many of those jobs are *in client review*, because those are chased with the client, not the owner. Those rows say **Chase Sunrise Foods** above the owners, so the answer is on the row itself.

**Moved.** The due date moved to the left and became words: “3 days late”, “Today”, “in 4 days”. The reader does no date arithmetic. Client and brand merged onto one line under the title.

**Hidden behind a click.** ID, type, the full due date, the priority in words, and owner roles. They are needed sometimes, not for triage. Nothing was dropped: every field is still on the page.

**Quietened.** Priority shows on the row only when it is High or Urgent. It stands out because it is rare. Normal and Low go in the detail.

**Collapsed.** Later and Done, with their counts. They are not today's work. While filtering they open, so matches are never hidden.

**Removed.** The placeholder sidebar links (Shoots, Post, Deliveries, Admin, Hiring) went nowhere. The client links became the Client filter.

**Not invented.** The data has no reason for a block, so the screen shows none.

## Behaviour

- **Today is 20 Nov 2026**, read from `data/work-items.json`, never the device clock.
- **Filters:** client, owner (full name), status, priority and search (title, ID, client, brand, type, owner name). They combine and update every count, the tiles and the chase strip included. *Clear filters (n)* resets them in one click. Filter state lives in the URL, so a view can be shared. `/` focuses search and `Escape` clears it.
- **States:** a *Demo data* switcher in the top bar, or `?state=empty` (“No work yet”) and `?state=overload` (the 50 real jobs repeated to 250, with unique IDs). Each section shows 15 rows, then *Show all*. A filter with no matches gets its own message naming the filters, so it is never mistaken for an empty workspace.
- **Themes:** light and dark from one set of colour tokens. The page follows the device until you pick one, then remembers it.
- **Phone:** below 700 px rows become cards, filters fold behind a *Filters* button, and chase chips scroll sideways in one row so the list starts sooner. Pressing a tile or chip scrolls to the results. There is no sideways page scroll at 320 or 360 px.
- **Bad data:** jobs with a missing or impossible date, no owners, a duplicate ID or an unknown status are still shown and filterable, never dropped. A failed load shows an error with *Try again*.
- **Accessibility:** lateness, blocked, client review and priority are always words, with shape and colour only as reinforcement. Everything works by keyboard with visible focus. Sections are headed regions, rows are disclosure buttons, and filter results are announced to screen readers.
- **Consistency:** one 4 px spacing scale, five type sizes, and semantic colour tokens in `styles.css`.

No fields were added to the data.

## How AI was used

I used an AI coding agent (Kiro) as a pair programmer, working milestone by milestone with a commit for each, so the history shows how the design developed.

- **I decided** the three questions, the section rules, what to cut, group and hide, and the chase-the-client rule for jobs in client review. The agent drafted code against those decisions, and I reviewed each milestone in the browser.
- **Tests first:** the grouping, sorting, filtering, chase and overload logic is in `logic.js` as pure functions. A Node test asserts the PRD's counts (10 / 3 / 5 / 12 / 11 / 9, Needs action 13) before any UI was built.
- **Independent review:** separate agent sessions reviewed the work in a clean context, and I fixed what they found:
  - **PRD check:** every requirement passed.
  - **Accessibility audit:** found a clipped focus ring on phone cards, control borders under 3:1 contrast, and titles crushed between 700 and 860 px.
  - **Code review:** found typed search lost on a fast click, a theme toggle stuck when storage is blocked, and malformed data blanking the page.
  - **Production audit:** asked for security headers, parallel module and data loading, and a fix for iOS zooming on fields.
  - **Design review:** pointed out that client-review rows did not say who to chase, and that the phone layout pushed the list below the fold.
- **Measured:** Lighthouse on production with 250 jobs gave mobile Performance 98, Accessibility 100, Best Practices 100 and SEO 100 (LCP 1.8 s, CLS 0). Desktop gave 100 / 100 / 100, and SEO 100 once `robots.txt` was added.
- **Verification:** I checked every milestone in a headless browser for console errors and sideways scroll in all states and both themes, and redeployed after the final checks. I did not run the 5-second test on a real person.

## Screenshots

| Laptop, dark | Phone, light | Phone, dark |
| --- | --- | --- |
| ![Laptop in dark theme](docs/screenshots/laptop-dark.png) | ![Phone in light theme](docs/screenshots/phone-light.png) | ![Phone in dark theme](docs/screenshots/phone-dark.png) |

| Overloaded (250 jobs) | Empty | No match |
| --- | --- | --- |
| ![250 jobs, 15 rows per section and Show all](docs/screenshots/overload.png) | ![Empty state: No work yet](docs/screenshots/empty-dark.png) | ![No jobs match these filters](docs/screenshots/no-match-phone.png) |

## Run it

No install and no build step.

```bash
python3 -m http.server 8000     # then open http://localhost:8000
node tests/logic.test.js        # or: npm test
```

`index.html` must be served, because browsers block `fetch` from `file://`.

## Files

| File | Role |
| --- | --- |
| `logic.js` | Pure functions: sections, sorting, relative dates, filters, chase counts, overload data |
| `app.js` | State, rendering and events |
| `view-list.js`, `view-summary.js`, `view-states.js` | HTML for sections and rows, tiles and chase strip, empty, no-match and error states |
| `filters.js` | Filter controls and URL sync |
| `theme.js`, `theme-init.js` | Theme toggle; saved theme applied before first paint |
| `vercel.json`, `.vercelignore` | Security headers (CSP, nosniff, referrer and permissions policy); tests and docs kept off the public site |
| `tests/logic.test.js` | Node tests: PRD counts, sorting and tiebreaks, date maths across months and years, filters, chase counts, overload, malformed data, escaping |
| `docs/PROGRESS.md` | Milestone checklist |

All names, clients and brands are made up.

# Progress

Run: `npm start` (or `python3 -m http.server 8000`). Test: `npm test`.

- [x] M1 Checklist, pure grouping/sorting in `logic.js`, node test for section counts
- [x] M2 Sectioned list replaces the table
- [x] M3 Summary tiles and chase strip
- [x] M4 Filters and search
- [x] M5 Empty, no-match and overloaded states
- [x] M6 Themes and phone layout
- [x] M7 Accessibility and polish (checked 320, 360, 700, 768, 1024, 1440 px in both themes; no console errors)
- [x] M8 README: questions, what changed and why, how AI was used, how to run
- [x] M9 Deployed to Vercel: https://all-work-redesign.vercel.app (checked normal, empty, overload and no-match at 360 and 1440 px in both themes)
- [x] Post-review hardening: brief validation, accessibility audit, code review, production audit, design review, code-standards review and hiring-panel review findings fixed and redeployed

## Notes
- "today" is read from `data/work-items.json` (2026-11-20), never the device clock.
- Section rule, first match: Done, Late (due < today), Blocked, Due today, Next 7 days (1-7), Later.
- Expected counts: Late 10, Blocked 3, Today 5, Next 7 days 12, Later 11, Done 9. Needs action = 13.

## Design iterations

What changed in the design after it was first built, and why. Each line names the commit that holds the result.

| Commit | Before | After | Why |
| --- | --- | --- | --- |
| During M3, before `c488700` | Tiles and the chase panel side by side | Tiles in a row, chase strip full width below | Side by side, the tiles stretched to the panel's height and the numbers lost weight |
| `df5334d` (M7) | Six fixed columns from 700 px up | Status and owners stacked in one column from 700 to 1023 px | At 700 to 860 px titles wrapped one word per line. The brief fixes cards below 700 px, so the middle layout changed instead of the breakpoint |
| `532b38f` | Rows in client review listed only the owners | They say “Chase <client>” above the owners | Question 3: the producer would have chased the wrong person |
| `532b38f` | Phone chase chips wrapped onto several lines | One sideways-scrolling row per group | The first Late job started about 300 px lower, below the first screen |
| `532b38f` | Bright cream fill on a pressed tile in dark theme | Raised surface with an outline | The fill was the brightest thing on the page and read as an alert |
| `6417085` | Filter bar above the tiles | Tiles and chase strip first, filters above the list | The three answers should come before the controls that change them |
| `6417085` | Overload copies identical | Copies titled “(copy n)” | Identical rows looked like a duplication bug |
| usability fixes | Who to chase was two lists ranked by count | A “Start with” line names one person or client and the job, most late first, then priority; it opens that row | In a first-use test the reader could not name one person to chase first |
| usability fixes | Client chip said “2 in client review” | “2 late, waiting on client”, and the strip says it covers late or blocked jobs only | Readers took it as every job waiting on that client, which undercounted |
| usability fixes | Tile said “10 late · 3 blocked” | “10 late · 3 blocked, not yet late” | The Status = Blocked filter returns 4 (one blocked job is late), so the tile looked wrong |
| usability fixes | Filter changes replaced the URL | Tiles, chips, selects and Clear add history entries; typing does not | Back left the app instead of undoing the last filter |
| usability fixes | Due tomorrow read “in 1 day” | “Tomorrow” | Plainer |

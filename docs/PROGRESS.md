# Progress

Run: `python3 -m http.server 8000`. Test: `npm test` (or `node tests/logic.test.js`).

- [x] M1 Checklist, pure grouping/sorting in `logic.js`, node test for section counts
- [x] M2 Sectioned list replaces the table
- [x] M3 Summary tiles and chase strip
- [x] M4 Filters and search
- [x] M5 Empty, no-match and overloaded states
- [x] M6 Themes and phone layout
- [x] M7 Accessibility and polish (checked 320, 360, 700, 768, 1024, 1440 px in both themes; no console errors)
- [x] M8 README: questions, what changed and why, how AI was used, how to run
- [x] M9 Deployed to Vercel: https://all-work-redesign.vercel.app (checked normal, empty, overload and no-match at 360 and 1440 px in both themes)
- [x] Post-review hardening: PRD validation, accessibility audit, code review, production audit and design review findings fixed and redeployed

## Notes
- "today" is read from `data/work-items.json` (2026-11-20), never the device clock.
- Section rule, first match: Done, Late (due < today), Blocked, Due today, Next 7 days (1-7), Later.
- Expected counts: Late 10, Blocked 3, Today 5, Next 7 days 12, Later 11, Done 9. Needs action = 13.

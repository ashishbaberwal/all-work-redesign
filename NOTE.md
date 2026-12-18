# All work redesign: note

**Live:** https://all-work-redesign.vercel.app · **Repo:** https://github.com/ashishbaberwal/all-work-redesign

## The three questions

The user is a producer opening the screen at 10 am to decide what to do first.

1. **What is late or blocked?** It needs action now.
2. **What is due today, and in the next 7 days?** It sets the order of the day.
3. **Who do I chase?** The owner, or the client when the job is in client review.

Each answer has a fixed place, in that order from the top: the Needs action tile with the Late and Blocked sections; the Due today and Next 7 days tiles; and Who to chase, which starts with one "Start with" line for the most urgent job.

## What I grouped, added, moved, hid and removed, and why

- **Grouped** the flat 50-row table into Late 10, Blocked 3, Due today 5, Next 7 days 12, Later 11 and Done 9, so position shows urgency. The one job that is late and blocked sits in Late with both labels. "Today" comes from the data file, not the device clock.
- **Added** three tiles (13, 5, 12) that answer questions 1 and 2 and filter the list, and a Who to chase strip counting those jobs by owner and by client. Jobs in client review are chased with the client, so those rows say "Chase Sunrise Foods".
- **Moved** the due date to the left as words ("3 days late", "Today", "Tomorrow", "in 4 days"), and put client and brand on one line under the title.
- **Hid behind a click** the ID, type, full date and owner roles. Priority shows on the row only when High or Urgent, so it stands out. No field was dropped.
- **Collapsed** Later and Done with counts, because they are not today's work.
- **Removed** the placeholder sidebar links, which went nowhere; the client links became a filter. The data has no block reasons, so none are shown.

Filters (client, owner, status, priority, search) combine, update every count and clear in one click. There are empty, no-match and 250-job states, light and dark themes, and a card layout below 700 px.

## How AI was used

I used an AI coding agent (Kiro) as a pair programmer. I set the questions, the section rules and what to cut, group and hide; it wrote the code one milestone and commit at a time, and I checked each in the browser. The section rules were tested against the brief's counts before any UI existed. Separate agent sessions then reviewed and tried to break the work (accessibility, code, security, layout, a first-use test), and each fix is its own commit.

**Not yet done:** the 5-second test with a person who has not seen the screen.

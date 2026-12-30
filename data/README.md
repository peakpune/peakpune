# data/

The source of truth. Every public page is generated from these files, and **nothing is published unless its id
is approved in `publication-audit.json`** (default deny).

| Folder or file | What it holds | Feeds |
| --- | --- | --- |
| `batch-1-places/` | Places to visit, with evidence per field. `places-unverified.*` is kept for review only. | `/places/` and area pages |
| `batch-2-outdoors/` | Running loops and treks, credited to PuneRunners Club and Pune Trekkers. | `/outdoors/` |
| `batch-3-events/` | Organiser-sourced events (dated) and recurring venue listings. | `/events/`, Event markup, `/calendar/*.ics` |
| `batch-4-meetups/` | Communities with public joining pages. | `/meetups/` |
| `batch-5-moments-reference/` | Moments, plus reference sheets: calendar, neighbourhoods, transport. | `/moments/` |
| `batch-6-history/` | Sourced history entries (English and Marathi). | `/history/` |
| `batch-7-shopping/` | Market areas and shops. | `/markets/` |
| `pmc/` | PMC mayor, commissioner, committees, ward offices, and 41 wards with areas and corporators. Official roles only: never add home addresses or personal numbers. | `/pmc/` |
| `grand-tour/` | Pune Grand Tour 2027 stages from the official maps. Put a published start time in `start_time`; never guess one. | `/grand-tour/` |
| `play/` | Places from OpenStreetMap for the day machine, named guides that praised a place, and ids left out after a reported FDA action. | `/one-day-in-pune/` |
| `hills/` | Positions of forts, peaks and city hills, and details for forts not in `batch-2-outdoors/`. | `/outdoors/3d-map/` |
| `metro/` | Pune Metro lines, fares, timetables, areas and a dated verification log. See its [README](metro/README.md). | `/PuneMetroguide/` and the Gleam planner |
| `build-date.json` | The instant the site is built "as of". Decides which events count as still to come. Moved forward only by `npm run events:refresh` (the daily workflow). | event pages, calendar files, home radar, sitemap |
| `publication-audit.json` | Which row ids are approved to appear publicly, and decisions and overrides. | all pages |

## Rules for every row

- **Live sources only.** Each field carries `source_url`, `source_type` and `checked_at`.
- **Never invent.** Unknown is `null` or `"UNKNOWN"`. A missing price is never "Free".
- **Status** is one of `verified`, `partial` or `unverified`.
- JSON is the source; the CSV next to it is a convenience export.
- After editing, run `npm run build` and commit the regenerated `public/`.

# Timelinize

A local-first personal digital-heritage and unified life-timeline archive—organize photos, letters, messages, journals, travel tracks, milestones, and saved media into one private chronological record on your own device without signing in.

## What you can do today

- **Explore a Unified Life Timeline**: Open directly into a 16-memory starter archive spanning 2021–2026 across **Milestones**, **Photos & Places**, **Messages & Letters**, **Journals**, **Health & Travel**, and **Saved Media/Links**, complete with an interactive **Year / Month Density Histogram Scrubber** to zoom straight into any period.
- **Filter Across Sources, People, Places & Dates**: Search text across titles, stories, tags, and locations, or narrow your timeline by source (`Local Photos`, `Email Archive`, `Messages`, `Location History`, `Journal`, `Takeout Import`), person entity tags, place tags, and custom date ranges.
- **Revisit Life Chapters & On This Day**: Browse curated **Life Chapters** (*University & Kyoto Exchange*, *First Startup Launch*, *Coastal Road Trip*, *Home Archive & New Horizons*) with places visited, people connected, and **On This Day** calendar flashbacks across past years.
- **Import & Export Open Archives**: Import personal exports in **JSON**, **CSV**, **GeoJSON** (location tracks and places), or **Markdown** (frontmatter notes) with automatic duplicate skipping, or export your entire archive as a portable JSON bundle or Markdown chronicle at any time.
- **Life Archivist**
  - **Chapter Memoir & Year-in-Review Generator**: Open the on-demand **Life Archivist** drawer to synthesize a reflective memoir for any chosen Year or Life Chapter, then save the reflection directly onto your timeline in one click.
  - **Quick Memory Structurer**: Paste a raw personal memory note to extract structured date, place, people, category, and tags, ready to add to your archive in one click.
- **Provide Cross-App Archive Access (`io.github.nimiplatform.timelinize.archive.v1`)**: When explicitly permitted in Nimi Home Integrations, other local Nimi apps on your PC can query your archive entries (`archive.list_memories`) and high-level summary statistics (`archive.get_stats`).

## Setup and sign-in

- No sign-in, external server, cloud account, or Nimi PC connection is required to browse your timeline, scrub the density histogram, explore Life Chapters, add or edit memories, or import/export JSON, CSV, GeoJSON, and Markdown archives.
- Connecting to Nimi PC is requested only on demand when you run an action inside the **Life Archivist** drawer.
- Choose a local or cloud text model in Nimi Center. For a cloud model, including an account default, Timelinize displays the provider and model and asks for confirmation each time. Cancel to send nothing. Local requests never switch to the cloud automatically.

## Data and storage

- Your entire life timeline, custom chapters, edits, imported records, and saved AI reflections are stored strictly locally in browser `localStorage` on your device.
- Timelinize makes no direct external network requests and collects no telemetry or analytics.
- **Memoirs** use the selected year or chapter, any focus note and up to 24 memories, including titles, dates, categories, places, people and summaries.
- **Quick Memory Structurer** uses your pasted note and the list of chapter IDs, titles and date ranges.
- Always keep your original source archives and export periodic JSON backups from the **Data Sources & Import** tab.

## Limits and help

- This local-first browser adaptation focuses on chronological exploration, density scrubbing, Life Chapters, open JSON/CSV/GeoJSON/Markdown Takeout ingestion, portable archive export, and optional AI memoir synthesis; upstream Go server binaries, native SQLite/EXIF/video transcoding pipelines, and multi-gigabyte disk archive crawlers are not bundled.
- AI memoirs and structured memory extractions are drafts for your review—verify dates, names, and places before saving to your archive.
- Adapted from the AGPL-3.0-licensed [Timelinize](https://github.com/timelinize/timelinize) project by Matt Holt and contributors. Report Nimi adaptation issues on the [Nimi issue tracker](https://github.com/nimiplatform/nimi/issues).

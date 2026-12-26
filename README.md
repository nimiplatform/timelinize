> **Independent Nimi adaptation** of [timelinize/timelinize](https://github.com/timelinize/timelinize)
>
> Nimi maintains this unofficial fork. No upstream endorsement is implied. [Report issues with this version to Nimi](https://github.com/nimiplatform/nimi/issues).
>
> Upstream maintainers are welcome to take over the integration. We honor requests to remove it even when the license allows continued use. [Adaptation policy](https://github.com/nimiplatform/nimi/blob/main/OPEN_SOURCE_ADAPTATIONS.md) · [ecosystem@nimi.ai](mailto:ecosystem@nimi.ai)

# Timelinize (Nimi App Adaptation)

Local-first personal digital-heritage and unified life-timeline archive adapted from [Timelinize](https://github.com/timelinize/timelinize) for Nimi (`managed-web` and `web` carriers).

- **Upstream Repository**: `https://github.com/timelinize/timelinize`
- **Upstream Baseline Commit**: `11ecc5a`
- **License**: GNU Affero General Public License v3.0 (`LICENSE`) — preserved from upstream.
- **App ID**: `io.github.nimiplatform.timelinize`
- **AI Life Archivist** uses the `archivist` slot (`text.generate`) in Nimi Center. A local selection stays local. Cloud requests require confirmation for each memoir or note.
- **Cross-App Integration**: `io.github.nimiplatform.timelinize.archive.v1` (`archive.list_memories`, `archive.get_stats`)

## Development Commands

```bash
pnpm install
pnpm run dev:web-renderer   # Vite dev server on http://127.0.0.1:4484
pnpm run typecheck          # tsc --noEmit
pnpm run test:app           # Vitest unit & component tests
pnpm run build              # Desktop managed-web bundle (dist/renderer)
pnpm run build:web          # Hosted web bundle (dist-web)
pnpm run sync               # Sync Nimi App Tools managed files
pnpm run check              # Validate manifest, slots, and boundaries
pnpm run pack               # Package .nimiapp bundle
```

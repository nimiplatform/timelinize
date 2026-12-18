import {
  normalizeCategory,
  normalizeSource,
  type LifeChapter,
  type MemoryItem,
  type TimelineArchiveState,
} from './types';
import { extractUtcDateParts, sortMemoriesChronologically } from './engine';

export type ImportFormat = 'json' | 'csv' | 'geojson' | 'markdown';

export interface ImportParseResult {
  readonly format: ImportFormat;
  readonly memories: readonly MemoryItem[];
  readonly chapters: readonly LifeChapter[];
  readonly warnings: readonly string[];
}

export interface MergeImportResult {
  readonly merged: readonly MemoryItem[];
  readonly addedCount: number;
  readonly skippedDuplicates: number;
}

function makeImportId(prefix: string, index: number, seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return `imp-${prefix}-${index}-${hash.toString(36)}`;
}

function normalizeIsoDate(raw: string | undefined): string {
  if (!raw || !raw.trim()) return new Date().toISOString();
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T12:00:00Z`;
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString();
  }
  return new Date().toISOString();
}

function splitListField(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((v) => String(v ?? '').trim())
      .filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw
      .split(/[;|,]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function coerceMemoryRecord(
  raw: Record<string, unknown>,
  index: number,
  prefix: string,
): MemoryItem | null {
  const title = String(raw.title ?? raw.name ?? raw.subject ?? '').trim();
  const summary = String(raw.summary ?? raw.description ?? raw.body ?? raw.notes ?? '').trim();
  if (!title && !summary) return null;

  const occurredAt = normalizeIsoDate(
    String(raw.occurredAt ?? raw.date ?? raw.timestamp ?? raw.time ?? ''),
  );
  const effectiveTitle = title || summary.slice(0, 72);

  let place: MemoryItem['place'];
  if (raw.place && typeof raw.place === 'object' && !Array.isArray(raw.place)) {
    const p = raw.place as Record<string, unknown>;
    const name = String(p.name ?? '').trim();
    if (name) {
      place = {
        name,
        region: typeof p.region === 'string' && p.region.trim() ? p.region.trim() : undefined,
        lat: typeof p.lat === 'number' && Number.isFinite(p.lat) ? p.lat : undefined,
        lng: typeof p.lng === 'number' && Number.isFinite(p.lng) ? p.lng : undefined,
      };
    }
  } else if (typeof raw.place === 'string' && raw.place.trim()) {
    place = {
      name: raw.place.trim(),
      region: typeof raw.region === 'string' && raw.region.trim() ? raw.region.trim() : undefined,
      lat: typeof raw.lat === 'number' ? raw.lat : undefined,
      lng: typeof raw.lng === 'number' ? raw.lng : undefined,
    };
  }

  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : makeImportId(prefix, index, `${effectiveTitle}|${occurredAt}`);

  return {
    id,
    title: effectiveTitle,
    occurredAt,
    category: normalizeCategory(typeof raw.category === 'string' ? raw.category : undefined),
    source: normalizeSource(typeof raw.source === 'string' ? raw.source : 'Takeout Import'),
    chapterId:
      typeof raw.chapterId === 'string' && raw.chapterId.trim() ? raw.chapterId.trim() : undefined,
    summary: summary || effectiveTitle,
    people: splitListField(raw.people ?? raw.entities),
    place,
    tags: splitListField(raw.tags),
    favorite: Boolean(raw.favorite),
    aiGenerated: Boolean(raw.aiGenerated),
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt.trim()
        ? normalizeIsoDate(raw.createdAt)
        : new Date().toISOString(),
  };
}

/**
 * Exports the entire Timelinize archive as a portable, human-readable JSON document.
 */
export function exportArchiveJson(state: TimelineArchiveState): string {
  const payload = {
    schema: 'timelinize.portable-archive.v1',
    exportedAt: new Date().toISOString(),
    version: 1,
    chapters: state.chapters,
    memories: sortMemoriesChronologically(state.memories, 'desc'),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Exports the entire archive as a clean chronological Markdown chronicle.
 */
export function exportArchiveMarkdown(state: TimelineArchiveState): string {
  const sorted = sortMemoriesChronologically(state.memories, 'desc');
  const lines: string[] = [
    '# Timelinize Personal Life Archive',
    '',
    `Exported: ${new Date().toISOString().slice(0, 10)} · ${sorted.length} memories across ${state.chapters.length} chapters`,
    '',
  ];

  for (const item of sorted) {
    const dateOnly = extractUtcDateParts(item.occurredAt).dateOnly;
    lines.push(`## ${dateOnly} — ${item.title}`);
    const metaParts: string[] = [`Category: ${item.category}`, `Source: ${item.source}`];
    if (item.place?.name) metaParts.push(`Place: ${item.place.name}`);
    if (item.people.length > 0) metaParts.push(`People: ${item.people.join(', ')}`);
    if (item.tags.length > 0) metaParts.push(`Tags: ${item.tags.map((t) => `#${t}`).join(' ')}`);
    lines.push(`_${metaParts.join(' · ')}_`);
    lines.push('');
    lines.push(item.summary);
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Imports memories (and optional chapters) from a Timelinize JSON archive or a flat JSON array.
 */
export function importArchiveJson(raw: string): ImportParseResult {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Invalid JSON syntax. Please paste a valid Timelinize archive or JSON array.');
  }

  let rawItems: unknown[] = [];
  let chapters: LifeChapter[] = [];

  if (Array.isArray(parsed)) {
    rawItems = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.memories)) {
      rawItems = obj.memories;
    } else if (Array.isArray(obj.items)) {
      rawItems = obj.items;
    } else {
      rawItems = [obj];
    }
    if (Array.isArray(obj.chapters)) {
      chapters = obj.chapters.filter(
        (ch): ch is LifeChapter =>
          Boolean(ch) &&
          typeof ch === 'object' &&
          typeof (ch as LifeChapter).id === 'string' &&
          typeof (ch as LifeChapter).title === 'string',
      );
    }
  } else {
    throw new Error('JSON must be an archive object with a "memories" array or a JSON array of items.');
  }

  const memories: MemoryItem[] = [];
  rawItems.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      warnings.push(`Skipped non-object JSON entry at index ${idx}.`);
      return;
    }
    const coerced = coerceMemoryRecord(entry as Record<string, unknown>, idx, 'json');
    if (coerced) {
      memories.push(coerced);
    } else {
      warnings.push(`Skipped JSON item ${idx + 1} missing title and summary.`);
    }
  });

  return { format: 'json', memories, chapters, warnings };
}

/**
 * Parses RFC-4180 CSV text into rows of string cells.
 */
export function parseCsvRows(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const next = raw[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
}

/**
 * Imports memories from CSV with columns such as title, date, category, source, place, people, tags, summary.
 */
export function importMemoriesFromCsv(raw: string): ImportParseResult {
  const warnings: string[] = [];
  const rows = parseCsvRows(raw.trim());
  if (rows.length < 2) {
    throw new Error('CSV must include a header row and at least one memory row.');
  }

  const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const memories: MemoryItem[] = [];

  for (let r = 1; r < rows.length; r += 1) {
    const cells = rows[r];
    const record: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      const value = cells[idx] ?? '';
      if (!value) return;
      if (h === 'title' || h === 'name' || h === 'subject') record.title = value;
      else if (h === 'date' || h === 'occurredat' || h === 'timestamp' || h === 'time') {
        record.occurredAt = value;
      } else if (h === 'category' || h === 'type') record.category = value;
      else if (h === 'source' || h === 'origin') record.source = value;
      else if (h === 'summary' || h === 'description' || h === 'notes' || h === 'body') {
        record.summary = value;
      } else if (h === 'place' || h === 'location') record.place = value;
      else if (h === 'region' || h === 'country') record.region = value;
      else if (h === 'people' || h === 'entities' || h === 'with') record.people = value;
      else if (h === 'tags' || h === 'labels') record.tags = value;
      else if (h === 'chapterid' || h === 'chapter') record.chapterId = value;
      else if (h === 'id') record.id = value;
    });

    const coerced = coerceMemoryRecord(record, r - 1, 'csv');
    if (coerced) {
      memories.push(coerced);
    } else {
      warnings.push(`Skipped CSV row ${r + 1} missing title and summary.`);
    }
  }

  return { format: 'csv', memories, chapters: [], warnings };
}

/**
 * Imports location-tagged memories from GeoJSON FeatureCollection or single Feature.
 */
export function importMemoriesFromGeoJson(raw: string): ImportParseResult {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Invalid GeoJSON syntax.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('GeoJSON root must be a FeatureCollection or Feature object.');
  }

  const root = parsed as Record<string, unknown>;
  const features: unknown[] =
    root.type === 'FeatureCollection' && Array.isArray(root.features)
      ? root.features
      : root.type === 'Feature'
        ? [root]
        : [];

  if (features.length === 0) {
    throw new Error('GeoJSON contained no Feature items.');
  }

  const memories: MemoryItem[] = [];
  features.forEach((feat, idx) => {
    if (!feat || typeof feat !== 'object') return;
    const f = feat as Record<string, unknown>;
    const props = (f.properties && typeof f.properties === 'object'
      ? f.properties
      : {}) as Record<string, unknown>;
    const geom = (f.geometry && typeof f.geometry === 'object'
      ? f.geometry
      : null) as Record<string, unknown> | null;

    let lng: number | undefined;
    let lat: number | undefined;

    if (geom && Array.isArray(geom.coordinates)) {
      if (geom.type === 'Point' && geom.coordinates.length >= 2) {
        lng = Number(geom.coordinates[0]);
        lat = Number(geom.coordinates[1]);
      } else if (
        geom.type === 'LineString' &&
        Array.isArray(geom.coordinates[0]) &&
        geom.coordinates[0].length >= 2
      ) {
        lng = Number(geom.coordinates[0][0]);
        lat = Number(geom.coordinates[0][1]);
      } else if (
        geom.type === 'Polygon' &&
        Array.isArray(geom.coordinates[0]) &&
        Array.isArray(geom.coordinates[0][0])
      ) {
        lng = Number(geom.coordinates[0][0][0]);
        lat = Number(geom.coordinates[0][0][1]);
      }
    }

    const placeName = String(
      props.place ?? props.location ?? props.name ?? props.title ?? 'Recorded Location',
    ).trim();

    const title = String(props.title ?? props.name ?? `Visit to ${placeName}`).trim();
    const summary = String(
      props.summary ??
        props.description ??
        (lat !== undefined && lng !== undefined
          ? `Location record at ${placeName} (${lat.toFixed(4)}, ${lng.toFixed(4)}).`
          : `Location record at ${placeName}.`),
    ).trim();

    const occurredAt = normalizeIsoDate(
      String(props.occurredAt ?? props.timestamp ?? props.time ?? props.date ?? ''),
    );

    memories.push({
      id:
        typeof f.id === 'string' && f.id.trim()
          ? f.id.trim()
          : makeImportId('geo', idx, `${title}|${occurredAt}`),
      title,
      occurredAt,
      category: normalizeCategory(
        typeof props.category === 'string' ? props.category : 'health-travel',
      ),
      source: normalizeSource(
        typeof props.source === 'string' ? props.source : 'Location History',
      ),
      summary,
      people: splitListField(props.people),
      place: {
        name: placeName,
        region: typeof props.region === 'string' ? props.region : undefined,
        lat: lat !== undefined && Number.isFinite(lat) ? lat : undefined,
        lng: lng !== undefined && Number.isFinite(lng) ? lng : undefined,
      },
      tags: [...new Set(['geojson', ...splitListField(props.tags)])],
      mediaMeta:
        lat !== undefined && lng !== undefined
          ? {
              kind: 'route',
              caption: `GeoJSON ${String(geom?.type ?? 'Point')} · ${lat.toFixed(4)}°, ${lng.toFixed(4)}°`,
              palette: ['#0f766e', '#0369a1'],
            }
          : undefined,
      createdAt: new Date().toISOString(),
    });
  });

  if (memories.length === 0) {
    warnings.push('No valid GeoJSON features could be converted.');
  }

  return { format: 'geojson', memories, chapters: [], warnings };
}

/**
 * Imports one or more Markdown notes with optional YAML frontmatter (`--- ... ---`).
 */
export function importMemoriesFromMarkdown(raw: string): ImportParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Markdown input is empty.');
  }

  const warnings: string[] = [];
  const memories: MemoryItem[] = [];

  // Support YAML frontmatter block at start
  const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(trimmed);
  if (fmMatch) {
    const metaRaw = fmMatch[1];
    const body = fmMatch[2].trim();
    const record: Record<string, unknown> = {};

    for (const line of metaRaw.split(/\r?\n/)) {
      const kv = /^([a-zA-Z0-9_-]+)\s*:\s*(.+)$/.exec(line.trim());
      if (!kv) continue;
      const key = kv[1].toLowerCase();
      let val = kv[2].trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (val.startsWith('[') && val.endsWith(']')) {
        record[key] = val
          .slice(1, -1)
          .split(',')
          .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
          .filter(Boolean);
      } else {
        record[key] = val;
      }
    }

    const headingMatch = /^#\s+(.+)$/m.exec(body);
    const cleanedBody = body.replace(/^#\s+.+\r?\n?/, '').trim();
    record.title = record.title ?? headingMatch?.[1]?.trim() ?? 'Imported Markdown Journal';
    record.summary = cleanedBody || String(record.title);
    record.source = record.source ?? 'Journal';
    record.category = record.category ?? 'journals';

    const item = coerceMemoryRecord(record, 0, 'md');
    if (item) memories.push(item);
    return { format: 'markdown', memories, chapters: [], warnings };
  }

  // Otherwise split by top-level `# ` or `## ` headings
  const sections = trimmed.split(/(?=^#{1,2}\s+)/m).filter((s) => s.trim().length > 0);
  sections.forEach((section, idx) => {
    const lines = section.trim().split(/\r?\n/);
    const first = lines[0].replace(/^#{1,2}\s+/, '').trim();
    const dateInline = /^(\d{4}-\d{2}-\d{2})\s*[—–-]\s*(.+)$/.exec(first);
    const title = dateInline ? dateInline[2].trim() : first;
    const occurredAt = dateInline ? dateInline[1] : undefined;
    const body = lines.slice(1).join('\n').trim();

    const item = coerceMemoryRecord(
      {
        title,
        occurredAt,
        summary: body || title,
        category: 'journals',
        source: 'Journal',
        tags: ['markdown'],
      },
      idx,
      'md',
    );
    if (item) memories.push(item);
  });

  if (memories.length === 0) {
    warnings.push('Could not extract any Markdown entries.');
  }

  return { format: 'markdown', memories, chapters: [], warnings };
}

export function parseImportPayload(format: ImportFormat, raw: string): ImportParseResult {
  if (format === 'json') return importArchiveJson(raw);
  if (format === 'csv') return importMemoriesFromCsv(raw);
  if (format === 'geojson') return importMemoriesFromGeoJson(raw);
  return importMemoriesFromMarkdown(raw);
}

/**
 * Merges imported memories into the archive while skipping duplicates by ID or
 * normalized `(title, YYYY-MM-DD)` fingerprint—preserving Timelinize's idempotent import contract.
 */
export function mergeImportedMemories(
  existing: readonly MemoryItem[],
  incoming: readonly MemoryItem[],
): MergeImportResult {
  const seenIds = new Set(existing.map((m) => m.id));
  const seenFingerprints = new Set(
    existing.map(
      (m) => `${m.title.trim().toLowerCase()}|${extractUtcDateParts(m.occurredAt).dateOnly}`,
    ),
  );

  const added: MemoryItem[] = [];
  let skippedDuplicates = 0;

  for (const item of incoming) {
    const fp = `${item.title.trim().toLowerCase()}|${extractUtcDateParts(item.occurredAt).dateOnly}`;
    if (seenIds.has(item.id) || seenFingerprints.has(fp)) {
      skippedDuplicates += 1;
      continue;
    }
    seenIds.add(item.id);
    seenFingerprints.add(fp);
    added.push(item);
  }

  return {
    merged: sortMemoriesChronologically([...existing, ...added], 'desc'),
    addedCount: added.length,
    skippedDuplicates,
  };
}

export const SAMPLE_IMPORT_PAYLOADS: Readonly<Record<ImportFormat, string>> = {
  json: JSON.stringify(
    {
      memories: [
        {
          id: 'takeout-2024-11-kyoto-reunion',
          title: 'Autumn Tea Reunion With Kenji in San Francisco',
          occurredAt: '2024-11-03T16:20:00Z',
          category: 'photos-places',
          source: 'Local Photos',
          place: { name: 'Golden Gate Park, San Francisco', region: 'California', lat: 37.7701, lng: -122.4703 },
          people: ['Kenji Sato', 'Maya Lin'],
          tags: ['reunion', 'tea-garden', 'autumn'],
          summary:
            'Kenji flew in for an architectural timber conference and we walked through the Japanese Tea Garden comparing photos from Kyoto three autumns earlier.',
        },
      ],
    },
    null,
    2,
  ),
  csv: [
    'title,date,category,source,place,people,tags,summary',
    '"First Half Marathon Along Waterfront",2023-06-11,health-travel,Location History,"Embarcadero, San Francisco","Devon Brooks","running;half-marathon;pb","Finished in 1h 46m under crisp bay fog with cheered water stops at Pier 27."',
    '"Grandma Evelyn Recipe Letter",2022-12-22,messages-letters,Email Archive,"Seattle, WA","Grandma Evelyn;Mom","family;recipes;heirloom","Scanned three handwritten pages for cardamom braided bread and winter citrus marmalade."',
  ].join('\n'),
  geojson: JSON.stringify(
    {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'geo-2025-hood-river',
          geometry: { type: 'Point', coordinates: [-121.5215, 45.7054] },
          properties: {
            title: 'Columbia Gorge Orchard Cycling Loop',
            timestamp: '2025-10-12T10:30:00Z',
            place: 'Hood River, OR',
            region: 'Oregon',
            category: 'health-travel',
            people: ['Maya Lin'],
            tags: ['cycling', 'autumn', 'gorge'],
            description: '42 km scenic loop past pear orchards with clear views of Mt. Hood after the first October snow.',
          },
        },
      ],
    },
    null,
    2,
  ),
  markdown: [
    '---',
    'title: "Sunday Vinyl & Rainy Archiving Session"',
    'date: 2026-01-19',
    'category: journals',
    'source: Journal',
    'place: "Portland, OR"',
    'people: [Maya Lin]',
    'tags: [archiving, rainy-day, reflection]',
    '---',
    'Spent three quiet hours organizing old email exports and handwritten postcards into our local Timelinize archive while rain tapped against the skylight. Owning the complete chronology on our own hardware feels deeply grounding.',
  ].join('\n'),
};

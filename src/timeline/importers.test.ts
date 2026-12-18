import { describe, expect, it } from 'vitest';
import {
  exportArchiveJson,
  exportArchiveMarkdown,
  importArchiveJson,
  importMemoriesFromCsv,
  importMemoriesFromGeoJson,
  importMemoriesFromMarkdown,
  mergeImportedMemories,
  SAMPLE_IMPORT_PAYLOADS,
} from './importers';
import { createStarterArchive } from './seed';

describe('Timeline Multi-Format Importers & Exporters', () => {
  it('exports a portable JSON archive and round-trips it cleanly', () => {
    const starter = createStarterArchive();
    const exported = exportArchiveJson(starter);
    const reimported = importArchiveJson(exported);

    expect(reimported.memories).toHaveLength(16);
    expect(reimported.chapters).toHaveLength(4);
    expect(reimported.warnings).toHaveLength(0);
  });

  it('imports CSV takeout with quoted commas and semicolon-separated entities', () => {
    const result = importMemoriesFromCsv(SAMPLE_IMPORT_PAYLOADS.csv);

    expect(result.memories).toHaveLength(2);
    expect(result.memories[0].title).toBe('First Half Marathon Along Waterfront');
    expect(result.memories[0].place?.name).toBe('Embarcadero, San Francisco');
    expect(result.memories[0].people).toEqual(['Devon Brooks']);
    expect(result.memories[0].tags).toEqual(['running', 'half-marathon', 'pb']);
    expect(result.memories[1].people).toEqual(['Grandma Evelyn', 'Mom']);
  });

  it('imports GeoJSON FeatureCollection with coordinates mapped to place lat/lng', () => {
    const result = importMemoriesFromGeoJson(SAMPLE_IMPORT_PAYLOADS.geojson);

    expect(result.memories).toHaveLength(1);
    const item = result.memories[0];
    expect(item.title).toBe('Columbia Gorge Orchard Cycling Loop');
    expect(item.source).toBe('Location History');
    expect(item.place?.name).toBe('Hood River, OR');
    expect(item.place?.lat).toBeCloseTo(45.7054, 4);
    expect(item.place?.lng).toBeCloseTo(-121.5215, 4);
    expect(item.tags).toContain('geojson');
  });

  it('imports Markdown notes with YAML frontmatter and heading-delimited chronicles', () => {
    const fmResult = importMemoriesFromMarkdown(SAMPLE_IMPORT_PAYLOADS.markdown);
    expect(fmResult.memories).toHaveLength(1);
    expect(fmResult.memories[0].title).toBe('Sunday Vinyl & Rainy Archiving Session');
    expect(fmResult.memories[0].place?.name).toBe('Portland, OR');
    expect(fmResult.memories[0].people).toEqual(['Maya Lin']);

    const headingMd = [
      '# 2024-05-01 — Spring Botanic Walk',
      'Walked under cedar trees after the rain cleared.',
      '',
      '# 2024-05-12 — Mother’s Day Dinner',
      'Cooked handmade gnocchi together in Seattle.',
    ].join('\n');
    const multi = importMemoriesFromMarkdown(headingMd);
    expect(multi.memories).toHaveLength(2);
    expect(multi.memories[0].occurredAt.startsWith('2024-05-01')).toBe(true);
    expect(multi.memories[1].title).toBe('Mother’s Day Dinner');
  });

  it('skips duplicate memories idempotently on repeated takeout imports', () => {
    const starter = createStarterArchive();
    const jsonSample = importArchiveJson(SAMPLE_IMPORT_PAYLOADS.json);

    const firstMerge = mergeImportedMemories(starter.memories, jsonSample.memories);
    expect(firstMerge.addedCount).toBe(1);
    expect(firstMerge.skippedDuplicates).toBe(0);
    expect(firstMerge.merged).toHaveLength(17);

    const secondMerge = mergeImportedMemories(firstMerge.merged, jsonSample.memories);
    expect(secondMerge.addedCount).toBe(0);
    expect(secondMerge.skippedDuplicates).toBe(1);
    expect(secondMerge.merged).toHaveLength(17);
  });

  it('exports a readable chronological Markdown chronicle', () => {
    const starter = createStarterArchive();
    const md = exportArchiveMarkdown(starter);

    expect(md).toContain('# Timelinize Personal Life Archive');
    expect(md).toContain('## 2026-02-14 — Digitized 1994–1999 Family Kodachrome Slide Carousel');
    expect(md).toContain('## 2021-03-18 — Kyoto University Exchange Acceptance Letter');
  });
});

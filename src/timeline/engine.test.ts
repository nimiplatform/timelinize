import { describe, expect, it } from 'vitest';
import {
  buildDensityHistogram,
  computeArchiveStats,
  computeChapterSummaries,
  filterMemories,
  findNearbyAnniversaryMemories,
  findOnThisDayMemories,
  sortMemoriesChronologically,
} from './engine';
import { STARTER_CHAPTERS, STARTER_MEMORIES } from './seed';
import { DEFAULT_TIMELINE_FILTER, type MemoryItem } from './types';

describe('Timeline Core Engine', () => {
  it('sorts memories chronologically in descending and ascending order deterministically', () => {
    const desc = sortMemoriesChronologically(STARTER_MEMORIES, 'desc');
    const asc = sortMemoriesChronologically(STARTER_MEMORIES, 'asc');

    expect(desc).toHaveLength(16);
    expect(desc[0].id).toBe('mem-2026-02-family-slides');
    expect(desc[desc.length - 1].id).toBe('mem-2021-03-kyoto-offer');
    expect(asc[0].id).toBe('mem-2021-03-kyoto-offer');
    expect(asc[asc.length - 1].id).toBe('mem-2026-02-family-slides');
  });

  it('buckets memories into a contiguous 2021-2026 Year density histogram with category breakdown', () => {
    const hist = buildDensityHistogram(STARTER_MEMORIES, 'year');

    expect(hist.minYear).toBe(2021);
    expect(hist.maxYear).toBe(2026);
    expect(hist.buckets.map((b) => b.key)).toEqual(['2021', '2022', '2023', '2024', '2025', '2026']);
    expect(hist.totalMemories).toBe(16);

    const y2024 = hist.buckets.find((b) => b.key === '2024')!;
    expect(y2024.count).toBe(4);
    expect(y2024.normalizedHeight).toBe(1);
    expect(y2024.byCategory['photos-places']).toBe(1);
    expect(y2024.byCategory['health-travel']).toBe(1);
    expect(y2024.byCategory['messages-letters']).toBe(1);
    expect(y2024.byCategory.journals).toBe(1);
  });

  it('buckets memories into a contiguous Month density histogram spanning earliest to latest month', () => {
    const hist = buildDensityHistogram(STARTER_MEMORIES, 'month');
    expect(hist.granularity).toBe('month');
    expect(hist.buckets[0].key).toBe('2021-03');
    expect(hist.buckets[hist.buckets.length - 1].key).toBe('2026-02');
    expect(hist.buckets.length).toBe(60);

    const aug2024 = hist.buckets.find((b) => b.key === '2024-08')!;
    expect(aug2024.count).toBe(3);
    expect(aug2024.normalizedHeight).toBe(1);
  });

  it('filters memories by keyword, source, person, place, date range, and histogram period', () => {
    const bySource = filterMemories(STARTER_MEMORIES, {
      ...DEFAULT_TIMELINE_FILTER,
      source: 'Location History',
    });
    expect(bySource).toHaveLength(2);
    expect(bySource.every((m) => m.source === 'Location History')).toBe(true);

    const byPerson = filterMemories(STARTER_MEMORIES, {
      ...DEFAULT_TIMELINE_FILTER,
      person: 'Kenji Sato',
    });
    expect(byPerson).toHaveLength(3);

    const byMonth = filterMemories(STARTER_MEMORIES, {
      ...DEFAULT_TIMELINE_FILTER,
      selectedPeriod: '2024-08',
    });
    expect(byMonth).toHaveLength(3);

    const byRangeAndQuery = filterMemories(STARTER_MEMORIES, {
      ...DEFAULT_TIMELINE_FILTER,
      query: 'kyoto',
      dateFrom: '2021-01-01',
      dateTo: '2021-12-31',
    });
    expect(byRangeAndQuery).toHaveLength(3);
  });

  it('matches exact "On This Day" anniversaries across multiple years and supports excludeSameYear', () => {
    const mar18All = findOnThisDayMemories(STARTER_MEMORIES, '2026-03-18');
    expect(mar18All.map((m) => m.id)).toEqual([
      'mem-2025-03-campfire-notes',
      'mem-2021-03-kyoto-offer',
    ]);

    const mar18Exclude2025 = findOnThisDayMemories(STARTER_MEMORIES, '2025-03-18', {
      excludeSameYear: true,
    });
    expect(mar18Exclude2025.map((m) => m.id)).toEqual(['mem-2021-03-kyoto-offer']);

    const leapItem: MemoryItem = {
      id: 'leap-2024',
      title: 'Leap Day Espresso Walk',
      occurredAt: '2024-02-29T10:00:00Z',
      category: 'journals',
      source: 'Journal',
      summary: 'A rare extra day in February.',
      people: [],
      tags: ['leap-day'],
      createdAt: '2024-02-29T10:00:00Z',
    };
    const leapMatch = findOnThisDayMemories([leapItem], '2028-02-29');
    expect(leapMatch).toHaveLength(1);
    expect(leapMatch[0].id).toBe('leap-2024');
  });

  it('finds nearby seasonal anniversary flashbacks when exact calendar day has no entry', () => {
    const nearby = findNearbyAnniversaryMemories(STARTER_MEMORIES, '2026-08-13', 5);
    expect(nearby.length).toBeGreaterThanOrEqual(2);
    expect(nearby[0].id).toBe('mem-2024-08-highway1-track');
  });

  it('computes accurate Life Chapter summaries and global archive stats', () => {
    const summaries = computeChapterSummaries(STARTER_CHAPTERS, STARTER_MEMORIES);
    expect(summaries).toHaveLength(4);

    const kyoto = summaries.find((s) => s.chapter.id === 'ch-kyoto-exchange')!;
    expect(kyoto.totalMemories).toBe(5);
    expect(kyoto.placesVisited).toContain('Arashiyama, Kyoto');
    expect(kyoto.peopleConnected).toContain('Kenji Sato');

    const stats = computeArchiveStats(STARTER_MEMORIES, STARTER_CHAPTERS);
    expect(stats.totalMemories).toBe(16);
    expect(stats.minYear).toBe(2021);
    expect(stats.maxYear).toBe(2026);
    expect(stats.uniquePlaces.length).toBeGreaterThanOrEqual(10);
    expect(stats.uniquePeople.length).toBeGreaterThanOrEqual(7);
  });
});

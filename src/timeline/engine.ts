import {
  MEMORY_CATEGORIES,
  MEMORY_SOURCES,
  type ArchiveStats,
  type ChapterSummary,
  type DensityBucket,
  type DensityHistogramData,
  type HistogramGranularity,
  type LifeChapter,
  type MemoryCategory,
  type MemoryItem,
  type MemorySource,
  type TimelineFilterState,
} from './types';

const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTH_NAMES_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function emptyCategoryCounts(): Record<MemoryCategory, number> {
  return {
    milestones: 0,
    'photos-places': 0,
    'messages-letters': 0,
    journals: 0,
    'health-travel': 0,
    'saved-media': 0,
  };
}

export function emptySourceCounts(): Record<MemorySource, number> {
  return {
    'Local Photos': 0,
    'Email Archive': 0,
    Messages: 0,
    'Location History': 0,
    Journal: 0,
    'Takeout Import': 0,
  };
}

/**
 * Parses an ISO date or YYYY-MM-DD string safely into a UTC epoch timestamp.
 */
export function parseMemoryTimestamp(iso: string): number {
  const trimmed = iso.trim();
  if (!trimmed) return 0;
  const parsed = Date.parse(trimmed.length === 10 ? `${trimmed}T12:00:00Z` : trimmed);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Extracts UTC `{ year, month (1..12), day (1..31), yearMonth ("YYYY-MM") }` from an ISO date string.
 */
export function extractUtcDateParts(iso: string): {
  year: number;
  month: number;
  day: number;
  yearMonth: string;
  dateOnly: string;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    return {
      year,
      month,
      day,
      yearMonth: `${match[1]}-${match[2]}`,
      dateOnly: `${match[1]}-${match[2]}-${match[3]}`,
    };
  }
  const ts = parseMemoryTimestamp(iso);
  const d = new Date(ts || Date.UTC(2025, 0, 1));
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return {
    year,
    month,
    day,
    yearMonth: `${year}-${mm}`,
    dateOnly: `${year}-${mm}-${dd}`,
  };
}

/**
 * Deterministically sorts memories chronologically with stable ID tie-breaking.
 */
export function sortMemoriesChronologically(
  memories: readonly MemoryItem[],
  order: 'desc' | 'asc' = 'desc',
): MemoryItem[] {
  const direction = order === 'desc' ? -1 : 1;
  return [...memories].sort((a, b) => {
    const diff = parseMemoryTimestamp(a.occurredAt) - parseMemoryTimestamp(b.occurredAt);
    if (diff !== 0) return diff * direction;
    return a.id.localeCompare(b.id) * direction;
  });
}

/**
 * Applies full-text search, category, source, person, place, date range, and histogram period filters.
 */
export function filterMemories(
  memories: readonly MemoryItem[],
  filter: TimelineFilterState,
): MemoryItem[] {
  const needle = filter.query.trim().toLowerCase();
  const personFilter = filter.person !== 'all' ? filter.person.toLowerCase() : null;
  const placeFilter = filter.place !== 'all' ? filter.place.toLowerCase() : null;

  const filtered = memories.filter((item) => {
    if (filter.category !== 'all' && item.category !== filter.category) return false;
    if (filter.source !== 'all' && item.source !== filter.source) return false;

    if (personFilter) {
      const hasPerson = item.people.some((p) => p.toLowerCase() === personFilter);
      if (!hasPerson) return false;
    }

    if (placeFilter) {
      const placeName = item.place?.name.toLowerCase() ?? '';
      if (placeName !== placeFilter) return false;
    }

    const parts = extractUtcDateParts(item.occurredAt);
    if (filter.dateFrom && parts.dateOnly < filter.dateFrom) return false;
    if (filter.dateTo && parts.dateOnly > filter.dateTo) return false;

    if (filter.selectedPeriod) {
      if (filter.selectedPeriod.length === 4) {
        if (String(parts.year) !== filter.selectedPeriod) return false;
      } else if (parts.yearMonth !== filter.selectedPeriod) {
        return false;
      }
    }

    if (needle) {
      const haystack = [
        item.title,
        item.summary,
        item.source,
        item.place?.name ?? '',
        item.place?.region ?? '',
        ...item.people,
        ...item.tags,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(needle)) return false;
    }

    return true;
  });

  return sortMemoriesChronologically(filtered, filter.sortOrder);
}

/**
 * Builds chronological Year or Month density histogram buckets spanning the full archive range.
 */
export function buildDensityHistogram(
  memories: readonly MemoryItem[],
  granularity: HistogramGranularity = 'year',
): DensityHistogramData {
  if (memories.length === 0) {
    return {
      granularity,
      buckets: [],
      maxCount: 0,
      minYear: 2021,
      maxYear: 2026,
      totalMemories: 0,
    };
  }

  let minYear = Infinity;
  let maxYear = -Infinity;
  const countsByKey = new Map<
    string,
    { count: number; byCategory: Record<MemoryCategory, number> }
  >();

  for (const item of memories) {
    const parts = extractUtcDateParts(item.occurredAt);
    if (parts.year < minYear) minYear = parts.year;
    if (parts.year > maxYear) maxYear = parts.year;
    const key = granularity === 'year' ? String(parts.year) : parts.yearMonth;
    const entry = countsByKey.get(key) ?? { count: 0, byCategory: emptyCategoryCounts() };
    entry.count += 1;
    entry.byCategory[item.category] = (entry.byCategory[item.category] ?? 0) + 1;
    countsByKey.set(key, entry);
  }

  const rawBuckets: Array<{
    key: string;
    label: string;
    shortLabel: string;
    year: number;
    month?: number;
    count: number;
    byCategory: Record<MemoryCategory, number>;
  }> = [];

  if (granularity === 'year') {
    for (let y = minYear; y <= maxYear; y += 1) {
      const key = String(y);
      const entry = countsByKey.get(key);
      rawBuckets.push({
        key,
        label: key,
        shortLabel: key,
        year: y,
        count: entry?.count ?? 0,
        byCategory: entry?.byCategory ?? emptyCategoryCounts(),
      });
    }
  } else {
    // Month mode: include every month from earliest active month to latest active month
    const sorted = sortMemoriesChronologically(memories, 'asc');
    const first = extractUtcDateParts(sorted[0].occurredAt);
    const last = extractUtcDateParts(sorted[sorted.length - 1].occurredAt);
    let y = first.year;
    let m = first.month;
    while (y < last.year || (y === last.year && m <= last.month)) {
      const mm = String(m).padStart(2, '0');
      const key = `${y}-${mm}`;
      const entry = countsByKey.get(key);
      rawBuckets.push({
        key,
        label: `${MONTH_NAMES_LONG[m - 1]} ${y}`,
        shortLabel: m === 1 ? `${MONTH_NAMES_SHORT[m - 1]} '${String(y).slice(2)}` : MONTH_NAMES_SHORT[m - 1],
        year: y,
        month: m,
        count: entry?.count ?? 0,
        byCategory: entry?.byCategory ?? emptyCategoryCounts(),
      });
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  }

  const maxCount = rawBuckets.reduce((acc, b) => Math.max(acc, b.count), 0);
  const buckets: DensityBucket[] = rawBuckets.map((b) => ({
    ...b,
    normalizedHeight: maxCount > 0 ? Math.round((b.count / maxCount) * 1000) / 1000 : 0,
  }));

  return {
    granularity,
    buckets,
    maxCount,
    minYear,
    maxYear,
    totalMemories: memories.length,
  };
}

/**
 * Finds all memories matching the exact calendar Month & Day of `referenceDate`.
 * When `excludeSameYear` is true, excludes items from the same calendar year as `referenceDate`.
 */
export function findOnThisDayMemories(
  memories: readonly MemoryItem[],
  referenceDate: Date | string,
  options: { readonly excludeSameYear?: boolean } = {},
): MemoryItem[] {
  const refParts =
    typeof referenceDate === 'string'
      ? extractUtcDateParts(referenceDate)
      : {
          year: referenceDate.getFullYear(),
          month: referenceDate.getMonth() + 1,
          day: referenceDate.getDate(),
        };

  const matched = memories.filter((item) => {
    const parts = extractUtcDateParts(item.occurredAt);
    if (options.excludeSameYear && parts.year === refParts.year) return false;
    return parts.month === refParts.month && parts.day === refParts.day;
  });

  return sortMemoriesChronologically(matched, 'desc');
}

/**
 * Finds memories within `windowDays` calendar days (ignoring year) of `referenceDate`
 * when exact On This Day matches are empty, sorted by smallest calendar distance then newest.
 */
export function findNearbyAnniversaryMemories(
  memories: readonly MemoryItem[],
  referenceDate: Date | string,
  windowDays = 14,
): MemoryItem[] {
  const refParts =
    typeof referenceDate === 'string'
      ? extractUtcDateParts(referenceDate)
      : {
          year: referenceDate.getFullYear(),
          month: referenceDate.getMonth() + 1,
          day: referenceDate.getDate(),
        };

  const dayOfYear = (m: number, d: number) =>
    Math.floor((Date.UTC(2024, m - 1, d) - Date.UTC(2024, 0, 1)) / 86_400_000);
  const refDoy = dayOfYear(refParts.month, refParts.day);

  const scored = memories
    .map((item) => {
      const p = extractUtcDateParts(item.occurredAt);
      const itemDoy = dayOfYear(p.month, p.day);
      const rawDiff = Math.abs(itemDoy - refDoy);
      const wrappedDiff = Math.min(rawDiff, 366 - rawDiff);
      return { item, distance: wrappedDiff };
    })
    .filter((entry) => entry.distance <= windowDays)
    .sort((a, b) => {
      if (a.distance !== b.distance) return a.distance - b.distance;
      return parseMemoryTimestamp(b.item.occurredAt) - parseMemoryTimestamp(a.item.occurredAt);
    });

  return scored.map((entry) => entry.item);
}

/**
 * Resolves memories belonging to each curated Life Chapter (by explicit chapterId or date span)
 * and computes places visited, people connected, and category breakdown.
 */
export function computeChapterSummaries(
  chapters: readonly LifeChapter[],
  memories: readonly MemoryItem[],
): ChapterSummary[] {
  return chapters.map((chapter) => {
    const chapterMemories = sortMemoriesChronologically(
      memories.filter((mem) => {
        if (mem.chapterId) return mem.chapterId === chapter.id;
        const dateOnly = extractUtcDateParts(mem.occurredAt).dateOnly;
        return dateOnly >= chapter.startDate && dateOnly <= chapter.endDate;
      }),
      'asc',
    );

    const placeSet = new Set<string>();
    const peopleSet = new Set<string>();
    const categoryCounts = emptyCategoryCounts();

    for (const mem of chapterMemories) {
      if (mem.place?.name) placeSet.add(mem.place.name);
      for (const person of mem.people) {
        if (person.trim()) peopleSet.add(person.trim());
      }
      categoryCounts[mem.category] = (categoryCounts[mem.category] ?? 0) + 1;
    }

    return {
      chapter,
      memories: chapterMemories,
      totalMemories: chapterMemories.length,
      placesVisited: [...placeSet].sort((a, b) => a.localeCompare(b)),
      peopleConnected: [...peopleSet].sort((a, b) => a.localeCompare(b)),
      categoryCounts,
    };
  });
}

/**
 * Computes global archive statistics across memories and chapters.
 */
export function computeArchiveStats(
  memories: readonly MemoryItem[],
  chapters: readonly LifeChapter[],
): ArchiveStats {
  const byCategory = emptyCategoryCounts();
  const bySource = emptySourceCounts();
  const placeSet = new Set<string>();
  const peopleSet = new Set<string>();

  let minYear: number | null = null;
  let maxYear: number | null = null;

  for (const item of memories) {
    byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
    if (MEMORY_SOURCES.includes(item.source)) {
      bySource[item.source] = (bySource[item.source] ?? 0) + 1;
    }
    if (item.place?.name) placeSet.add(item.place.name);
    for (const person of item.people) {
      if (person.trim()) peopleSet.add(person.trim());
    }
    const { year } = extractUtcDateParts(item.occurredAt);
    if (minYear === null || year < minYear) minYear = year;
    if (maxYear === null || year > maxYear) maxYear = year;
  }

  return {
    totalMemories: memories.length,
    chaptersCount: chapters.length,
    minYear,
    maxYear,
    uniquePlaces: [...placeSet].sort((a, b) => a.localeCompare(b)),
    uniquePeople: [...peopleSet].sort((a, b) => a.localeCompare(b)),
    byCategory,
    bySource,
  };
}

export function extractUniqueEntities(memories: readonly MemoryItem[]): {
  people: string[];
  places: string[];
  tags: string[];
  years: number[];
} {
  const people = new Set<string>();
  const places = new Set<string>();
  const tags = new Set<string>();
  const years = new Set<number>();

  for (const item of memories) {
    for (const p of item.people) {
      if (p.trim()) people.add(p.trim());
    }
    if (item.place?.name) places.add(item.place.name);
    for (const t of item.tags) {
      if (t.trim()) tags.add(t.trim());
    }
    years.add(extractUtcDateParts(item.occurredAt).year);
  }

  return {
    people: [...people].sort((a, b) => a.localeCompare(b)),
    places: [...places].sort((a, b) => a.localeCompare(b)),
    tags: [...tags].sort((a, b) => a.localeCompare(b)),
    years: [...years].sort((a, b) => b - a),
  };
}

export interface TimelineMonthGroup {
  readonly key: string;
  readonly year: number;
  readonly monthLabel: string;
  readonly items: readonly MemoryItem[];
}

export function groupMemoriesByYearMonth(
  sortedMemories: readonly MemoryItem[],
): TimelineMonthGroup[] {
  const groups: Array<{
    key: string;
    year: number;
    monthLabel: string;
    items: MemoryItem[];
  }> = [];
  const byKey = new Map<string, (typeof groups)[number]>();

  for (const item of sortedMemories) {
    const parts = extractUtcDateParts(item.occurredAt);
    let group = byKey.get(parts.yearMonth);
    if (!group) {
      group = {
        key: parts.yearMonth,
        year: parts.year,
        monthLabel: `${MONTH_NAMES_LONG[parts.month - 1]} ${parts.year}`,
        items: [],
      };
      byKey.set(parts.yearMonth, group);
      groups.push(group);
    }
    group.items.push(item);
  }

  return groups;
}

export function formatArchiveDate(iso: string): string {
  const parts = extractUtcDateParts(iso);
  return `${MONTH_NAMES_SHORT[parts.month - 1]} ${parts.day}, ${parts.year}`;
}

export function formatArchiveTime(iso: string): string {
  const match = /T(\d{2}):(\d{2})/.exec(iso);
  if (!match) return '';
  return `${match[1]}:${match[2]}`;
}

export function getDominantCategoryForBucket(bucket: DensityBucket): MemoryCategory {
  let topCat: MemoryCategory = MEMORY_CATEGORIES[0].id;
  let topCount = -1;
  for (const cat of MEMORY_CATEGORIES) {
    const c = bucket.byCategory[cat.id] ?? 0;
    if (c > topCount) {
      topCount = c;
      topCat = cat.id;
    }
  }
  return topCat;
}

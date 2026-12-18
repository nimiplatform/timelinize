export type MemoryCategory =
  | 'milestones'
  | 'photos-places'
  | 'messages-letters'
  | 'journals'
  | 'health-travel'
  | 'saved-media';

export type MemorySource =
  | 'Local Photos'
  | 'Email Archive'
  | 'Messages'
  | 'Location History'
  | 'Journal'
  | 'Takeout Import';

export interface MemoryPlace {
  readonly name: string;
  readonly region?: string;
  readonly lat?: number;
  readonly lng?: number;
}

export interface MemoryMediaMeta {
  readonly kind: 'photo' | 'letter' | 'route' | 'link' | 'audio' | 'doc';
  readonly caption?: string;
  readonly palette?: readonly [string, string];
  readonly url?: string;
  readonly stats?: string;
}

export interface MemoryItem {
  readonly id: string;
  readonly title: string;
  readonly occurredAt: string;
  readonly category: MemoryCategory;
  readonly source: MemorySource;
  readonly chapterId?: string;
  readonly summary: string;
  readonly people: readonly string[];
  readonly place?: MemoryPlace;
  readonly tags: readonly string[];
  readonly mediaMeta?: MemoryMediaMeta;
  readonly favorite?: boolean;
  readonly aiGenerated?: boolean;
  readonly createdAt: string;
}

export interface LifeChapter {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly accentColor: string;
  readonly description: string;
  readonly locationSummary: string;
}

export interface TimelineArchiveState {
  readonly version: 1;
  readonly memories: readonly MemoryItem[];
  readonly chapters: readonly LifeChapter[];
}

export interface TimelineFilterState {
  readonly query: string;
  readonly category: MemoryCategory | 'all';
  readonly source: MemorySource | 'all';
  readonly person: string | 'all';
  readonly place: string | 'all';
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly selectedPeriod: string | null;
  readonly sortOrder: 'desc' | 'asc';
}

export type HistogramGranularity = 'year' | 'month';

export interface DensityBucket {
  readonly key: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly year: number;
  readonly month?: number;
  readonly count: number;
  readonly normalizedHeight: number;
  readonly byCategory: Readonly<Record<MemoryCategory, number>>;
}

export interface DensityHistogramData {
  readonly granularity: HistogramGranularity;
  readonly buckets: readonly DensityBucket[];
  readonly maxCount: number;
  readonly minYear: number;
  readonly maxYear: number;
  readonly totalMemories: number;
}

export interface ChapterSummary {
  readonly chapter: LifeChapter;
  readonly memories: readonly MemoryItem[];
  readonly totalMemories: number;
  readonly placesVisited: readonly string[];
  readonly peopleConnected: readonly string[];
  readonly categoryCounts: Readonly<Record<MemoryCategory, number>>;
}

export interface ArchiveStats {
  readonly totalMemories: number;
  readonly chaptersCount: number;
  readonly minYear: number | null;
  readonly maxYear: number | null;
  readonly uniquePlaces: readonly string[];
  readonly uniquePeople: readonly string[];
  readonly byCategory: Readonly<Record<MemoryCategory, number>>;
  readonly bySource: Readonly<Record<MemorySource, number>>;
}

export interface CategoryMeta {
  readonly id: MemoryCategory;
  readonly label: string;
  readonly shortLabel: string;
  readonly colorVar: string;
  readonly softBgVar: string;
}

export const MEMORY_CATEGORIES: readonly CategoryMeta[] = [
  {
    id: 'milestones',
    label: 'Milestones',
    shortLabel: 'Milestones',
    colorVar: 'var(--tl-milestone)',
    softBgVar: 'var(--tl-milestone-soft)',
  },
  {
    id: 'photos-places',
    label: 'Photos & Places',
    shortLabel: 'Photos',
    colorVar: 'var(--tl-photo)',
    softBgVar: 'var(--tl-photo-soft)',
  },
  {
    id: 'messages-letters',
    label: 'Messages & Letters',
    shortLabel: 'Messages',
    colorVar: 'var(--tl-message)',
    softBgVar: 'var(--tl-message-soft)',
  },
  {
    id: 'journals',
    label: 'Journals',
    shortLabel: 'Journals',
    colorVar: 'var(--tl-journal)',
    softBgVar: 'var(--tl-journal-soft)',
  },
  {
    id: 'health-travel',
    label: 'Health & Travel',
    shortLabel: 'Travel',
    colorVar: 'var(--tl-travel)',
    softBgVar: 'var(--tl-travel-soft)',
  },
  {
    id: 'saved-media',
    label: 'Saved Media/Links',
    shortLabel: 'Saved',
    colorVar: 'var(--tl-saved)',
    softBgVar: 'var(--tl-saved-soft)',
  },
] as const;

export const MEMORY_CATEGORY_MAP: Readonly<Record<MemoryCategory, CategoryMeta>> =
  MEMORY_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<MemoryCategory, CategoryMeta>,
  );

export const MEMORY_SOURCES: readonly MemorySource[] = [
  'Local Photos',
  'Email Archive',
  'Messages',
  'Location History',
  'Journal',
  'Takeout Import',
] as const;

export const DEFAULT_TIMELINE_FILTER: TimelineFilterState = {
  query: '',
  category: 'all',
  source: 'all',
  person: 'all',
  place: 'all',
  dateFrom: '',
  dateTo: '',
  selectedPeriod: null,
  sortOrder: 'desc',
};

export function normalizeCategory(value: string | undefined | null): MemoryCategory {
  const normalized = (value ?? '').trim().toLowerCase();
  if (normalized === 'milestones' || normalized === 'milestone') return 'milestones';
  if (
    normalized === 'photos-places' ||
    normalized === 'photos' ||
    normalized === 'photo' ||
    normalized === 'places'
  ) {
    return 'photos-places';
  }
  if (
    normalized === 'messages-letters' ||
    normalized === 'messages' ||
    normalized === 'letters' ||
    normalized === 'email'
  ) {
    return 'messages-letters';
  }
  if (normalized === 'journals' || normalized === 'journal' || normalized === 'diary') {
    return 'journals';
  }
  if (
    normalized === 'health-travel' ||
    normalized === 'travel' ||
    normalized === 'health' ||
    normalized === 'location'
  ) {
    return 'health-travel';
  }
  if (
    normalized === 'saved-media' ||
    normalized === 'saved' ||
    normalized === 'media' ||
    normalized === 'links' ||
    normalized === 'bookmark'
  ) {
    return 'saved-media';
  }
  return 'journals';
}

export function normalizeSource(value: string | undefined | null): MemorySource {
  const normalized = (value ?? '').trim().toLowerCase();
  if (normalized.includes('photo') || normalized.includes('camera') || normalized.includes('exif')) {
    return 'Local Photos';
  }
  if (normalized.includes('email') || normalized.includes('mail') || normalized.includes('letter')) {
    return 'Email Archive';
  }
  if (normalized.includes('message') || normalized.includes('sms') || normalized.includes('chat')) {
    return 'Messages';
  }
  if (
    normalized.includes('location') ||
    normalized.includes('gps') ||
    normalized.includes('geo') ||
    normalized.includes('track') ||
    normalized.includes('strava')
  ) {
    return 'Location History';
  }
  if (normalized.includes('journal') || normalized.includes('diary') || normalized.includes('note')) {
    return 'Journal';
  }
  return 'Takeout Import';
}

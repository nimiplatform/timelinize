import {
  getNimiShell,
  requireNimiRuntime,
  waitForNimiShell,
  type NimiAppScope,
  type NimiRequireRuntimeOptions,
  type NimiRequireRuntimeResult,
  type NimiShellElement,
} from '@nimiplatform/app-shell';
import type {
  NimiAppIntegrationProvider,
  NimiIntegrationProviderOperation,
} from '@nimiplatform/sdk/app';
import {
  computeArchiveStats,
  computeChapterSummaries,
  filterMemories,
} from '@/timeline/engine';
import { loadArchiveFromStorage } from '@/timeline/seed';
import {
  DEFAULT_TIMELINE_FILTER,
  normalizeCategory,
  normalizeSource,
  type MemoryCategory,
  type MemorySource,
  type TimelineArchiveState,
} from '@/timeline/types';

export const TIMELINIZE_ARCHIVE_INTEGRATION_ID =
  'io.github.nimiplatform.timelinize.archive.v1';
export const TIMELINIZE_ARCHIVE_DISPLAY_NAME =
  'Timelinize · Personal Life Timeline Archive';
export const TIMELINIZE_LIST_MEMORIES_OP = 'archive.list_memories';
export const TIMELINIZE_GET_STATS_OP = 'archive.get_stats';

export interface ArchiveListMemoriesInput {
  readonly query?: string;
  readonly category?: MemoryCategory;
  readonly source?: MemorySource;
  readonly year?: number;
  readonly chapterId?: string;
  readonly person?: string;
  readonly place?: string;
  readonly limit?: number;
}

export interface ArchiveListMemoriesOutput {
  readonly totalArchive: number;
  readonly totalMatched: number;
  readonly memories: readonly {
    readonly id: string;
    readonly title: string;
    readonly occurredAt: string;
    readonly category: MemoryCategory;
    readonly source: MemorySource;
    readonly chapterId: string | null;
    readonly summary: string;
    readonly people: readonly string[];
    readonly place: string | null;
    readonly tags: readonly string[];
    readonly favorite: boolean;
  }[];
}

export interface ArchiveGetStatsOutput {
  readonly totalMemories: number;
  readonly chaptersCount: number;
  readonly yearSpan: {
    readonly minYear: number | null;
    readonly maxYear: number | null;
  };
  readonly uniquePlacesCount: number;
  readonly uniquePeopleCount: number;
  readonly uniquePlaces: readonly string[];
  readonly uniquePeople: readonly string[];
  readonly byCategory: Readonly<Record<MemoryCategory, number>>;
  readonly bySource: Readonly<Record<MemorySource, number>>;
  readonly chapters: readonly {
    readonly id: string;
    readonly title: string;
    readonly memoryCount: number;
    readonly placesCount: number;
    readonly peopleCount: number;
  }[];
}

export interface TimelinizeIntegrationStateReader {
  readonly readArchive: () => TimelineArchiveState;
}

const LIST_MEMORIES_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    query: { type: 'string', maxLength: 160 },
    category: {
      type: 'string',
      enum: [
        'milestones',
        'photos-places',
        'messages-letters',
        'journals',
        'health-travel',
        'saved-media',
      ],
    },
    source: {
      type: 'string',
      enum: [
        'Local Photos',
        'Email Archive',
        'Messages',
        'Location History',
        'Journal',
        'Takeout Import',
      ],
    },
    year: { type: 'integer', minimum: 1900, maximum: 2200 },
    chapterId: { type: 'string', maxLength: 80 },
    person: { type: 'string', maxLength: 80 },
    place: { type: 'string', maxLength: 120 },
    limit: { type: 'integer', minimum: 1, maximum: 100 },
  },
});

const LIST_MEMORIES_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    totalArchive: { type: 'integer' },
    totalMatched: { type: 'integer' },
    memories: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          occurredAt: { type: 'string' },
          category: { type: 'string' },
          source: { type: 'string' },
          chapterId: { type: ['string', 'null'] },
          summary: { type: 'string' },
          people: { type: 'array', items: { type: 'string' } },
          place: { type: ['string', 'null'] },
          tags: { type: 'array', items: { type: 'string' } },
          favorite: { type: 'boolean' },
        },
        required: [
          'id',
          'title',
          'occurredAt',
          'category',
          'source',
          'chapterId',
          'summary',
          'people',
          'place',
          'tags',
          'favorite',
        ],
      },
    },
  },
  required: ['totalArchive', 'totalMatched', 'memories'],
});

const GET_STATS_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {},
});

const GET_STATS_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    totalMemories: { type: 'integer' },
    chaptersCount: { type: 'integer' },
    yearSpan: {
      type: 'object',
      properties: {
        minYear: { type: ['integer', 'null'] },
        maxYear: { type: ['integer', 'null'] },
      },
      required: ['minYear', 'maxYear'],
    },
    uniquePlacesCount: { type: 'integer' },
    uniquePeopleCount: { type: 'integer' },
    uniquePlaces: { type: 'array', items: { type: 'string' } },
    uniquePeople: { type: 'array', items: { type: 'string' } },
    byCategory: { type: 'object' },
    bySource: { type: 'object' },
    chapters: { type: 'array', items: { type: 'object' } },
  },
  required: [
    'totalMemories',
    'chaptersCount',
    'yearSpan',
    'uniquePlacesCount',
    'uniquePeopleCount',
    'uniquePlaces',
    'uniquePeople',
    'byCategory',
    'bySource',
    'chapters',
  ],
});

export const TIMELINIZE_ARCHIVE_OPERATIONS: readonly NimiIntegrationProviderOperation[] =
  Object.freeze([
    {
      name: TIMELINIZE_LIST_MEMORIES_OP,
      displayName: 'List personal timeline memories',
      description:
        'Query chronological personal memories from the local Timelinize archive filtered by keyword, category, source, year, chapter, person, or place.',
      inputSchemaJson: LIST_MEMORIES_INPUT_SCHEMA,
      outputSchemaJson: LIST_MEMORIES_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
    {
      name: TIMELINIZE_GET_STATS_OP,
      displayName: 'Get personal life-archive summary statistics',
      description:
        'Return aggregate counts across categories, sources, year span, unique places visited, unique people connected, and Life Chapters.',
      inputSchemaJson: GET_STATS_INPUT_SCHEMA,
      outputSchemaJson: GET_STATS_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
  ]);

export function selectMemoriesSnapshot(
  archive: TimelineArchiveState,
  input: ArchiveListMemoriesInput = {},
): ArchiveListMemoriesOutput {
  let matched = filterMemories(archive.memories, {
    ...DEFAULT_TIMELINE_FILTER,
    query: input.query ?? '',
    category: input.category ?? 'all',
    source: input.source ?? 'all',
    person: input.person ?? 'all',
    place: input.place ?? 'all',
    selectedPeriod: input.year ? String(input.year) : null,
  });

  if (input.chapterId) {
    matched = matched.filter((m) => m.chapterId === input.chapterId);
  }

  const limit = Math.max(1, Math.min(100, input.limit ?? 50));
  return {
    totalArchive: archive.memories.length,
    totalMatched: matched.length,
    memories: matched.slice(0, limit).map((m) => ({
      id: m.id,
      title: m.title,
      occurredAt: m.occurredAt,
      category: m.category,
      source: m.source,
      chapterId: m.chapterId ?? null,
      summary: m.summary,
      people: [...m.people],
      place: m.place?.name ?? null,
      tags: [...m.tags],
      favorite: Boolean(m.favorite),
    })),
  };
}

export function selectArchiveStatsSnapshot(
  archive: TimelineArchiveState,
): ArchiveGetStatsOutput {
  const stats = computeArchiveStats(archive.memories, archive.chapters);
  const chapterSummaries = computeChapterSummaries(archive.chapters, archive.memories);
  return {
    totalMemories: stats.totalMemories,
    chaptersCount: stats.chaptersCount,
    yearSpan: {
      minYear: stats.minYear,
      maxYear: stats.maxYear,
    },
    uniquePlacesCount: stats.uniquePlaces.length,
    uniquePeopleCount: stats.uniquePeople.length,
    uniquePlaces: stats.uniquePlaces,
    uniquePeople: stats.uniquePeople,
    byCategory: stats.byCategory,
    bySource: stats.bySource,
    chapters: chapterSummaries.map((c) => ({
      id: c.chapter.id,
      title: c.chapter.title,
      memoryCount: c.totalMemories,
      placesCount: c.placesVisited.length,
      peopleCount: c.peopleConnected.length,
    })),
  };
}

export function dispatchTimelinizeArchiveOperation(
  reader: TimelinizeIntegrationStateReader,
  operation: string,
  inputJson: string,
): unknown {
  let parsed: unknown = {};
  if (inputJson && inputJson.trim()) {
    try {
      parsed = JSON.parse(inputJson);
    } catch {
      throw new Error('TIMELINIZE_INVALID_INPUT');
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('TIMELINIZE_INVALID_INPUT');
  }
  const obj = parsed as Record<string, unknown>;

  if (operation === TIMELINIZE_LIST_MEMORIES_OP) {
    return selectMemoriesSnapshot(reader.readArchive(), {
      query: typeof obj.query === 'string' ? obj.query : undefined,
      category:
        typeof obj.category === 'string' ? normalizeCategory(obj.category) : undefined,
      source: typeof obj.source === 'string' ? normalizeSource(obj.source) : undefined,
      year: typeof obj.year === 'number' && Number.isInteger(obj.year) ? obj.year : undefined,
      chapterId: typeof obj.chapterId === 'string' ? obj.chapterId : undefined,
      person: typeof obj.person === 'string' ? obj.person : undefined,
      place: typeof obj.place === 'string' ? obj.place : undefined,
      limit: typeof obj.limit === 'number' && Number.isInteger(obj.limit) ? obj.limit : undefined,
    });
  }

  if (operation === TIMELINIZE_GET_STATS_OP) {
    return selectArchiveStatsSnapshot(reader.readArchive());
  }

  throw new Error('TIMELINIZE_UNSUPPORTED_OPERATION');
}

export async function serveTimelinizeIntegrationScope(
  provider: NimiAppIntegrationProvider,
  reader: TimelinizeIntegrationStateReader,
  signal: AbortSignal,
): Promise<void> {
  const target = await provider.registerProvider({
    integrationId: TIMELINIZE_ARCHIVE_INTEGRATION_ID,
    displayName: TIMELINIZE_ARCHIVE_DISPLAY_NAME,
    skill:
      'Query personal life-timeline memories and summary statistics (categories, sources, chapters, places, and people) from the local Timelinize archive.',
    operations: [...TIMELINIZE_ARCHIVE_OPERATIONS],
  });

  try {
    while (!signal.aborted) {
      let batch;
      try {
        batch = await provider.pollProvider({ waitMs: 25000 });
      } catch {
        if (signal.aborted) break;
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }

      for (const call of batch.calls) {
        if (signal.aborted) return;
        let resultJson = '';
        let errorCode = '';
        try {
          if (call.targetRef !== target.targetRef) {
            throw new Error('TIMELINIZE_TARGET_MISMATCH');
          }
          const payload = dispatchTimelinizeArchiveOperation(
            reader,
            call.operation,
            call.inputJson,
          );
          resultJson = JSON.stringify(payload);
        } catch (cause) {
          resultJson = '';
          errorCode =
            cause instanceof Error && /^TIMELINIZE_[A-Z_]+$/.test(cause.message)
              ? cause.message
              : 'TIMELINIZE_OPERATION_FAILED';
        }
        if (!signal.aborted) {
          await provider
            .completeProvider({
              callId: call.callId,
              resultJson,
              errorCode,
            })
            .catch(() => undefined);
        }
      }
    }
  } finally {
    await provider
      .unregisterProvider({ targetRef: target.targetRef })
      .catch(() => undefined);
  }
}

/**
 * Resolves the integration provider directly from `scope.client.integration`
 * without importing runtime code from `@nimiplatform/sdk`.
 */
export function resolveIntegrationProviderFromScope(
  scope: NimiAppScope,
): NimiAppIntegrationProvider | null {
  const candidate = (
    scope.client as { integration?: Partial<NimiAppIntegrationProvider> }
  ).integration;
  if (
    candidate &&
    typeof candidate.registerProvider === 'function' &&
    typeof candidate.unregisterProvider === 'function' &&
    typeof candidate.pollProvider === 'function' &&
    typeof candidate.completeProvider === 'function'
  ) {
    return candidate as NimiAppIntegrationProvider;
  }
  return null;
}

/**
 * Optional on-demand runtime helper for integration operations.
 * Intentionally omits `action` when calling `requireNimiRuntime` per Nimi integration rules.
 */
export async function requestTimelinizeIntegrationRuntime(
  options: {
    readonly feature?: string;
    readonly silent?: boolean;
    readonly signal?: AbortSignal;
    readonly requireRuntimeFn?: (
      opts?: NimiRequireRuntimeOptions,
    ) => Promise<NimiRequireRuntimeResult>;
  } = {},
): Promise<NimiRequireRuntimeResult> {
  const requireFn = options.requireRuntimeFn ?? requireNimiRuntime;
  return requireFn({
    feature: options.feature ?? 'Timelinize Archive Integration',
    silent: options.silent,
    signal: options.signal,
  });
}

/**
 * Passively attaches to `<nimi-shell>` and serves `io.github.nimiplatform.timelinize.archive.v1`
 * whenever a connected Runtime scope exposes `scope.client.integration`.
 */
export function attachTimelinizeIntegrationProvider(
  options: {
    readonly shell?: NimiShellElement | null;
    readonly reader?: TimelinizeIntegrationStateReader;
  } = {},
): () => void {
  const reader: TimelinizeIntegrationStateReader = options.reader ?? {
    readArchive: () => loadArchiveFromStorage(),
  };

  let disposed = false;
  let activeController: AbortController | null = null;
  let activeScopeRef: NimiAppScope | null = null;
  let boundShell: NimiShellElement | null = null;

  const stopCurrent = (): void => {
    activeController?.abort();
    activeController = null;
    activeScopeRef = null;
  };

  const startForScope = (scope: NimiAppScope | null | undefined): void => {
    if (disposed) return;
    if (!scope || scope.signal.aborted) {
      stopCurrent();
      return;
    }
    if (activeScopeRef === scope) return;
    stopCurrent();

    const provider = resolveIntegrationProviderFromScope(scope);
    if (!provider) return;

    const controller = new AbortController();
    activeController = controller;
    activeScopeRef = scope;

    const onScopeAbort = () => controller.abort();
    scope.signal.addEventListener('abort', onScopeAbort, { once: true });

    void serveTimelinizeIntegrationScope(provider, reader, controller.signal)
      .catch(() => {
        // Provider unavailable or integration.provide not active on this session.
      })
      .finally(() => {
        scope.signal.removeEventListener('abort', onScopeAbort);
        if (activeController === controller) {
          activeController = null;
          activeScopeRef = null;
        }
      });
  };

  const onScopeChange = (event: Event): void => {
    const detail = (event as CustomEvent<{ scope?: NimiAppScope | null }>).detail;
    startForScope(detail?.scope ?? null);
  };

  const onDisconnected = (): void => {
    stopCurrent();
  };

  const onRevoked = (): void => {
    stopCurrent();
  };

  const bind = (shell: NimiShellElement): void => {
    if (disposed || boundShell === shell) return;
    boundShell = shell;
    shell.addEventListener('nimi:scope-change', onScopeChange);
    shell.addEventListener('nimi:disconnected', onDisconnected);
    shell.addEventListener('nimi:revoked', onRevoked);
    startForScope(shell.scope);
  };

  const immediate = options.shell ?? getNimiShell();
  if (immediate) {
    bind(immediate);
  } else if (typeof document !== 'undefined') {
    void waitForNimiShell({ timeoutMs: 15_000 })
      .then((shell) => bind(shell))
      .catch(() => undefined);
  }

  return () => {
    disposed = true;
    stopCurrent();
    if (boundShell) {
      boundShell.removeEventListener('nimi:scope-change', onScopeChange);
      boundShell.removeEventListener('nimi:disconnected', onDisconnected);
      boundShell.removeEventListener('nimi:revoked', onRevoked);
      boundShell = null;
    }
  };
}

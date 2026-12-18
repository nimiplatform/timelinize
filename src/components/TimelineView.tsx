import React, { useMemo } from 'react';
import {
  ArrowDownUp,
  Bookmark,
  BookOpen,
  Camera,
  Compass,
  Eye,
  FilterX,
  Mail,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import {
  extractUniqueEntities,
  filterMemories,
  formatArchiveDate,
  formatArchiveTime,
  groupMemoriesByYearMonth,
} from '@/timeline/engine';
import {
  DEFAULT_TIMELINE_FILTER,
  MEMORY_CATEGORIES,
  MEMORY_CATEGORY_MAP,
  MEMORY_SOURCES,
  type LifeChapter,
  type MemoryCategory,
  type MemoryItem,
  type MemorySource,
  type TimelineFilterState,
} from '@/timeline/types';
import { DensityHistogram } from './DensityHistogram';

interface TimelineViewProps {
  readonly memories: readonly MemoryItem[];
  readonly chapters: readonly LifeChapter[];
  readonly filter: TimelineFilterState;
  readonly onChangeFilter: (next: TimelineFilterState) => void;
  readonly onOpenCreateModal: () => void;
  readonly onInspectMemory: (memory: MemoryItem) => void;
  readonly onToggleFavorite: (memoryId: string) => void;
  readonly onDeleteMemory: (memoryId: string) => void;
}

function renderCategoryIcon(category: MemoryCategory, className = 'h-4 w-4') {
  switch (category) {
    case 'milestones':
      return <Trophy className={className} />;
    case 'photos-places':
      return <Camera className={className} />;
    case 'messages-letters':
      return <Mail className={className} />;
    case 'journals':
      return <BookOpen className={className} />;
    case 'health-travel':
      return <Compass className={className} />;
    case 'saved-media':
      return <Bookmark className={className} />;
  }
}

export const TimelineView: React.FC<TimelineViewProps> = ({
  memories,
  chapters,
  filter,
  onChangeFilter,
  onOpenCreateModal,
  onInspectMemory,
  onToggleFavorite,
  onDeleteMemory,
}) => {
  const entities = useMemo(() => extractUniqueEntities(memories), [memories]);
  const filteredMemories = useMemo(
    () => filterMemories(memories, filter),
    [memories, filter],
  );
  const grouped = useMemo(
    () => groupMemoriesByYearMonth(filteredMemories),
    [filteredMemories],
  );
  const chapterMap = useMemo(
    () => new Map(chapters.map((c) => [c.id, c])),
    [chapters],
  );

  const hasActiveFilters =
    filter.query.trim() !== '' ||
    filter.category !== 'all' ||
    filter.source !== 'all' ||
    filter.person !== 'all' ||
    filter.place !== 'all' ||
    filter.dateFrom !== '' ||
    filter.dateTo !== '' ||
    filter.selectedPeriod !== null;

  return (
    <div className="space-y-5">
      {/* Interactive Year / Month Density Histogram Scrubber */}
      <DensityHistogram
        memories={memories}
        selectedPeriod={filter.selectedPeriod}
        onSelectPeriod={(period) => onChangeFilter({ ...filter, selectedPeriod: period })}
      />

      {/* Search & Multi-Facet Filter Bar */}
      <section className="tl-card rounded-2xl p-4 space-y-3.5" aria-label="Filter timeline memories">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="search"
              value={filter.query}
              onChange={(e) => onChangeFilter({ ...filter, query: e.target.value })}
              placeholder="Search memories, stories, people, places, or tags..."
              className="tl-input w-full rounded-xl py-2 pl-9 pr-3 text-sm"
              aria-label="Search timeline memories"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              onChangeFilter({
                ...filter,
                sortOrder: filter.sortOrder === 'desc' ? 'asc' : 'desc',
              })
            }
            className="tl-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <ArrowDownUp className="h-3.5 w-3.5" />
            {filter.sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}
          </button>

          <button
            type="button"
            onClick={onOpenCreateModal}
            className="tl-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Memory
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeFilter({ ...filter, category: 'all' })}
            className="rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer border"
            style={
              filter.category === 'all'
                ? {
                    backgroundColor: 'var(--tl-accent)',
                    borderColor: 'var(--tl-accent)',
                    color: '#ffffff',
                  }
                : {
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-card)',
                    color: 'var(--text-secondary)',
                  }
            }
          >
            All Categories
          </button>
          {MEMORY_CATEGORIES.map((cat) => {
            const active = filter.category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  onChangeFilter({ ...filter, category: active ? 'all' : cat.id })
                }
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer border"
                style={
                  active
                    ? {
                        backgroundColor: cat.colorVar,
                        borderColor: cat.colorVar,
                        color: '#ffffff',
                      }
                    : {
                        backgroundColor: cat.softBgVar,
                        borderColor: 'transparent',
                        color: cat.colorVar,
                      }
                }
              >
                {renderCategoryIcon(cat.id, 'h-3.5 w-3.5')}
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Source, Person, Place & Date Range Facets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1">
          <select
            aria-label="Filter by source"
            value={filter.source}
            onChange={(e) =>
              onChangeFilter({
                ...filter,
                source: e.target.value as MemorySource | 'all',
              })
            }
            className="tl-input rounded-xl px-3 py-1.5 text-xs font-medium"
          >
            <option value="all">Source: All Sources</option>
            {MEMORY_SOURCES.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by person"
            value={filter.person}
            onChange={(e) => onChangeFilter({ ...filter, person: e.target.value })}
            className="tl-input rounded-xl px-3 py-1.5 text-xs font-medium"
          >
            <option value="all">Person: Everyone ({entities.people.length})</option>
            {entities.people.map((person) => (
              <option key={person} value={person}>
                {person}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by place"
            value={filter.place}
            onChange={(e) => onChangeFilter({ ...filter, place: e.target.value })}
            className="tl-input rounded-xl px-3 py-1.5 text-xs font-medium"
          >
            <option value="all">Place: Everywhere ({entities.places.length})</option>
            {entities.places.map((place) => (
              <option key={place} value={place}>
                {place}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Date from"
            value={filter.dateFrom}
            onChange={(e) => onChangeFilter({ ...filter, dateFrom: e.target.value })}
            className="tl-input rounded-xl px-3 py-1.5 text-xs font-medium"
            title="Start date"
          />

          <input
            type="date"
            aria-label="Date to"
            value={filter.dateTo}
            onChange={(e) => onChangeFilter({ ...filter, dateTo: e.target.value })}
            className="tl-input rounded-xl px-3 py-1.5 text-xs font-medium"
            title="End date"
          />
        </div>

        {/* Active filter summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
          <span>
            Showing <strong style={{ color: 'var(--text-primary)' }}>{filteredMemories.length}</strong> of{' '}
            {memories.length} archived memories
            {filter.selectedPeriod ? ` in ${filter.selectedPeriod}` : ''}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => onChangeFilter({ ...DEFAULT_TIMELINE_FILTER, sortOrder: filter.sortOrder })}
              className="inline-flex items-center gap-1 font-semibold hover:underline cursor-pointer"
              style={{ color: 'var(--tl-accent)' }}
            >
              <FilterX className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          )}
        </div>
      </section>

      {/* Unified Chronological Life Stream */}
      {grouped.length === 0 ? (
        <div className="tl-card rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm font-bold">No memories match your active timeline filters.</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Try widening your date range, clearing the histogram period, or adding a new memory.
          </p>
          <div className="flex justify-center gap-2 pt-1">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => onChangeFilter(DEFAULT_TIMELINE_FILTER)}
                className="tl-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCreateModal}
              className="tl-btn-primary rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer"
            >
              Add Memory
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <section key={group.key} className="space-y-3">
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-extrabold tracking-tight">
                  {group.monthLabel}
                </h3>
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                >
                  {group.items.length}
                </span>
                <div className="h-px flex-1" style={{ backgroundColor: 'var(--border-card)' }} />
              </div>

              <ol className="tl-timeline-spine space-y-3.5">
                {group.items.map((item) => {
                  const cat = MEMORY_CATEGORY_MAP[item.category];
                  const chapter = item.chapterId ? chapterMap.get(item.chapterId) : undefined;
                  const timeStr = formatArchiveTime(item.occurredAt);

                  return (
                    <li key={item.id} className="relative pl-12">
                      {/* Spine Node */}
                      <span
                        className="absolute left-0 top-3.5 flex h-9 w-9 items-center justify-center rounded-full border-2 shadow-sm"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: cat.colorVar,
                          color: cat.colorVar,
                        }}
                        aria-hidden="true"
                      >
                        {renderCategoryIcon(item.category, 'h-4 w-4')}
                      </span>

                      <article className="tl-card rounded-2xl p-4 sm:p-5 space-y-3 transition-shadow hover:shadow-md">
                        {/* Meta Header */}
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                              style={{ backgroundColor: cat.softBgVar, color: cat.colorVar }}
                            >
                              {cat.label}
                            </span>
                            <span
                              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
                            >
                              {item.source}
                            </span>
                            {chapter && (
                              <span
                                className="rounded-full border px-2 py-0.5 text-[11px] font-medium"
                                style={{ borderColor: 'var(--border-card)', color: 'var(--text-muted)' }}
                              >
                                {chapter.title}
                              </span>
                            )}
                            {item.aiGenerated && (
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold"
                                style={{ backgroundColor: 'var(--tl-accent-soft)', color: 'var(--tl-accent)' }}
                              >
                                <Sparkles className="h-3 w-3" />
                                On-Device Memoir
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <time
                              dateTime={item.occurredAt}
                              className="text-xs font-semibold tabular-nums mr-1"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {formatArchiveDate(item.occurredAt)}
                              {timeStr ? ` · ${timeStr}` : ''}
                            </time>

                            <button
                              type="button"
                              onClick={() => onToggleFavorite(item.id)}
                              className="rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                              aria-label={item.favorite ? 'Remove favorite' : 'Star memory'}
                              title={item.favorite ? 'Starred memory' : 'Star memory'}
                            >
                              <Star
                                className="h-4 w-4"
                                style={{
                                  color: item.favorite ? 'var(--tl-milestone)' : 'var(--text-muted)',
                                  fill: item.favorite ? 'var(--tl-milestone)' : 'none',
                                }}
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() => onInspectMemory(item)}
                              className="rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                              style={{ color: 'var(--text-muted)' }}
                              aria-label={`Inspect ${item.title}`}
                              title="Inspect & edit"
                            >
                              <Eye className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onDeleteMemory(item.id)}
                              className="rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                              style={{ color: 'var(--text-muted)' }}
                              aria-label={`Delete ${item.title}`}
                              title="Delete memory"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {/* Title & Story */}
                        <div className="space-y-1.5">
                          <h4 className="text-base font-bold leading-snug">
                            <button
                              type="button"
                              onClick={() => onInspectMemory(item)}
                              className="text-left hover:underline cursor-pointer"
                            >
                              {item.title}
                            </button>
                          </h4>
                          <p
                            className="text-sm leading-relaxed whitespace-pre-line"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {item.summary}
                          </p>
                        </div>

                        {/* Archival Media / Route / Letter Preview Strip */}
                        {item.mediaMeta && (
                          <div
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs text-white"
                            style={{
                              background: item.mediaMeta.palette
                                ? `linear-gradient(125deg, ${item.mediaMeta.palette[0]}, ${item.mediaMeta.palette[1]})`
                                : 'linear-gradient(125deg, #044577, #2976b1)',
                            }}
                          >
                            <span className="font-medium opacity-95">
                              {item.mediaMeta.caption}
                            </span>
                            {item.mediaMeta.stats && (
                              <span className="rounded-md bg-black/25 px-2 py-0.5 text-[11px] font-bold tabular-nums">
                                {item.mediaMeta.stats}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Entities (Place, People) & Tags */}
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                          {item.place?.name && (
                            <button
                              type="button"
                              onClick={() =>
                                onChangeFilter({
                                  ...filter,
                                  place: filter.place === item.place?.name ? 'all' : item.place!.name,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-medium transition-colors hover:border-current cursor-pointer"
                              style={{ borderColor: 'var(--border-card)', color: 'var(--tl-photo)' }}
                              title="Filter timeline by this place"
                            >
                              <MapPin className="h-3 w-3" />
                              {item.place.name}
                            </button>
                          )}

                          {item.people.map((person) => (
                            <button
                              key={person}
                              type="button"
                              onClick={() =>
                                onChangeFilter({
                                  ...filter,
                                  person: filter.person === person ? 'all' : person,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-medium transition-colors hover:border-current cursor-pointer"
                              style={{ borderColor: 'var(--border-card)', color: 'var(--tl-message)' }}
                              title="Filter timeline by this person"
                            >
                              <Users className="h-3 w-3" />
                              {person}
                            </button>
                          ))}

                          {item.tags.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => onChangeFilter({ ...filter, query: tag })}
                              className="rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer"
                              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                            >
                              #{tag}
                            </button>
                          ))}
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

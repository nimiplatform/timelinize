import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  CalendarHeart,
  ChevronDown,
  ChevronUp,
  Layers,
  MapPin,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  computeArchiveStats,
  computeChapterSummaries,
  findNearbyAnniversaryMemories,
  findOnThisDayMemories,
  formatArchiveDate,
} from '@/timeline/engine';
import {
  MEMORY_CATEGORIES,
  MEMORY_CATEGORY_MAP,
  type LifeChapter,
  type MemoryItem,
} from '@/timeline/types';

interface ChaptersViewProps {
  readonly memories: readonly MemoryItem[];
  readonly chapters: readonly LifeChapter[];
  readonly onInspectMemory: (memory: MemoryItem) => void;
  readonly onCreateChapter: (chapter: Omit<LifeChapter, 'id'>) => void;
  readonly onOpenMemoirForChapter: (chapterId: string) => void;
}

const CHAPTER_ACCENT_SWATCHES = ['#1d649c', '#b45309', '#0f766e', '#047857', '#6d28d9', '#be185d'];

export const ChaptersView: React.FC<ChaptersViewProps> = ({
  memories,
  chapters,
  onInspectMemory,
  onCreateChapter,
  onOpenMemoirForChapter,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [selectedDay, setSelectedDay] = useState<string>(todayIso);
  const [expandedChapterId, setExpandedChapterId] = useState<string | null>(
    chapters[0]?.id ?? null,
  );
  const [showNewChapterForm, setShowNewChapterForm] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newStart, setNewStart] = useState('2026-01-01');
  const [newEnd, setNewEnd] = useState('2026-12-31');
  const [newLocation, setNewLocation] = useState('');
  const [newDescription, setNewDescription] = useState('');

  const stats = useMemo(() => computeArchiveStats(memories, chapters), [memories, chapters]);
  const summaries = useMemo(
    () => computeChapterSummaries(chapters, memories),
    [chapters, memories],
  );

  const exactOnThisDay = useMemo(
    () => findOnThisDayMemories(memories, selectedDay),
    [memories, selectedDay],
  );
  const nearbyMemories = useMemo(
    () =>
      exactOnThisDay.length > 0
        ? []
        : findNearbyAnniversaryMemories(memories, selectedDay, 18).slice(0, 3),
    [exactOnThisDay.length, memories, selectedDay],
  );

  const handleAddChapter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateChapter({
      title: newTitle.trim(),
      subtitle: newSubtitle.trim() || `${newStart.slice(0, 4)} – ${newEnd.slice(0, 4)}`,
      startDate: newStart,
      endDate: newEnd,
      accentColor: CHAPTER_ACCENT_SWATCHES[chapters.length % CHAPTER_ACCENT_SWATCHES.length],
      description:
        newDescription.trim() || 'Curated chapter in your personal Timelinize life archive.',
      locationSummary: newLocation.trim() || 'Personal Archive',
    });
    setNewTitle('');
    setNewSubtitle('');
    setNewLocation('');
    setNewDescription('');
    setShowNewChapterForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Global Archive Summary Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Archive overview statistics">
        <div className="tl-card rounded-2xl p-4 space-y-1">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            Total Memories
          </div>
          <div className="text-2xl font-extrabold tabular-nums">{stats.totalMemories}</div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {stats.minYear && stats.maxYear
              ? `Spanning ${stats.minYear} – ${stats.maxYear}`
              : 'Private local archive'}
          </div>
        </div>

        <div className="tl-card rounded-2xl p-4 space-y-1">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            Life Chapters
          </div>
          <div className="text-2xl font-extrabold tabular-nums">{stats.chaptersCount}</div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Curated narrative eras
          </div>
        </div>

        <div className="tl-card rounded-2xl p-4 space-y-1">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            Places Visited
          </div>
          <div className="text-2xl font-extrabold tabular-nums">{stats.uniquePlaces.length}</div>
          <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
            {stats.uniquePlaces.slice(0, 2).join(' · ') || 'No places tagged yet'}
          </div>
        </div>

        <div className="tl-card rounded-2xl p-4 space-y-1">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            People Connected
          </div>
          <div className="text-2xl font-extrabold tabular-nums">{stats.uniquePeople.length}</div>
          <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
            {stats.uniquePeople.slice(0, 3).join(', ') || 'No people tagged yet'}
          </div>
        </div>
      </section>

      {/* On This Day Flashback Panel */}
      <section className="tl-card rounded-2xl p-5 space-y-4" aria-label="On This Day flashbacks">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--tl-milestone-soft)', color: 'var(--tl-milestone)' }}
            >
              <CalendarHeart className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold tracking-tight">On This Day</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Revisit anniversaries across every year in your private life archive
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDay('2026-03-18')}
              className="tl-btn-secondary rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer"
            >
              Mar 18 (2 yrs)
            </button>
            <button
              type="button"
              onClick={() => setSelectedDay('2026-12-18')}
              className="tl-btn-secondary rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer"
            >
              Dec 18
            </button>
            <button
              type="button"
              onClick={() => setSelectedDay(todayIso)}
              className="tl-btn-secondary rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer"
            >
              Today
            </button>
            <input
              type="date"
              aria-label="Inspect calendar day for On This Day"
              value={selectedDay}
              onChange={(e) => e.target.value && setSelectedDay(e.target.value)}
              className="tl-input rounded-lg px-2.5 py-1 text-xs font-semibold"
            />
          </div>
        </div>

        {exactOnThisDay.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {exactOnThisDay.map((mem) => {
              const cat = MEMORY_CATEGORY_MAP[mem.category];
              return (
                <button
                  key={mem.id}
                  type="button"
                  onClick={() => onInspectMemory(mem)}
                  className="rounded-xl border p-3.5 text-left space-y-1.5 transition-colors hover:border-current cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-card)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold" style={{ color: cat.colorVar }}>
                      {cat.label}
                    </span>
                    <span className="font-bold tabular-nums" style={{ color: 'var(--tl-accent)' }}>
                      {formatArchiveDate(mem.occurredAt)}
                    </span>
                  </div>
                  <div className="text-sm font-bold">{mem.title}</div>
                  <p className="text-xs line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                    {mem.summary}
                  </p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              No exact calendar match on {formatArchiveDate(selectedDay)} — showing closest
              seasonal flashbacks from your archive:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {nearbyMemories.map((mem) => (
                <button
                  key={mem.id}
                  type="button"
                  onClick={() => onInspectMemory(mem)}
                  className="rounded-xl border p-3 text-left space-y-1 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-card)',
                  }}
                >
                  <div className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--tl-accent)' }}>
                    {formatArchiveDate(mem.occurredAt)}
                  </div>
                  <div className="text-xs font-bold line-clamp-1">{mem.title}</div>
                  <p className="text-[11px] line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                    {mem.summary}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Life Chapters Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookMarked className="h-5 w-5" style={{ color: 'var(--tl-accent)' }} />
            <h2 className="text-base font-extrabold tracking-tight">Curated Life Chapters</h2>
          </div>

          <button
            type="button"
            onClick={() => setShowNewChapterForm((v) => !v)}
            className="tl-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New Chapter
          </button>
        </div>

        {showNewChapterForm && (
          <form
            onSubmit={handleAddChapter}
            className="tl-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Chapter title (e.g., Alpine Autumn Residency)"
              className="tl-input rounded-xl px-3 py-2 text-xs font-medium"
            />
            <input
              type="text"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="Key places (e.g., Zurich, Lucerne)"
              className="tl-input rounded-xl px-3 py-2 text-xs font-medium"
            />
            <input
              type="date"
              value={newStart}
              onChange={(e) => setNewStart(e.target.value)}
              className="tl-input rounded-xl px-3 py-2 text-xs font-medium"
            />
            <input
              type="date"
              value={newEnd}
              onChange={(e) => setNewEnd(e.target.value)}
              className="tl-input rounded-xl px-3 py-2 text-xs font-medium"
            />
            <input
              type="text"
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              placeholder="Short subtitle"
              className="tl-input rounded-xl px-3 py-2 text-xs font-medium sm:col-span-2"
            />
            <textarea
              rows={2}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="What defined this chapter of your life?"
              className="tl-input rounded-xl px-3 py-2 text-xs sm:col-span-2"
            />
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewChapterForm(false)}
                className="tl-btn-secondary rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="tl-btn-primary rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer"
              >
                Create Chapter
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {summaries.map((summary) => {
            const { chapter } = summary;
            const isExpanded = expandedChapterId === chapter.id;

            return (
              <article
                key={chapter.id}
                className="tl-card rounded-2xl overflow-hidden flex flex-col"
              >
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: chapter.accentColor }}
                />

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-extrabold">{chapter.title}</h3>
                        <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                          {chapter.subtitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenMemoirForChapter(chapter.id)}
                        className="tl-btn-secondary shrink-0 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                        title="Generate a strictly on-device memoir for this chapter"
                      >
                        <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--tl-accent)' }} />
                        Memoir
                      </button>
                    </div>

                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {chapter.description}
                    </p>

                    {/* Interactive Chapter Summary Stats */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div
                        className="rounded-xl p-2.5 text-center"
                        style={{ backgroundColor: 'var(--bg-subtle)' }}
                      >
                        <div className="flex items-center justify-center gap-1 text-xs font-extrabold tabular-nums">
                          <Layers className="h-3.5 w-3.5" style={{ color: chapter.accentColor }} />
                          {summary.totalMemories}
                        </div>
                        <div className="text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                          Memories
                        </div>
                      </div>
                      <div
                        className="rounded-xl p-2.5 text-center"
                        style={{ backgroundColor: 'var(--bg-subtle)' }}
                      >
                        <div className="flex items-center justify-center gap-1 text-xs font-extrabold tabular-nums">
                          <MapPin className="h-3.5 w-3.5" style={{ color: 'var(--tl-photo)' }} />
                          {summary.placesVisited.length}
                        </div>
                        <div className="text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                          Places
                        </div>
                      </div>
                      <div
                        className="rounded-xl p-2.5 text-center"
                        style={{ backgroundColor: 'var(--bg-subtle)' }}
                      >
                        <div className="flex items-center justify-center gap-1 text-xs font-extrabold tabular-nums">
                          <Users className="h-3.5 w-3.5" style={{ color: 'var(--tl-message)' }} />
                          {summary.peopleConnected.length}
                        </div>
                        <div className="text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                          People
                        </div>
                      </div>
                    </div>

                    {/* Proportional Category Bar */}
                    {summary.totalMemories > 0 && (
                      <div className="flex h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                        {MEMORY_CATEGORIES.map((cat) => {
                          const count = summary.categoryCounts[cat.id] ?? 0;
                          if (count === 0) return null;
                          const pct = (count / summary.totalMemories) * 100;
                          return (
                            <div
                              key={cat.id}
                              style={{ width: `${pct}%`, backgroundColor: cat.colorVar }}
                              title={`${cat.label}: ${count}`}
                            />
                          );
                        })}
                      </div>
                    )}

                    {/* Entity Badges */}
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {summary.placesVisited.slice(0, 4).map((place) => (
                        <span
                          key={place}
                          className="rounded-md px-2 py-0.5 font-medium"
                          style={{ backgroundColor: 'var(--tl-photo-soft)', color: 'var(--tl-photo)' }}
                        >
                          {place}
                        </span>
                      ))}
                      {summary.peopleConnected.slice(0, 4).map((person) => (
                        <span
                          key={person}
                          className="rounded-md px-2 py-0.5 font-medium"
                          style={{ backgroundColor: 'var(--tl-message-soft)', color: 'var(--tl-message)' }}
                        >
                          {person}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Expandable Chapter Memories */}
                  <div className="pt-2 border-t" style={{ borderColor: 'var(--border-card)' }}>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedChapterId(isExpanded ? null : chapter.id)
                      }
                      className="flex w-full items-center justify-between text-xs font-bold cursor-pointer"
                      style={{ color: 'var(--tl-accent)' }}
                    >
                      <span>
                        {isExpanded ? 'Hide chapter memories' : `Browse ${summary.totalMemories} chapter memories`}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>

                    {isExpanded && (
                      <ul className="mt-3 space-y-2">
                        {summary.memories.length === 0 ? (
                          <li className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            No memories assigned to this chapter yet.
                          </li>
                        ) : (
                          summary.memories.map((mem) => (
                            <li key={mem.id}>
                              <button
                                type="button"
                                onClick={() => onInspectMemory(mem)}
                                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:opacity-90 cursor-pointer"
                                style={{ backgroundColor: 'var(--bg-subtle)' }}
                              >
                                <span className="font-semibold truncate">{mem.title}</span>
                                <span
                                  className="shrink-0 tabular-nums text-[11px]"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  {formatArchiveDate(mem.occurredAt)}
                                </span>
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { MapPin, Save, Users, X } from 'lucide-react';
import { extractUtcDateParts } from '@/timeline/engine';
import {
  MEMORY_CATEGORIES,
  MEMORY_SOURCES,
  type LifeChapter,
  type MemoryCategory,
  type MemoryItem,
  type MemorySource,
} from '@/timeline/types';

interface MemoryModalProps {
  readonly open: boolean;
  readonly memory: MemoryItem | null;
  readonly chapters: readonly LifeChapter[];
  readonly onClose: () => void;
  readonly onSave: (draft: Omit<MemoryItem, 'id' | 'createdAt'>, existingId?: string) => void;
}

export const MemoryModal: React.FC<MemoryModalProps> = ({
  open,
  memory,
  chapters,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [dateOnly, setDateOnly] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<MemoryCategory>('journals');
  const [source, setSource] = useState<MemorySource>('Journal');
  const [chapterId, setChapterId] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [placeRegion, setPlaceRegion] = useState('');
  const [peopleRaw, setPeopleRaw] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [summary, setSummary] = useState('');

  useEffect(() => {
    if (!open) return;
    if (memory) {
      setTitle(memory.title);
      setDateOnly(extractUtcDateParts(memory.occurredAt).dateOnly);
      setCategory(memory.category);
      setSource(memory.source);
      setChapterId(memory.chapterId ?? '');
      setPlaceName(memory.place?.name ?? '');
      setPlaceRegion(memory.place?.region ?? '');
      setPeopleRaw(memory.people.join(', '));
      setTagsRaw(memory.tags.join(', '));
      setSummary(memory.summary);
    } else {
      setTitle('');
      setDateOnly(new Date().toISOString().slice(0, 10));
      setCategory('journals');
      setSource('Journal');
      setChapterId('');
      setPlaceName('');
      setPlaceRegion('');
      setPeopleRaw('');
      setTagsRaw('');
      setSummary('');
    }
  }, [open, memory]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) return;
    const people = peopleRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim().toLowerCase().replace(/^#/, ''))
      .filter(Boolean);

    onSave(
      {
        title: title.trim(),
        occurredAt: `${dateOnly}T12:00:00Z`,
        category,
        source,
        chapterId: chapterId || undefined,
        summary: summary.trim(),
        people,
        place: placeName.trim()
          ? {
              name: placeName.trim(),
              region: placeRegion.trim() || undefined,
              lat: memory?.place?.lat,
              lng: memory?.place?.lng,
            }
          : undefined,
        tags,
        mediaMeta: memory?.mediaMeta,
        favorite: memory?.favorite,
        aiGenerated: memory?.aiGenerated,
      },
      memory?.id,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tl-memory-modal-title"
    >
      <div
        className="w-full max-w-xl rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-card)',
          boxShadow: 'var(--shadow-pop)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border-card)' }}
        >
          <h2 id="tl-memory-modal-title" className="text-sm font-extrabold">
            {memory ? 'Inspect & Edit Memory' : 'Add Personal Memory to Archive'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close memory modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
          <div className="space-y-1">
            <label htmlFor="tl-mem-title" className="text-xs font-bold">
              Title
            </label>
            <input
              id="tl-mem-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Evening Ferry Crossing to Bainbridge Island"
              className="tl-input w-full rounded-xl px-3 py-2 text-sm font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="tl-mem-date" className="text-xs font-bold">
                Date
              </label>
              <input
                id="tl-mem-date"
                type="date"
                required
                value={dateOnly}
                onChange={(e) => setDateOnly(e.target.value)}
                className="tl-input w-full rounded-xl px-3 py-2 text-xs font-medium"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="tl-mem-category" className="text-xs font-bold">
                Category
              </label>
              <select
                id="tl-mem-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as MemoryCategory)}
                className="tl-input w-full rounded-xl px-3 py-2 text-xs font-medium"
              >
                {MEMORY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="tl-mem-source" className="text-xs font-bold">
                Source
              </label>
              <select
                id="tl-mem-source"
                value={source}
                onChange={(e) => setSource(e.target.value as MemorySource)}
                className="tl-input w-full rounded-xl px-3 py-2 text-xs font-medium"
              >
                {MEMORY_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="tl-mem-place" className="inline-flex items-center gap-1 text-xs font-bold">
                <MapPin className="h-3.5 w-3.5" /> Place
              </label>
              <input
                id="tl-mem-place"
                type="text"
                value={placeName}
                onChange={(e) => setPlaceName(e.target.value)}
                placeholder="City or landmark"
                className="tl-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="tl-mem-chapter" className="text-xs font-bold">
                Life Chapter
              </label>
              <select
                id="tl-mem-chapter"
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="tl-input w-full rounded-xl px-3 py-2 text-xs font-medium"
              >
                <option value="">Auto-match by date</option>
                {chapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="tl-mem-people" className="inline-flex items-center gap-1 text-xs font-bold">
                <Users className="h-3.5 w-3.5" /> People (comma-separated)
              </label>
              <input
                id="tl-mem-people"
                type="text"
                value={peopleRaw}
                onChange={(e) => setPeopleRaw(e.target.value)}
                placeholder="Maya Lin, Kenji Sato"
                className="tl-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="tl-mem-tags" className="text-xs font-bold">
                Tags (comma-separated)
              </label>
              <input
                id="tl-mem-tags"
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="travel, family, reflection"
                className="tl-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="tl-mem-summary" className="text-xs font-bold">
              Memory Story / Notes
            </label>
            <textarea
              id="tl-mem-summary"
              required
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Write what happened, who was there, and why you want to remember it..."
              className="tl-input w-full rounded-xl p-3 text-xs leading-relaxed"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="tl-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="tl-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {memory ? 'Save Changes' : 'Add to Timeline'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

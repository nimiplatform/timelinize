import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpenText,
  CheckCircle2,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Square,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  SLOT_ARCHIVIST,
  streamArchivistTurn,
  type StreamArchivistOptions,
  type StreamArchivistResult,
} from '@/lib/nimi-adapter';
import {
  buildChapterMemoirMessages,
  buildMemoryStructurerMessages,
  parseMemoirReflectionResponse,
  parseStructuredMemoryResponse,
  SAMPLE_RAW_MEMORY_NOTE,
  type ParsedMemoirReflection,
  type StructuredMemoryDraft,
} from '@/lib/nimi-archivist';
import {
  extractUniqueEntities,
  extractUtcDateParts,
  formatArchiveDate,
  sortMemoriesChronologically,
} from '@/timeline/engine';
import {
  MEMORY_CATEGORY_MAP,
  type LifeChapter,
  type MemoryItem,
} from '@/timeline/types';

interface ArchivistDrawerProps {
  readonly open: boolean;
  readonly initialTab?: 'memoir' | 'structurer';
  readonly initialChapterId?: string | null;
  readonly memories: readonly MemoryItem[];
  readonly chapters: readonly LifeChapter[];
  readonly abortNonce: number;
  readonly onClose: () => void;
  readonly onSaveMemory: (draft: Omit<MemoryItem, 'id' | 'createdAt'>) => void;
  readonly streamTurnFn?: (
    options: StreamArchivistOptions,
  ) => Promise<StreamArchivistResult>;
}

const MEMOIR_ANGLE_PRESETS = [
  'Warm heirloom memoir for family preservation',
  'Milestone & turning-point Year-in-Review',
  'Focus on friendships, letters, and places visited',
];

export const ArchivistDrawer: React.FC<ArchivistDrawerProps> = ({
  open,
  initialTab = 'memoir',
  initialChapterId = null,
  memories,
  chapters,
  abortNonce,
  onClose,
  onSaveMemory,
  streamTurnFn = streamArchivistTurn,
}) => {
  const entities = useMemo(() => extractUniqueEntities(memories), [memories]);

  const [tab, setTab] = useState<'memoir' | 'structurer'>(initialTab);
  const [scopeKey, setScopeKey] = useState<string>(
    initialChapterId
      ? `chapter:${initialChapterId}`
      : chapters[0]
        ? `chapter:${chapters[0].id}`
        : `year:${entities.years[0] ?? 2025}`,
  );
  const [focusNote, setFocusNote] = useState('');
  const [rawNote, setRawNote] = useState('');

  const [streaming, setStreaming] = useState(false);
  const [streamedText, setStreamedText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [memoir, setMemoir] = useState<ParsedMemoirReflection | null>(null);
  const [structuredDraft, setStructuredDraft] = useState<StructuredMemoryDraft | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      if (initialChapterId) {
        setScopeKey(`chapter:${initialChapterId}`);
      }
    }
  }, [open, initialTab, initialChapterId]);

  useEffect(() => {
    if (abortNonce > 0 && abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setStreaming(false);
    }
  }, [abortNonce]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setStreaming(false);
    }
    return () => abortControllerRef.current?.abort();
  }, [open]);

  const resolvedScope = useMemo(() => {
    if (scopeKey.startsWith('chapter:')) {
      const chId = scopeKey.slice('chapter:'.length);
      const chapter = chapters.find((c) => c.id === chId) ?? chapters[0];
      if (chapter) {
        const scopedMemories = sortMemoriesChronologically(
          memories.filter((m) => {
            if (m.chapterId) return m.chapterId === chapter.id;
            const d = extractUtcDateParts(m.occurredAt).dateOnly;
            return d >= chapter.startDate && d <= chapter.endDate;
          }),
          'asc',
        );
        return {
          kind: 'chapter' as const,
          label: `Chapter: ${chapter.title}`,
          chapterId: chapter.id,
          anchorDate: chapter.endDate,
          memories: scopedMemories,
        };
      }
    }
    const yearStr = scopeKey.startsWith('year:') ? scopeKey.slice('year:'.length) : String(entities.years[0] ?? 2025);
    const scopedMemories = sortMemoriesChronologically(
      memories.filter((m) => String(extractUtcDateParts(m.occurredAt).year) === yearStr),
      'asc',
    );
    return {
      kind: 'year' as const,
      label: `${yearStr} Year in Review`,
      chapterId: undefined,
      anchorDate: `${yearStr}-12-31`,
      memories: scopedMemories,
    };
  }, [chapters, entities.years, memories, scopeKey]);

  if (!open) return null;

  const stopStreaming = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreaming(false);
  };

  const handleGenerateMemoir = async () => {
    if (streaming || resolvedScope.memories.length === 0) return;
    setErrorMessage(null);
    setSavedNotice(null);
    setMemoir(null);
    setStreamedText('');

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setStreaming(true);

    const messages = buildChapterMemoirMessages(
      resolvedScope.label,
      resolvedScope.memories,
      focusNote,
    );
    const result = await streamTurnFn({
      mode: 'memoir',
      feature: 'Chapter Memoir & Year-in-Review',
      messages,
      signal: controller.signal,
      onDelta: (_chunk, fullText) => {
        setStreamedText(fullText);
      },
    });

    if (abortControllerRef.current !== controller || controller.signal.aborted) return;
    abortControllerRef.current = null;
    setStreaming(false);

    if (result.status === 'connection-required') {
      setErrorMessage(
        'Connect to your Nimi PC and choose a local or cloud model in Nimi Center.',
      );
      return;
    }
    if (result.status === 'failed') {
      setErrorMessage(result.message || 'Memoir generation failed. Please retry.');
      return;
    }
    if (result.status === 'canceled') {
      return;
    }

    const parsed = parseMemoirReflectionResponse(
      result.text,
      `${resolvedScope.label} — Archival Reflection`,
      resolvedScope.memories,
    );
    if (!parsed.narrative && parsed.highlights.length === 0) {
      setErrorMessage('The model returned an empty reflection. Please try again.');
      return;
    }
    setMemoir(parsed);
  };

  const handleSaveMemoir = () => {
    if (!memoir) return;
    const latestMemory = resolvedScope.memories[resolvedScope.memories.length - 1];
    const occurredAt = latestMemory
      ? latestMemory.occurredAt
      : `${resolvedScope.anchorDate}T18:00:00Z`;
    const highlightBlock =
      memoir.highlights.length > 0
        ? `\n\nKey Moments:\n${memoir.highlights.map((h) => `• ${h}`).join('\n')}`
        : '';

    onSaveMemory({
      title: memoir.title,
      occurredAt,
      category: 'journals',
      source: 'Journal',
      chapterId: resolvedScope.chapterId,
      summary: `${memoir.narrative}${highlightBlock}`.trim(),
      people: memoir.people,
      place: memoir.places[0] ? { name: memoir.places[0] } : undefined,
      tags: [...new Set(['memoir', ...memoir.tags])],
      favorite: true,
      aiGenerated: true,
    });
    setSavedNotice(`Saved "${memoir.title}" to your local timeline archive.`);
    setMemoir(null);
    setStreamedText('');
  };

  const handleStructureMemory = async () => {
    if (streaming || !rawNote.trim()) return;
    setErrorMessage(null);
    setSavedNotice(null);
    setStructuredDraft(null);
    setStreamedText('');

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setStreaming(true);

    const messages = buildMemoryStructurerMessages(rawNote, chapters);
    const result = await streamTurnFn({
      mode: 'structurer',
      feature: 'Quick Memory Structurer',
      messages,
      signal: controller.signal,
      temperature: 0.25,
      maxTokens: 700,
      onDelta: (_chunk, fullText) => {
        setStreamedText(fullText);
      },
    });

    if (abortControllerRef.current !== controller || controller.signal.aborted) return;
    abortControllerRef.current = null;
    setStreaming(false);

    if (result.status === 'connection-required') {
      setErrorMessage(
        'Connect to your Nimi PC and choose a local or cloud model in Nimi Center.',
      );
      return;
    }
    if (result.status === 'failed') {
      setErrorMessage(result.message || 'Could not structure memory note.');
      return;
    }
    if (result.status === 'canceled') {
      return;
    }

    const validChapterIds = new Set(chapters.map((c) => c.id));
    const parsed = parseStructuredMemoryResponse(result.text, rawNote, validChapterIds);
    if (!parsed) {
      setErrorMessage('Could not parse structured memory JSON from the model response.');
      return;
    }
    setStructuredDraft(parsed);
  };

  const handleSaveStructured = () => {
    if (!structuredDraft) return;
    onSaveMemory({
      title: structuredDraft.title,
      occurredAt: structuredDraft.occurredAt,
      category: structuredDraft.category,
      source: structuredDraft.source,
      chapterId: structuredDraft.chapterId,
      summary: structuredDraft.summary,
      people: structuredDraft.people,
      place: structuredDraft.placeName
        ? {
            name: structuredDraft.placeName,
            region: structuredDraft.placeRegion || undefined,
          }
        : undefined,
      tags: structuredDraft.tags,
    });
    setSavedNotice(`Added "${structuredDraft.title}" to your local timeline archive.`);
    setStructuredDraft(null);
    setRawNote('');
    setStreamedText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tl-ai-drawer-title"
    >
      <div
        id="timelinize-ai-drawer"
        data-testid="tl-ai-drawer"
        className="flex h-full w-full max-w-xl flex-col border-l"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-card)',
          boxShadow: 'var(--shadow-pop)',
        }}
      >
        {/* Drawer Header: ONLY location where <nimi-model-pill slot-id="archivist"> is mounted */}
        <div
          className="flex items-center justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: 'var(--border-card)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--tl-accent-soft)', color: 'var(--tl-accent)' }}
            >
              <Sparkles className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h2 id="tl-ai-drawer-title" className="truncate text-sm font-extrabold">
                Life Archivist
              </h2>
              <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                AI memoirs and memory drafts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <nimi-model-pill slot-id={SLOT_ARCHIVIST} />
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Close Life Archivist drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Archive privacy */}
        <div
          className="flex items-center gap-2 border-b px-5 py-2.5 text-[11px] font-medium"
          style={{
            backgroundColor: 'var(--tl-emerald-soft)',
            borderColor: 'var(--border-card)',
            color: 'var(--tl-emerald)',
          }}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            <strong>Your archive is stored locally.</strong> Choose a local or cloud model in Nimi Center.
            Cloud requests need your confirmation each time before sharing selected memories and your
            focus note, or your pasted note and chapter list. No automatic switch to the cloud.
          </span>
        </div>

        {/* Drawer Mode Tabs */}
        <div className="border-b px-5 py-3" style={{ borderColor: 'var(--border-card)' }}>
          <div
            className="grid grid-cols-2 gap-1 rounded-xl border p-1"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-card)' }}
          >
            <button
              type="button"
              disabled={streaming}
              onClick={() => {
                setTab('memoir');
                setErrorMessage(null);
              }}
              className="rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer"
              style={
                tab === 'memoir'
                  ? { backgroundColor: 'var(--bg-card)', color: 'var(--tl-accent)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              Chapter Memoir &amp; Review
            </button>
            <button
              type="button"
              disabled={streaming}
              onClick={() => {
                setTab('structurer');
                setErrorMessage(null);
              }}
              className="rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer"
              style={
                tab === 'structurer'
                  ? { backgroundColor: 'var(--bg-card)', color: 'var(--tl-accent)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              Quick Memory Structurer
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {errorMessage && (
            <div
              data-testid="tl-ai-error"
              className="flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-medium"
              style={{
                backgroundColor: 'var(--tl-rose-soft)',
                borderColor: 'var(--tl-rose)',
                color: 'var(--tl-rose)',
              }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {savedNotice && (
            <div
              className="flex items-center gap-2 rounded-xl border px-3.5 py-3 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--tl-emerald-soft)',
                borderColor: 'var(--tl-emerald)',
                color: 'var(--tl-emerald)',
              }}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          {tab === 'memoir' ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="tl-memoir-scope" className="text-xs font-bold">
                  Choose Life Chapter or Year
                </label>
                <select
                  id="tl-memoir-scope"
                  value={scopeKey}
                  disabled={streaming}
                  onChange={(e) => setScopeKey(e.target.value)}
                  className="tl-input w-full rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <optgroup label="Curated Life Chapters">
                    {chapters.map((ch) => (
                      <option key={ch.id} value={`chapter:${ch.id}`}>
                        Chapter: {ch.title}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Year in Review">
                    {entities.years.map((year) => (
                      <option key={year} value={`year:${year}`}>
                        Year in Review: {year}
                      </option>
                    ))}
                  </optgroup>
                </select>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Grounded in <strong>{resolvedScope.memories.length}</strong> local memories from{' '}
                  {resolvedScope.label}.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {MEMOIR_ANGLE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={streaming}
                    onClick={() => setFocusNote(preset)}
                    className="tl-btn-secondary rounded-full px-3 py-1 text-[11px] font-medium cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                value={focusNote}
                disabled={streaming}
                onChange={(e) => setFocusNote(e.target.value)}
                placeholder="Optional angle (e.g. highlight gratitude, key lessons, or family moments)..."
                className="tl-input w-full rounded-xl p-3 text-xs"
              />

              <div className="flex justify-end">
                {streaming ? (
                  <button
                    type="button"
                    onClick={stopStreaming}
                    className="tl-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5" />
                    Stop
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="tl-ai-memoir-btn"
                    disabled={resolvedScope.memories.length === 0}
                    onClick={() => void handleGenerateMemoir()}
                    className="tl-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    <BookOpenText className="h-3.5 w-3.5" />
                    Generate Memoir
                  </button>
                )}
              </div>

              {streaming && (
                <div
                  data-testid="tl-ai-output"
                  className="rounded-xl border p-3.5 space-y-2"
                  style={{ borderColor: 'var(--border-card)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--tl-accent)' }}>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Writing your memoir...
                  </div>
                  {streamedText && (
                    <pre
                      className="max-h-44 overflow-auto whitespace-pre-wrap font-mono text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {streamedText}
                    </pre>
                  )}
                </div>
              )}

              {memoir && !streaming && (
                <div
                  data-testid="tl-ai-output"
                  className="rounded-2xl border p-4 space-y-3.5"
                  style={{ borderColor: 'var(--tl-accent)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div className="space-y-1">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--tl-accent)' }}>
                      AI Reflection Draft
                    </div>
                    <h3 className="text-base font-extrabold">{memoir.title}</h3>
                  </div>

                  {memoir.narrative && (
                    <p
                      className="text-xs leading-relaxed whitespace-pre-line"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {memoir.narrative}
                    </p>
                  )}

                  {memoir.highlights.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                        Key Highlights
                      </div>
                      <ul className="space-y-1 text-xs">
                        {memoir.highlights.map((item, idx) => (
                          <li
                            key={`${item}-${idx}`}
                            className="rounded-lg border px-3 py-2"
                            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
                          >
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {(memoir.places.length > 0 || memoir.people.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {memoir.places.map((p) => (
                        <span
                          key={p}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold"
                          style={{ backgroundColor: 'var(--tl-photo-soft)', color: 'var(--tl-photo)' }}
                        >
                          <MapPin className="h-3 w-3" /> {p}
                        </span>
                      ))}
                      {memoir.people.map((person) => (
                        <span
                          key={person}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold"
                          style={{ backgroundColor: 'var(--tl-message-soft)', color: 'var(--tl-message)' }}
                        >
                          <Users className="h-3 w-3" /> {person}
                        </span>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    data-testid="tl-ai-save-btn"
                    onClick={handleSaveMemoir}
                    className="tl-btn-primary w-full rounded-xl py-2.5 text-xs font-bold cursor-pointer"
                  >
                    Save Reflection to Timeline
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Tab 2: Quick Memory Structurer */
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="tl-raw-note-input" className="text-xs font-bold">
                    Paste a Raw Memory Note
                  </label>
                  <button
                    type="button"
                    disabled={streaming}
                    onClick={() => {
                      setRawNote(SAMPLE_RAW_MEMORY_NOTE);
                      setErrorMessage(null);
                      setSavedNotice(null);
                    }}
                    className="tl-btn-secondary rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    Load Sample Note
                  </button>
                </div>

                <textarea
                  id="tl-raw-note-input"
                  rows={4}
                  value={rawNote}
                  disabled={streaming}
                  onChange={(e) => setRawNote(e.target.value)}
                  placeholder="Paste any rough diary snippet, photo note, or letter summary — the model extracts date, place, people, category, and tags."
                  className="tl-input w-full rounded-xl p-3 text-xs leading-relaxed"
                />

                <div className="flex justify-end">
                  {streaming ? (
                    <button
                      type="button"
                      onClick={stopStreaming}
                      className="tl-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
                    >
                      <Square className="h-3.5 w-3.5" />
                      Stop
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!rawNote.trim()}
                      onClick={() => void handleStructureMemory()}
                      className="tl-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      Structure Memory
                    </button>
                  )}
                </div>
              </div>

              {streaming && (
                <div
                  data-testid="tl-ai-output"
                  className="rounded-xl border p-3.5 space-y-2"
                  style={{ borderColor: 'var(--border-card)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--tl-accent)' }}>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Extracting date, place, people, and tags...
                  </div>
                  {streamedText && (
                    <pre
                      className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {streamedText}
                    </pre>
                  )}
                </div>
              )}

              {structuredDraft && !streaming && (
                <div
                  data-testid="tl-ai-output"
                  className="rounded-2xl border p-4 space-y-3"
                  style={{ borderColor: 'var(--tl-accent)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: MEMORY_CATEGORY_MAP[structuredDraft.category].softBgVar,
                        color: MEMORY_CATEGORY_MAP[structuredDraft.category].colorVar,
                      }}
                    >
                      {MEMORY_CATEGORY_MAP[structuredDraft.category].label}
                    </span>
                    <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {formatArchiveDate(structuredDraft.occurredAt)} · {structuredDraft.source}
                    </span>
                  </div>

                  <h3 className="text-sm font-extrabold">{structuredDraft.title}</h3>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {structuredDraft.summary}
                  </p>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {structuredDraft.placeName && (
                      <span
                        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold"
                        style={{ backgroundColor: 'var(--tl-photo-soft)', color: 'var(--tl-photo)' }}
                      >
                        <MapPin className="h-3 w-3" />
                        {structuredDraft.placeName}
                        {structuredDraft.placeRegion ? `, ${structuredDraft.placeRegion}` : ''}
                      </span>
                    )}
                    {structuredDraft.people.map((person) => (
                      <span
                        key={person}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold"
                        style={{ backgroundColor: 'var(--tl-message-soft)', color: 'var(--tl-message)' }}
                      >
                        <Users className="h-3 w-3" />
                        {person}
                      </span>
                    ))}
                    {structuredDraft.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md px-2 py-0.5 font-medium"
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    data-testid="tl-ai-save-btn"
                    onClick={handleSaveStructured}
                    className="tl-btn-primary w-full rounded-xl py-2.5 text-xs font-bold cursor-pointer"
                  >
                    Add to Timeline
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

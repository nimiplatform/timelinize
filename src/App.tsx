import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  Clock3,
  FolderInput,
  Moon,
  Plus,
  Sparkles,
  Sun,
} from 'lucide-react';
import { ArchivistDrawer } from '@/components/ArchivistDrawer';
import { ChaptersView } from '@/components/ChaptersView';
import { ImportView } from '@/components/ImportView';
import { MemoryModal } from '@/components/MemoryModal';
import { TimelineView } from '@/components/TimelineView';
import {
  attachPassiveNimiLifecycle,
  type StreamArchivistOptions,
  type StreamArchivistResult,
} from '@/lib/nimi-adapter';
import { attachTimelinizeIntegrationProvider } from '@/lib/nimi-integrations';
import { sortMemoriesChronologically } from '@/timeline/engine';
import {
  createStarterArchive,
  loadArchiveFromStorage,
  saveArchiveToStorage,
} from '@/timeline/seed';
import {
  DEFAULT_TIMELINE_FILTER,
  type LifeChapter,
  type MemoryItem,
  type TimelineArchiveState,
  type TimelineFilterState,
} from '@/timeline/types';

export type ActiveTab = 'timeline' | 'chapters' | 'import';

interface AppProps {
  readonly initialTab?: ActiveTab;
  readonly streamTurnFn?: (
    options: StreamArchivistOptions,
  ) => Promise<StreamArchivistResult>;
}

function resolveInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('timelinize.theme');
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export const App: React.FC<AppProps> = ({ initialTab = 'timeline', streamTurnFn }) => {
  const [archive, setArchive] = useState<TimelineArchiveState>(() => loadArchiveFromStorage());
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);
  const [filter, setFilter] = useState<TimelineFilterState>(DEFAULT_TIMELINE_FILTER);
  const [theme, setTheme] = useState<'light' | 'dark'>(resolveInitialTheme);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<MemoryItem | null>(null);

  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [aiInitialTab, setAiInitialTab] = useState<'memoir' | 'structurer'>('memoir');
  const [aiTargetChapterId, setAiTargetChapterId] = useState<string | null>(null);
  const [abortNonce, setAbortNonce] = useState(0);

  const archiveRef = useRef(archive);
  archiveRef.current = archive;

  useEffect(() => {
    saveArchiveToStorage(archive);
  }, [archive]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme);
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('timelinize.theme', theme);
    }
  }, [theme]);

  // Passive Nimi lifecycle: aborts only in-flight AI work on scope loss;
  // NEVER clears the user's local life-timeline archive on transient disconnect.
  useEffect(() => {
    const detachLifecycle = attachPassiveNimiLifecycle({
      onAbortInFlightWork: () => {
        setAbortNonce((n) => n + 1);
      },
    });
    const detachIntegration = attachTimelinizeIntegrationProvider({
      reader: {
        readArchive: () => archiveRef.current,
      },
    });
    return () => {
      detachLifecycle();
      detachIntegration();
    };
  }, []);

  const handleSaveMemory = useCallback(
    (draft: Omit<MemoryItem, 'id' | 'createdAt'>, existingId?: string) => {
      setArchive((prev) => {
        if (existingId) {
          const updated = prev.memories.map((m) =>
            m.id === existingId ? { ...m, ...draft } : m,
          );
          return {
            ...prev,
            memories: sortMemoriesChronologically(updated, 'desc'),
          };
        }
        const nextItem: MemoryItem = {
          ...draft,
          id: `mem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          memories: sortMemoriesChronologically([nextItem, ...prev.memories], 'desc'),
        };
      });
    },
    [],
  );

  const handleToggleFavorite = useCallback((memoryId: string) => {
    setArchive((prev) => ({
      ...prev,
      memories: prev.memories.map((m) =>
        m.id === memoryId ? { ...m, favorite: !m.favorite } : m,
      ),
    }));
  }, []);

  const handleDeleteMemory = useCallback((memoryId: string) => {
    setArchive((prev) => ({
      ...prev,
      memories: prev.memories.filter((m) => m.id !== memoryId),
    }));
  }, []);

  const handleCreateChapter = useCallback((chapterDraft: Omit<LifeChapter, 'id'>) => {
    setArchive((prev) => ({
      ...prev,
      chapters: [
        ...prev.chapters,
        {
          ...chapterDraft,
          id: `ch-${Date.now().toString(36)}`,
        },
      ],
    }));
  }, []);

  const handleImportComplete = useCallback(
    (nextMemories: readonly MemoryItem[], incomingChapters: readonly LifeChapter[]) => {
      setArchive((prev) => {
        const existingChapterIds = new Set(prev.chapters.map((c) => c.id));
        const mergedChapters = [
          ...prev.chapters,
          ...incomingChapters.filter((ch) => !existingChapterIds.has(ch.id)),
        ];
        return {
          ...prev,
          memories: sortMemoriesChronologically(nextMemories, 'desc'),
          chapters: mergedChapters,
        };
      });
    },
    [],
  );

  const handleResetStarterArchive = useCallback(() => {
    setArchive(createStarterArchive());
    setFilter(DEFAULT_TIMELINE_FILTER);
  }, []);

  const openAiDrawer = useCallback(
    (tab: 'memoir' | 'structurer' = 'memoir', chapterId: string | null = null) => {
      setAiInitialTab(tab);
      setAiTargetChapterId(chapterId);
      setAiDrawerOpen(true);
    },
    [],
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Archival Navigation Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{ backgroundColor: 'var(--bg-header)', borderColor: 'var(--border-card)' }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand Identity */}
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="./favicon.svg"
              alt="Timelinize"
              className="h-8 w-8 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight truncate">
                  Timelinize
                </h1>
                <span
                  data-testid="tl-memory-count"
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums"
                  style={{ backgroundColor: 'var(--tl-accent-soft)', color: 'var(--tl-accent)' }}
                >
                  {archive.memories.length}{' '}
                  {archive.memories.length === 1 ? 'memory' : 'memories'}
                </span>
              </div>
              <p className="hidden sm:block text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                Personal Digital Heritage &amp; Unified Life-Timeline Archive
              </p>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav
            className="flex items-center gap-1 rounded-xl border p-1"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-card)' }}
            aria-label="Primary Timelinize navigation"
          >
            <button
              type="button"
              data-testid="tl-nav-timeline"
              onClick={() => setActiveTab('timeline')}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer"
              style={
                activeTab === 'timeline'
                  ? { backgroundColor: 'var(--bg-card)', color: 'var(--tl-accent)' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <Clock3 className="h-3.5 w-3.5" />
              Timeline
            </button>

            <button
              type="button"
              data-testid="tl-nav-chapters"
              onClick={() => setActiveTab('chapters')}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer"
              style={
                activeTab === 'chapters'
                  ? { backgroundColor: 'var(--bg-card)', color: 'var(--tl-accent)' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <BookMarked className="h-3.5 w-3.5" />
              Chapters
            </button>

            <button
              type="button"
              data-testid="tl-nav-import"
              onClick={() => setActiveTab('import')}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer"
              style={
                activeTab === 'import'
                  ? { backgroundColor: 'var(--bg-card)', color: 'var(--tl-accent)' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <FolderInput className="h-3.5 w-3.5" />
              Import &amp; Export
            </button>
          </nav>

          {/* Utility Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingMemory(null);
                setModalOpen(true);
              }}
              className="tl-btn-secondary hidden md:inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Memory
            </button>

            <button
              type="button"
              data-testid="tl-open-ai-btn"
              onClick={() => openAiDrawer('memoir', null)}
              className="tl-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Life Archivist
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="tl-btn-secondary rounded-xl p-2 cursor-pointer"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {activeTab === 'timeline' && (
          <TimelineView
            memories={archive.memories}
            chapters={archive.chapters}
            filter={filter}
            onChangeFilter={setFilter}
            onOpenCreateModal={() => {
              setEditingMemory(null);
              setModalOpen(true);
            }}
            onInspectMemory={(mem) => {
              setEditingMemory(mem);
              setModalOpen(true);
            }}
            onToggleFavorite={handleToggleFavorite}
            onDeleteMemory={handleDeleteMemory}
          />
        )}

        {activeTab === 'chapters' && (
          <ChaptersView
            memories={archive.memories}
            chapters={archive.chapters}
            onInspectMemory={(mem) => {
              setEditingMemory(mem);
              setModalOpen(true);
            }}
            onCreateChapter={handleCreateChapter}
            onOpenMemoirForChapter={(chapterId) => openAiDrawer('memoir', chapterId)}
          />
        )}

        {activeTab === 'import' && (
          <ImportView
            archive={archive}
            onImportComplete={handleImportComplete}
            onResetStarterArchive={handleResetStarterArchive}
          />
        )}
      </main>

      {/* Inspect / Create Memory Modal */}
      <MemoryModal
        open={modalOpen}
        memory={editingMemory}
        chapters={archive.chapters}
        onClose={() => {
          setModalOpen(false);
          setEditingMemory(null);
        }}
        onSave={handleSaveMemory}
      />

      {/* On-Demand Strictly Local-Only Life Archivist Drawer */}
      <ArchivistDrawer
        open={aiDrawerOpen}
        initialTab={aiInitialTab}
        initialChapterId={aiTargetChapterId}
        memories={archive.memories}
        chapters={archive.chapters}
        abortNonce={abortNonce}
        onClose={() => setAiDrawerOpen(false)}
        onSaveMemory={(draft) => handleSaveMemory(draft)}
        streamTurnFn={streamTurnFn}
      />
    </div>
  );
};

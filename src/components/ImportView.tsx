import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  FileText,
  MapPinned,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { computeArchiveStats, formatArchiveDate } from '@/timeline/engine';
import {
  exportArchiveJson,
  exportArchiveMarkdown,
  mergeImportedMemories,
  parseImportPayload,
  SAMPLE_IMPORT_PAYLOADS,
  type ImportFormat,
} from '@/timeline/importers';
import {
  MEMORY_SOURCES,
  type LifeChapter,
  type MemoryItem,
  type TimelineArchiveState,
} from '@/timeline/types';

interface ImportViewProps {
  readonly archive: TimelineArchiveState;
  readonly onImportComplete: (
    nextMemories: readonly MemoryItem[],
    incomingChapters: readonly LifeChapter[],
  ) => void;
  readonly onResetStarterArchive: () => void;
}

const FORMAT_TABS: readonly {
  id: ImportFormat;
  label: string;
  ext: string;
  desc: string;
}[] = [
  { id: 'json', label: 'JSON Archive', ext: '.json', desc: 'Timelinize bundles or JSON memory arrays' },
  { id: 'csv', label: 'CSV Table', ext: '.csv', desc: 'Spreadsheets, email/SMS tables, journal exports' },
  { id: 'geojson', label: 'GeoJSON Tracks', ext: '.geojson', desc: 'Location History points, check-ins, and routes' },
  { id: 'markdown', label: 'Markdown Notes', ext: '.md', desc: 'Frontmatter journals or heading-based logs' },
];

function triggerBrowserDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const ImportView: React.FC<ImportViewProps> = ({
  archive,
  onImportComplete,
  onResetStarterArchive,
}) => {
  const [format, setFormat] = useState<ImportFormat>('json');
  const [rawInput, setRawInput] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(
    () => computeArchiveStats(archive.memories, archive.chapters),
    [archive.memories, archive.chapters],
  );

  const livePreview = useMemo(() => {
    if (!rawInput.trim()) return null;
    try {
      const parsed = parseImportPayload(format, rawInput);
      const merged = mergeImportedMemories(archive.memories, parsed.memories);
      return { ok: true as const, parsed, merged };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Unable to parse input.',
      };
    }
  }, [archive.memories, format, rawInput]);

  const handleLoadSample = (targetFormat: ImportFormat = format) => {
    setFormat(targetFormat);
    setRawInput(SAMPLE_IMPORT_PAYLOADS[targetFormat]);
    setErrorMessage(null);
    setStatusMessage(null);
  };

  const handleFileUpload = async (file: File) => {
    const ext = file.name.toLowerCase();
    if (ext.endsWith('.csv')) setFormat('csv');
    else if (ext.endsWith('.geojson')) setFormat('geojson');
    else if (ext.endsWith('.md') || ext.endsWith('.markdown')) setFormat('markdown');
    else setFormat('json');

    const text = await file.text();
    setRawInput(text);
    setErrorMessage(null);
    setStatusMessage(`Loaded "${file.name}" (${text.length.toLocaleString()} bytes) for preview.`);
  };

  const handleCommitImport = () => {
    if (!rawInput.trim()) return;
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const parsed = parseImportPayload(format, rawInput);
      const merged = mergeImportedMemories(archive.memories, parsed.memories);
      onImportComplete(merged.merged, parsed.chapters);
      setStatusMessage(
        `Imported ${merged.addedCount} new ${merged.addedCount === 1 ? 'memory' : 'memories'} into your local archive${merged.skippedDuplicates > 0 ? ` (${merged.skippedDuplicates} duplicates skipped automatically)` : ''}.`,
      );
      setRawInput('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Import failed.');
    }
  };

  const handleExportJson = () => {
    const json = exportArchiveJson(archive);
    const today = new Date().toISOString().slice(0, 10);
    triggerBrowserDownload(`timelinize-archive-${today}.json`, json, 'application/json');
    setStatusMessage(
      `Exported full portable JSON archive (${archive.memories.length} memories, ${archive.chapters.length} chapters).`,
    );
  };

  const handleExportMarkdown = () => {
    const md = exportArchiveMarkdown(archive);
    const today = new Date().toISOString().slice(0, 10);
    triggerBrowserDownload(`timelinize-chronicle-${today}.md`, md, 'text/markdown;charset=utf-8');
    setStatusMessage(
      `Exported chronological Markdown chronicle (${archive.memories.length} memories).`,
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Left 2 Columns: Multi-Format Takeout Importer */}
      <section className="lg:col-span-2 tl-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold tracking-tight">
              Data Sources &amp; Takeout Importer
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Import JSON, CSV, GeoJSON, or Markdown directly into your local device archive.
              Duplicate items are skipped automatically on repeat imports.
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleLoadSample(format)}
            className="tl-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Load Sample {format.toUpperCase()}
          </button>
        </div>

        {/* Format Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {FORMAT_TABS.map((tab) => {
            const active = format === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFormat(tab.id);
                  setErrorMessage(null);
                }}
                className="rounded-xl border p-2.5 text-left transition-colors cursor-pointer"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--tl-accent-soft)',
                        borderColor: 'var(--tl-accent)',
                        color: 'var(--tl-accent)',
                      }
                    : {
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-card)',
                        color: 'var(--text-secondary)',
                      }
                }
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  {tab.id === 'json' && <FileJson className="h-3.5 w-3.5" />}
                  {tab.id === 'csv' && <FileSpreadsheet className="h-3.5 w-3.5" />}
                  {tab.id === 'geojson' && <MapPinned className="h-3.5 w-3.5" />}
                  {tab.id === 'markdown' && <FileText className="h-3.5 w-3.5" />}
                  {tab.label}
                </div>
                <div className="text-[10px] mt-0.5 opacity-80">{tab.ext}</div>
              </button>
            );
          })}
        </div>

        {/* File Picker Strip */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3"
          style={{ borderColor: 'var(--border-input)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Select a local <code>.json</code>, <code>.csv</code>, <code>.geojson</code>, or{' '}
            <code>.md</code> takeout file — parsed 100% locally in your browser.
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.csv,.geojson,.md,.markdown,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFileUpload(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="tl-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Choose Local File
          </button>
        </div>

        {/* Raw Paste Input */}
        <div className="space-y-1.5">
          <label htmlFor="tl-import-textarea" className="text-xs font-bold">
            Paste {format.toUpperCase()} Takeout Payload
          </label>
          <textarea
            id="tl-import-textarea"
            rows={8}
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value);
              setErrorMessage(null);
            }}
            placeholder={`Paste ${format.toUpperCase()} memories here or click "Load Sample ${format.toUpperCase()}" above...`}
            className="tl-input w-full rounded-xl p-3 font-mono text-xs leading-relaxed"
          />
        </div>

        {/* Live Preview */}
        {livePreview && (
          <div
            className="rounded-xl border p-3.5 space-y-2 text-xs"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: livePreview.ok ? 'var(--tl-emerald)' : 'var(--tl-rose)',
            }}
          >
            {livePreview.ok ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold" style={{ color: 'var(--tl-emerald)' }}>
                  <span>
                    Ready to import {livePreview.merged.addedCount} new{' '}
                    {livePreview.merged.addedCount === 1 ? 'memory' : 'memories'}
                    {livePreview.merged.skippedDuplicates > 0
                      ? ` (${livePreview.merged.skippedDuplicates} duplicates will be skipped)`
                      : ''}
                  </span>
                  <span className="tabular-nums">
                    {livePreview.parsed.memories.length} parsed
                  </span>
                </div>
                <ul className="space-y-1">
                  {livePreview.parsed.memories.slice(0, 4).map((mem) => (
                    <li
                      key={mem.id}
                      className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5"
                      style={{ backgroundColor: 'var(--bg-card)' }}
                    >
                      <span className="font-semibold truncate">{mem.title}</span>
                      <span className="shrink-0 tabular-nums text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {formatArchiveDate(mem.occurredAt)} · {mem.source}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--tl-rose)' }}>
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{livePreview.error}</span>
              </div>
            )}
          </div>
        )}

        {errorMessage && (
          <div
            className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--tl-rose-soft)',
              borderColor: 'var(--tl-rose)',
              color: 'var(--tl-rose)',
            }}
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {statusMessage && (
          <div
            className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--tl-emerald-soft)',
              borderColor: 'var(--tl-emerald)',
              color: 'var(--tl-emerald)',
            }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={!rawInput.trim() || !livePreview?.ok}
            onClick={handleCommitImport}
            className="tl-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Import Into Local Archive
          </button>
        </div>
      </section>

      {/* Right Column: Portable Backup Export & Source Breakdown */}
      <div className="space-y-5">
        <section className="tl-card rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4" style={{ color: 'var(--tl-accent)' }} />
            <h2 className="text-sm font-extrabold">Portable Archive Export</h2>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            You own your life timeline forever. Export your complete archive in open,
            human-readable formats with zero lock-in.
          </p>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="tl-btn-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer"
            >
              <FileJson className="h-4 w-4" />
              Export Full JSON Archive ({archive.memories.length})
            </button>

            <button
              type="button"
              onClick={handleExportMarkdown}
              className="tl-btn-secondary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer"
            >
              <FileText className="h-4 w-4" />
              Export Markdown Chronicle
            </button>
          </div>
        </section>

        <section className="tl-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4" style={{ color: 'var(--tl-accent)' }} />
            <h2 className="text-sm font-extrabold">Connected Local Sources</h2>
          </div>
          <ul className="space-y-2 text-xs">
            {MEMORY_SOURCES.map((src) => {
              const count = stats.bySource[src] ?? 0;
              const pct =
                stats.totalMemories > 0 ? Math.round((count / stats.totalMemories) * 100) : 0;
              return (
                <li key={src} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{src}</span>
                    <span className="tabular-nums font-bold" style={{ color: 'var(--text-muted)' }}>
                      {count}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: 'var(--tl-accent)' }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="pt-3 border-t" style={{ borderColor: 'var(--border-card)' }}>
            {confirmReset ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--tl-rose)' }}>
                  Restore 16 starter items?
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="tl-btn-secondary rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetStarterArchive();
                      setConfirmReset(false);
                      setStatusMessage('Restored the 16-item starter life archive.');
                    }}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--tl-rose)' }}
                  >
                    Confirm
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="tl-btn-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Starter Archive
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

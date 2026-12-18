import type { NimiLocalAppTextMessage } from '@nimiplatform/sdk/app';
import {
  normalizeCategory,
  normalizeSource,
  type LifeChapter,
  type MemoryCategory,
  type MemoryItem,
  type MemorySource,
} from '@/timeline/types';
import { extractUtcDateParts } from '@/timeline/engine';

export interface ParsedMemoirReflection {
  readonly title: string;
  readonly narrative: string;
  readonly highlights: readonly string[];
  readonly people: readonly string[];
  readonly places: readonly string[];
  readonly tags: readonly string[];
}

export interface StructuredMemoryDraft {
  readonly title: string;
  readonly occurredAt: string;
  readonly category: MemoryCategory;
  readonly source: MemorySource;
  readonly placeName: string;
  readonly placeRegion: string;
  readonly people: readonly string[];
  readonly tags: readonly string[];
  readonly summary: string;
  readonly chapterId?: string;
}

export const SAMPLE_RAW_MEMORY_NOTE =
  'Yesterday evening (Nov 14, 2025) Maya and I walked across the Hawthorne Bridge in Portland after the rain stopped. Stopped at Powell’s to pick up an architecture monograph, then met Kenji on a video call to plan next spring’s Hokkaido train trip.';

function stripJsonFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced) return fenced[1].trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    return trimmed.slice(start, end + 1);
  }
  return trimmed;
}

function toStringList(value: unknown, limit = 10): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => String(v ?? '').trim())
    .filter(Boolean)
    .slice(0, limit);
}

/**
 * Builds grounded prompts for the strictly on-device Chapter Memoir & Year-in-Review generator.
 */
export function buildChapterMemoirMessages(
  scopeLabel: string,
  memories: readonly MemoryItem[],
  focusNote = '',
): NimiLocalAppTextMessage[] {
  const digest = memories.slice(0, 24).map((m) => {
    const dateOnly = extractUtcDateParts(m.occurredAt).dateOnly;
    const placeStr = m.place?.name ? ` @ ${m.place.name}` : '';
    const peopleStr = m.people.length > 0 ? ` [People: ${m.people.join(', ')}]` : '';
    return `- ${dateOnly} | ${m.category} | ${m.title}${placeStr}${peopleStr}: ${m.summary}`;
  });

  const systemPrompt = [
    'You are the Timelinize On-Device Life Archivist, running privately on the user’s local machine.',
    'Compose a warm, thoughtful, grounded personal memoir or Year-in-Review reflection based ONLY on the provided timeline memories.',
    'Never invent people, places, or events that are not present in the archive excerpt.',
    'Return strict JSON with keys:',
    '  "title": string (concise archival reflection title),',
    '  "narrative": string (2-3 cohesive paragraphs in reflective first-person voice),',
    '  "highlights": string[] (3-5 concise bullet highlights grounded in specific memories),',
    '  "people": string[] (key people mentioned),',
    '  "places": string[] (key places mentioned),',
    '  "tags": string[] (3-6 lowercase thematic tags).',
  ].join('\n');

  const userPrompt = [
    `Archive Scope: ${scopeLabel}`,
    focusNote.trim() ? `Reflection Angle: ${focusNote.trim()}` : 'Reflection Angle: Heirloom digital-heritage memoir capturing turning points, places, and connections.',
    '',
    `Memories (${memories.length} items):`,
    ...digest,
  ].join('\n');

  return [
    { role: 'system', text: systemPrompt },
    { role: 'user', text: userPrompt },
  ];
}

/**
 * Parses an AI memoir response (strict JSON or graceful Markdown/plain-text fallback).
 */
export function parseMemoirReflectionResponse(
  rawText: string,
  fallbackTitle: string,
  sourceMemories: readonly MemoryItem[] = [],
): ParsedMemoirReflection {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      title: fallbackTitle,
      narrative: '',
      highlights: [],
      people: [],
      places: [],
      tags: ['memoir', 'reflection'],
    };
  }

  const candidateJson = stripJsonFence(trimmed);
  try {
    const parsed = JSON.parse(candidateJson) as Record<string, unknown>;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const title =
        typeof parsed.title === 'string' && parsed.title.trim()
          ? parsed.title.trim()
          : fallbackTitle;
      const narrative =
        typeof parsed.narrative === 'string' && parsed.narrative.trim()
          ? parsed.narrative.trim()
          : typeof parsed.essay === 'string' && parsed.essay.trim()
            ? parsed.essay.trim()
            : '';
      const highlights = toStringList(parsed.highlights, 6);
      const people = toStringList(parsed.people, 10);
      const places = toStringList(parsed.places, 10);
      const tags = toStringList(parsed.tags, 8);
      if (narrative || highlights.length > 0) {
        return {
          title,
          narrative,
          highlights,
          people,
          places,
          tags: tags.length > 0 ? tags : ['memoir', 'reflection'],
        };
      }
    }
  } catch {
    // Fall back to Markdown / plain-text extraction below.
  }

  // Fallback parser for plain Markdown prose
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim());
  let title = fallbackTitle;
  const highlights: string[] = [];
  const paragraphs: string[] = [];

  for (const line of lines) {
    if (!line) continue;
    if (/^#{1,3}\s+/.test(line) && title === fallbackTitle) {
      title = line.replace(/^#{1,3}\s+/, '').trim();
    } else if (/^[-*•]\s+/.test(line)) {
      highlights.push(line.replace(/^[-*•]\s+/, '').trim());
    } else {
      paragraphs.push(line);
    }
  }

  const fallbackPeople = [...new Set(sourceMemories.flatMap((m) => m.people))].slice(0, 6);
  const fallbackPlaces = [
    ...new Set(sourceMemories.map((m) => m.place?.name).filter((v): v is string => Boolean(v))),
  ].slice(0, 6);

  return {
    title,
    narrative: paragraphs.join('\n\n') || trimmed,
    highlights: highlights.slice(0, 6),
    people: fallbackPeople,
    places: fallbackPlaces,
    tags: ['memoir', 'reflection', 'on-device'],
  };
}

/**
 * Builds prompts for the Quick Memory Structurer: turns a raw note into a dated, tagged MemoryItem draft.
 */
export function buildMemoryStructurerMessages(
  rawNote: string,
  chapters: readonly LifeChapter[],
): NimiLocalAppTextMessage[] {
  const chapterCatalog = chapters.map((c) => `${c.id}: ${c.title} (${c.startDate} to ${c.endDate})`);

  const systemPrompt = [
    'You are the Timelinize On-Device Quick Memory Structurer.',
    'Extract structured personal archive fields from the user’s raw memory note.',
    'Return ONLY valid JSON with keys:',
    '  "title": string (concise evocative headline, max 80 chars),',
    '  "occurredAt": string (ISO-8601 date YYYY-MM-DD or YYYY-MM-DDTHH:MM:SSZ inferred from the note, or today if unspecified),',
    '  "category": one of "milestones" | "photos-places" | "messages-letters" | "journals" | "health-travel" | "saved-media",',
    '  "source": one of "Local Photos" | "Email Archive" | "Messages" | "Location History" | "Journal" | "Takeout Import",',
    '  "placeName": string (city/landmark name or ""),',
    '  "placeRegion": string (state/country or ""),',
    '  "people": string[] (names mentioned),',
    '  "tags": string[] (3-6 lowercase slug tags),',
    '  "chapterId": string (matching chapter id from list if clearly applicable, else ""),',
    '  "summary": string (polished 1-3 sentence archival narrative faithful to the note).',
  ].join('\n');

  const userPrompt = [
    'Available Life Chapters:',
    ...chapterCatalog,
    '',
    'Raw Memory Note:',
    rawNote.trim(),
  ].join('\n');

  return [
    { role: 'system', text: systemPrompt },
    { role: 'user', text: userPrompt },
  ];
}

/**
 * Parses and validates the JSON response from the Quick Memory Structurer.
 */
export function parseStructuredMemoryResponse(
  rawText: string,
  fallbackRawNote: string,
  validChapterIds: ReadonlySet<string> = new Set(),
): StructuredMemoryDraft | null {
  const candidate = stripJsonFence(rawText);
  if (!candidate) return null;

  try {
    const parsed = JSON.parse(candidate) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

    const title =
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title.trim().slice(0, 110)
        : fallbackRawNote.trim().slice(0, 68) || 'Captured Memory';

    let occurredAt = new Date().toISOString();
    if (typeof parsed.occurredAt === 'string' && parsed.occurredAt.trim()) {
      const rawDate = parsed.occurredAt.trim();
      const isoCandidate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? `${rawDate}T12:00:00Z` : rawDate;
      const ts = Date.parse(isoCandidate);
      if (!Number.isNaN(ts)) {
        occurredAt = new Date(ts).toISOString();
      }
    }

    const summary =
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : fallbackRawNote.trim();

    const chapterCandidate =
      typeof parsed.chapterId === 'string' ? parsed.chapterId.trim() : '';

    return {
      title,
      occurredAt,
      category: normalizeCategory(typeof parsed.category === 'string' ? parsed.category : 'journals'),
      source: normalizeSource(typeof parsed.source === 'string' ? parsed.source : 'Journal'),
      placeName: typeof parsed.placeName === 'string' ? parsed.placeName.trim() : '',
      placeRegion: typeof parsed.placeRegion === 'string' ? parsed.placeRegion.trim() : '',
      people: toStringList(parsed.people, 12),
      tags: toStringList(parsed.tags, 8).map((t) => t.toLowerCase().replace(/\s+/g, '-')),
      summary,
      chapterId:
        chapterCandidate && (validChapterIds.size === 0 || validChapterIds.has(chapterCandidate))
          ? chapterCandidate
          : undefined,
    };
  } catch {
    return null;
  }
}

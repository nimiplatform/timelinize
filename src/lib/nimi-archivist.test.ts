import { describe, expect, it, vi } from 'vitest';
import { SLOT_ARCHIVIST, streamArchivistTurn } from './nimi-adapter';
import {
  buildChapterMemoirMessages,
  buildMemoryStructurerMessages,
  parseMemoirReflectionResponse,
  parseStructuredMemoryResponse,
  SAMPLE_RAW_MEMORY_NOTE,
} from './nimi-archivist';
import { STARTER_CHAPTERS, STARTER_MEMORIES } from '@/timeline/seed';

const localAIConfig = {
  get: vi.fn().mockResolvedValue({
    revision: '1',
    effectiveSelections: [
      { capabilityContract: 'text.generate', state: 'ready', resource: { oneofKind: 'local' } },
    ],
  }),
};

describe('Life Archivist AI Helpers & Adapter', () => {
  it('builds grounded chapter memoir messages and parses strict JSON reflections', () => {
    const kyotoMemories = STARTER_MEMORIES.filter((m) => m.chapterId === 'ch-kyoto-exchange');
    const messages = buildChapterMemoirMessages('Chapter: University & Kyoto Exchange', kyotoMemories);

    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe('system');
    expect(messages[1].text).toContain('Kyoto University Exchange Acceptance Letter');

    const rawJson = [
      '```json',
      JSON.stringify({
        title: 'Lanterns, Cedar, and Beginnings in Kyoto',
        narrative:
          'From opening the fellowship offer in Seattle to watching petals drift along the Philosopher’s Path, these two years reshaped how I look at craft and quiet focus.',
        highlights: [
          'Received the Kyoto fellowship offer on March 18, 2021',
          'Dawn 14 km runs through Arashiyama with Kenji',
        ],
        people: ['Kenji Sato', 'Hana Mori'],
        places: ['Arashiyama, Kyoto', 'Philosopher’s Path, Kyoto'],
        tags: ['kyoto', 'coming-of-age', 'architecture'],
      }),
      '```',
    ].join('\n');

    const parsed = parseMemoirReflectionResponse(rawJson, 'Fallback', kyotoMemories);
    expect(parsed.title).toBe('Lanterns, Cedar, and Beginnings in Kyoto');
    expect(parsed.highlights).toHaveLength(2);
    expect(parsed.people).toEqual(['Kenji Sato', 'Hana Mori']);
    expect(parsed.places).toContain('Arashiyama, Kyoto');
  });

  it('gracefully parses plain Markdown prose reflections when model omits JSON', () => {
    const rawMarkdown = [
      '## Pacific Fog and Quiet Renewal',
      'Driving Highway 1 gave space to breathe after sixteen intense startup months.',
      '- Morning fog lifting over Bixby Creek Bridge',
      '- Sending a cypress postcard to Grandma Evelyn from Carmel',
    ].join('\n');

    const parsed = parseMemoirReflectionResponse(
      rawMarkdown,
      'Coastal Fallback',
      STARTER_MEMORIES.filter((m) => m.chapterId === 'ch-coastal-road-trip'),
    );

    expect(parsed.title).toBe('Pacific Fog and Quiet Renewal');
    expect(parsed.narrative).toContain('Driving Highway 1');
    expect(parsed.highlights).toHaveLength(2);
    expect(parsed.places.length).toBeGreaterThan(0);
  });

  it('parses Quick Memory Structurer JSON and validates chapter IDs safely', () => {
    const messages = buildMemoryStructurerMessages(SAMPLE_RAW_MEMORY_NOTE, STARTER_CHAPTERS);
    expect(messages[1].text).toContain('ch-home-archive');

    const response = JSON.stringify({
      title: 'Hawthorne Bridge Walk & Hokkaido Planning Call',
      occurredAt: '2025-11-14',
      category: 'photos-places',
      source: 'Journal',
      placeName: 'Hawthorne Bridge, Portland',
      placeRegion: 'Oregon',
      people: ['Maya Lin', 'Kenji Sato'],
      tags: ['Portland Walk', 'Hokkaido Planning'],
      chapterId: 'ch-home-archive',
      summary: 'Walked across Hawthorne Bridge after the rain and planned a spring Hokkaido train trip with Kenji.',
    });

    const draft = parseStructuredMemoryResponse(
      response,
      SAMPLE_RAW_MEMORY_NOTE,
      new Set(STARTER_CHAPTERS.map((c) => c.id)),
    );

    expect(draft).not.toBeNull();
    expect(draft!.title).toBe('Hawthorne Bridge Walk & Hokkaido Planning Call');
    expect(draft!.occurredAt.startsWith('2025-11-14')).toBe(true);
    expect(draft!.chapterId).toBe('ch-home-archive');
    expect(draft!.tags).toEqual(['portland-walk', 'hokkaido-planning']);
  });

  it('requires fresh cloud consent and binds each confirmed request to its revision', async () => {
    const controller = new AbortController();
    const selection = {
      state: 'ready',
      capabilityContract: 'text.generate',
      resource: {
        oneofKind: 'cloud',
        cloud: {
          connector: { provider: 'provider-a', label: 'My endpoint' },
          target: { target: { modelId: 'model-a' } },
        },
      },
    };
    const get = vi.fn().mockResolvedValue({
      revision: '3',
      effectiveSelections: [selection],
    });
    const streamTurn = vi.fn().mockResolvedValue({
      cancel: vi.fn(),
      async *[Symbol.asyncIterator]() { yield { type: 'completed' }; },
    });
    const runtime = {
      ok: true,
      scope: {
        signal: controller.signal,
        client: { aiConfig: { get }, ai: { text: { streamTurn } } },
      },
    };
    const requireRuntimeFn = vi.fn().mockResolvedValue(runtime);
    const run = () => streamArchivistTurn({
      mode: 'structurer',
      feature: 'Test',
      messages: [{ role: 'user', text: 'A private note' }],
      onDelta: vi.fn(),
      requireRuntimeFn,
    });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    try {
      get.mockResolvedValueOnce({
        revision: '2',
        effectiveSelections: [{ ...selection, state: 'blocked' }],
      });
      expect((await run()).status).toBe('failed');
      expect(confirm).not.toHaveBeenCalled();
      expect((await run()).status).toBe('canceled');
      expect(streamTurn).not.toHaveBeenCalled();
      expect(confirm).toHaveBeenCalledWith(expect.stringContaining('chapter IDs'));
      expect(confirm).toHaveBeenCalledWith(expect.stringContaining('provider-a (My endpoint) · model-a'));
      expect((await run()).status).toBe('completed');
      expect(confirm).toHaveBeenCalledTimes(2);
      expect(get).toHaveBeenCalledWith({ slotId: 'archivist' });
      expect(streamTurn.mock.calls[0][0].selection).toEqual({
        slotId: 'archivist',
        expectedRevision: '3',
      });
      expect(streamTurn.mock.calls[0][0].routePolicy).toBeUndefined();

      get.mockImplementationOnce(async () => {
        controller.abort();
        return { revision: '4', effectiveSelections: [selection] };
      });
      expect((await run()).status).toBe('canceled');
      expect(confirm).toHaveBeenCalledTimes(2);
      expect(streamTurn).toHaveBeenCalledTimes(1);
    } finally {
      confirm.mockRestore();
    }
  });

  it('streams through the declared archivist slot and handles connection-required cleanly', async () => {
    const requireDisconnected = vi.fn().mockResolvedValue({
      ok: false,
      reason: 'not-connected',
      reasonCode: 'NIMI_CONNECTION_REQUIRED',
      prompted: true,
    });

    const disconnected = await streamArchivistTurn({
      mode: 'memoir',
      feature: 'Memoir Test',
      messages: [{ role: 'user', text: 'Summarize 2024' }],
      onDelta: () => {},
      requireRuntimeFn: requireDisconnected,
    });
    expect(disconnected.status).toBe('connection-required');
    expect(requireDisconnected).toHaveBeenCalledWith(
      expect.objectContaining({ slotId: SLOT_ARCHIVIST, action: 'ai' }),
    );

    const controller = new AbortController();
    const cancelSpy = vi.fn().mockResolvedValue(undefined);
    const streamTurnSpy = vi.fn().mockResolvedValue({
      cancel: cancelSpy,
      async *[Symbol.asyncIterator]() {
        yield { type: 'delta', text: '{"title": "2024 Reflection", ' };
        yield { type: 'delta', text: '"narrative": "Great coastal journey."}' };
        yield { type: 'completed' };
      },
    });

    const deltas: string[] = [];
    const okResult = await streamArchivistTurn({
      mode: 'memoir',
      feature: 'Memoir Test',
      messages: [{ role: 'user', text: 'Summarize 2024' }],
      onDelta: (chunk) => deltas.push(chunk),
      requireRuntimeFn: vi.fn().mockResolvedValue({
        ok: true,
        scope: {
          signal: controller.signal,
          client: { aiConfig: localAIConfig, ai: { text: { streamTurn: streamTurnSpy } } },
        },
      }),
    });

    expect(okResult.status).toBe('completed');
    if (okResult.status === 'completed') {
      expect(okResult.text).toContain('2024 Reflection');
    }
    expect(deltas).toHaveLength(2);
    expect(streamTurnSpy).toHaveBeenCalledWith(
      expect.objectContaining({ selection: { slotId: 'archivist', expectedRevision: '1' }, routePolicy: 'local-only' }),
    );
  });
});

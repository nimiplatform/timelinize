import { describe, expect, it, vi } from 'vitest';
import type { NimiAppIntegrationProvider } from '@nimiplatform/sdk/app';
import {
  dispatchTimelinizeArchiveOperation,
  requestTimelinizeIntegrationRuntime,
  serveTimelinizeIntegrationScope,
  TIMELINIZE_ARCHIVE_INTEGRATION_ID,
  TIMELINIZE_ARCHIVE_OPERATIONS,
  TIMELINIZE_GET_STATS_OP,
  TIMELINIZE_LIST_MEMORIES_OP,
} from './nimi-integrations';
import { createStarterArchive } from '@/timeline/seed';

describe('Timelinize Cross-App Integration Provider', () => {
  it('declares archive.list_memories and archive.get_stats with retryPolicy none and supportsCancel false', () => {
    expect(TIMELINIZE_ARCHIVE_OPERATIONS).toHaveLength(2);
    for (const op of TIMELINIZE_ARCHIVE_OPERATIONS) {
      expect(op.retryPolicy).toBe('none');
      expect(op.supportsCancel).toBe(false);
      expect(op.effect).toBe('read');
    }
    expect(TIMELINIZE_ARCHIVE_OPERATIONS.map((o) => o.name)).toEqual([
      TIMELINIZE_LIST_MEMORIES_OP,
      TIMELINIZE_GET_STATS_OP,
    ]);
  });

  it('dispatches archive.list_memories with filters and archive.get_stats accurately', () => {
    const reader = { readArchive: () => createStarterArchive() };

    const listRes = dispatchTimelinizeArchiveOperation(
      reader,
      TIMELINIZE_LIST_MEMORIES_OP,
      JSON.stringify({ year: 2024, person: 'Maya Lin' }),
    ) as { totalArchive: number; totalMatched: number; memories: { title: string }[] };

    expect(listRes.totalArchive).toBe(16);
    expect(listRes.totalMatched).toBe(3);
    expect(listRes.memories.some((m) => m.title.includes('Bixby Creek Bridge'))).toBe(true);

    const statsRes = dispatchTimelinizeArchiveOperation(
      reader,
      TIMELINIZE_GET_STATS_OP,
      '{}',
    ) as { totalMemories: number; chaptersCount: number; yearSpan: { minYear: number; maxYear: number } };

    expect(statsRes.totalMemories).toBe(16);
    expect(statsRes.chaptersCount).toBe(4);
    expect(statsRes.yearSpan).toEqual({ minYear: 2021, maxYear: 2026 });

    expect(() =>
      dispatchTimelinizeArchiveOperation(reader, TIMELINIZE_LIST_MEMORIES_OP, '{bad json'),
    ).toThrow('TIMELINIZE_INVALID_INPUT');
    expect(() =>
      dispatchTimelinizeArchiveOperation(reader, 'archive.delete_all', '{}'),
    ).toThrow('TIMELINIZE_UNSUPPORTED_OPERATION');
  });

  it('registers, serves polled calls, completes them, and unregisters cleanly on abort', async () => {
    const reader = { readArchive: () => createStarterArchive() };
    const controller = new AbortController();
    let pollCount = 0;

    const completeProvider = vi.fn().mockImplementation(async () => {
      controller.abort();
    });
    const unregisterProvider = vi.fn().mockResolvedValue(undefined);
    const registerProvider = vi.fn().mockResolvedValue({
      targetRef: 'target-timelinize-1',
    });
    const pollProvider = vi.fn().mockImplementation(async () => {
      pollCount += 1;
      if (pollCount === 1) {
        return {
          calls: [
            {
              callId: 'call-1',
              targetRef: 'target-timelinize-1',
              operation: TIMELINIZE_GET_STATS_OP,
              inputJson: '{}',
            },
          ],
        };
      }
      return { calls: [] };
    });

    const provider: NimiAppIntegrationProvider = {
      registerProvider,
      unregisterProvider,
      pollProvider,
      completeProvider,
    };

    await serveTimelinizeIntegrationScope(provider, reader, controller.signal);

    expect(registerProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        integrationId: TIMELINIZE_ARCHIVE_INTEGRATION_ID,
      }),
    );
    expect(completeProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        callId: 'call-1',
        errorCode: '',
      }),
    );
    const completedPayload = JSON.parse(completeProvider.mock.calls[0][0].resultJson);
    expect(completedPayload.totalMemories).toBe(16);
    expect(unregisterProvider).toHaveBeenCalledWith({ targetRef: 'target-timelinize-1' });
  });

  it('omits action when requesting runtime for integration calls', async () => {
    const spy = vi.fn().mockResolvedValue({ ok: false, reason: 'not-connected' });
    await requestTimelinizeIntegrationRuntime({ requireRuntimeFn: spy, silent: true });

    expect(spy).toHaveBeenCalledTimes(1);
    const passedOpts = spy.mock.calls[0][0];
    expect(passedOpts).not.toHaveProperty('action');
    expect(passedOpts.silent).toBe(true);
  });
});

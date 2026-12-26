import {
  getNimiShell,
  isNimiConnectionRequiredResult,
  requireNimiRuntime,
  waitForNimiShell,
  type NimiRequireRuntimeOptions,
  type NimiRequireRuntimeResult,
  type NimiShellElement,
} from '@nimiplatform/app-shell';
import type {
  NimiLocalAppTextMessage,
  NimiLocalAppTextTurnEvent,
} from '@nimiplatform/sdk/app';

export const SLOT_ARCHIVIST = 'archivist';

export interface StreamArchivistOptions {
  readonly mode: 'memoir' | 'structurer';
  readonly feature: string;
  readonly messages: readonly NimiLocalAppTextMessage[];
  readonly signal?: AbortSignal;
  readonly temperature?: number;
  readonly maxTokens?: number;
  readonly onDelta: (chunk: string, fullText: string) => void;
  readonly requireRuntimeFn?: (
    options?: NimiRequireRuntimeOptions,
  ) => Promise<NimiRequireRuntimeResult>;
}

export type StreamArchivistResult =
  | { readonly status: 'completed'; readonly text: string }
  | { readonly status: 'canceled'; readonly text: string }
  | { readonly status: 'connection-required' }
  | { readonly status: 'failed'; readonly message: string; readonly text: string };

export async function streamArchivistTurn(
  options: StreamArchivistOptions,
): Promise<StreamArchivistResult> {
  const requireFn = options.requireRuntimeFn ?? requireNimiRuntime;
  const runtime = await requireFn({
    feature: options.feature,
    action: 'ai',
    slotId: SLOT_ARCHIVIST,
    signal: options.signal,
  });

  if (isNimiConnectionRequiredResult(runtime) || !runtime.ok) {
    return { status: 'connection-required' };
  }

  const { scope } = runtime;
  const aborted = () => options.signal?.aborted || scope.signal.aborted;
  if (aborted()) return { status: 'canceled', text: '' };

  let fullText = '';
  let cancelStream: (() => void) | undefined;
  try {
    const { revision, effectiveSelections } = await scope.client.aiConfig.get({ slotId: SLOT_ARCHIVIST });
    if (aborted()) return { status: 'canceled', text: '' };

    const selection = effectiveSelections.find((item) => item.capabilityContract === 'text.generate');
    const resource = selection?.resource;
    const unavailable = 'Choose a ready text model in Nimi Center.';
    if (
      !revision ||
      selection?.state !== 'ready' ||
      (resource?.oneofKind !== 'local' && resource?.oneofKind !== 'cloud')
    ) {
      return { status: 'failed', message: unavailable, text: '' };
    }
    if (resource.oneofKind === 'cloud') {
      const { provider, label } = resource.cloud.connector;
      const { modelId } = resource.cloud.target.target;
      const data = options.mode === 'structurer'
        ? 'your pasted note and the list of chapter IDs, titles and date ranges'
        : 'the selected year or chapter, up to 24 memory titles, dates, categories, places, names and summaries, and any focus note';
      const question = `Send ${data} to this cloud model?\n${provider} (${label}) · ${modelId}`;
      if (!window.confirm(question) || aborted()) return { status: 'canceled', text: '' };
    }

    const stream = await scope.client.ai.text.streamTurn({
      selection: { slotId: SLOT_ARCHIVIST, expectedRevision: revision },
      ...(resource.oneofKind === 'local' && { routePolicy: 'local-only' as const }),
      messages: options.messages,
      temperature: options.temperature ?? 0.5,
      maxTokens: options.maxTokens ?? 1100,
    });
    cancelStream = () => {
      void stream.cancel().catch(() => {});
    };
    if (aborted()) {
      cancelStream();
      return { status: 'canceled', text: '' };
    }
    options.signal?.addEventListener('abort', cancelStream, { once: true });
    scope.signal.addEventListener('abort', cancelStream, { once: true });

    for await (const event of stream as AsyncIterable<NimiLocalAppTextTurnEvent>) {
      if (aborted()) {
        return { status: 'canceled', text: fullText };
      }
      if (event.type === 'delta' && event.text) {
        fullText += event.text;
        options.onDelta(event.text, fullText);
      } else if (event.type === 'failed') {
        const hint = event.actionHint ? ` (${event.actionHint})` : '';
        return {
          status: 'failed',
          message: `${event.reasonCode || 'Archival synthesis failed'}${hint}`,
          text: fullText,
        };
      } else if (event.type === 'completed') {
        return { status: 'completed', text: fullText };
      }
    }

    return aborted()
      ? { status: 'canceled', text: fullText }
      : { status: 'completed', text: fullText };
  } catch (error) {
    if (aborted()) {
      return { status: 'canceled', text: fullText };
    }
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
      text: fullText,
    };
  } finally {
    if (cancelStream) {
      options.signal?.removeEventListener('abort', cancelStream);
      scope.signal.removeEventListener('abort', cancelStream);
    }
  }
}

export interface TimelinizeLifecycleCallbacks {
  /**
   * Invoked on scope loss (including transient disconnect) ONLY to abort in-flight AI work.
   * Local life-timeline archive items and drafts MUST NEVER be cleared on transient disconnect.
   */
  readonly onAbortInFlightWork: () => void;
  /**
   * Invoked ONLY on explicit sign-out or revocation (`retained === false`), never on transient disconnect.
   */
  readonly onAccountSessionCleared?: () => void;
}

/**
 * Passively attaches lifecycle listeners to the sibling `<nimi-shell>`.
 * Never calls `requireNimiRuntime` on startup, and NEVER clears local archive data on
 * transient `nimi:scope-change({ scope: null, retained: true })`.
 */
export function attachPassiveNimiLifecycle(
  callbacks: TimelinizeLifecycleCallbacks,
  options: { readonly shell?: NimiShellElement | null } = {},
): () => void {
  let disposed = false;
  let boundShell: NimiShellElement | null = null;

  const onScopeChange = (event: Event) => {
    const detail = (
      event as CustomEvent<{
        scope: unknown | null;
        retained?: boolean;
        reason?: string;
      }>
    ).detail;
    if (!detail || detail.scope === null) {
      callbacks.onAbortInFlightWork();
      if (
        detail?.retained === false &&
        (detail.reason === 'signed-out' || detail.reason === 'revoked')
      ) {
        callbacks.onAccountSessionCleared?.();
      }
    }
  };

  const onDisconnected = (event: Event) => {
    const detail = (
      event as CustomEvent<{ manual?: boolean; retained?: boolean }>
    ).detail;
    callbacks.onAbortInFlightWork();
    if (detail?.retained === false && detail?.manual === true) {
      callbacks.onAccountSessionCleared?.();
    }
  };

  const onRevoked = () => {
    callbacks.onAbortInFlightWork();
    callbacks.onAccountSessionCleared?.();
  };

  const bind = (shell: NimiShellElement) => {
    if (disposed || boundShell) return;
    boundShell = shell;
    shell.addEventListener('nimi:scope-change', onScopeChange);
    shell.addEventListener('nimi:disconnected', onDisconnected);
    shell.addEventListener('nimi:revoked', onRevoked);
  };

  const immediate = options.shell ?? getNimiShell();
  if (immediate) {
    bind(immediate);
  } else if (typeof document !== 'undefined') {
    void waitForNimiShell({ timeoutMs: 8000 })
      .then((shell) => bind(shell))
      .catch(() => {
        // Standalone test or offline environment without shell upgrade.
      });
  }

  return () => {
    disposed = true;
    if (boundShell) {
      boundShell.removeEventListener('nimi:scope-change', onScopeChange);
      boundShell.removeEventListener('nimi:disconnected', onDisconnected);
      boundShell.removeEventListener('nimi:revoked', onRevoked);
      boundShell = null;
    }
  };
}

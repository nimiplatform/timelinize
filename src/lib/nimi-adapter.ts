import {
  getNimiShell,
  isNimiConnectionRequiredResult,
  isNimiSlotReady,
  requireNimiRuntime,
  waitForNimiShell,
  type NimiRequireRuntimeOptions,
  type NimiRequireRuntimeResult,
  type NimiShellElement,
  type NimiShellSlotState,
} from '@nimiplatform/app-shell';
import type {
  NimiLocalAppTextMessage,
  NimiLocalAppTextTurnEvent,
} from '@nimiplatform/sdk/app';

/**
 * Declared in nimi.app.yaml with `local_only: true` and `allowed_routes: [local]`
 * so personal life-timeline archives never leave the user's device for cloud inference.
 */
export const SLOT_ARCHIVIST = 'archivist';

const LOCAL_CONFIGURED_POSTURES = new Set(['local-configured']);

export function isArchivistSlotReady(
  slot: NimiShellSlotState | null | undefined,
): boolean {
  if (!slot) return false;
  if (isNimiSlotReady(slot)) return true;
  return LOCAL_CONFIGURED_POSTURES.has(slot.posture);
}

export interface StreamArchivistOptions {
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

/**
 * Streams an on-demand text generation turn strictly through the local-only `archivist` slot.
 * Never prompts on cold load; cancels cleanly on caller abort or `scope.signal` abort.
 */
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
  if (options.signal?.aborted || scope.signal.aborted) {
    return { status: 'canceled', text: '' };
  }

  let fullText = '';
  let aborted = false;

  const stream = await scope.client.ai.text.streamTurn({
    selection: { slotId: SLOT_ARCHIVIST },
    messages: options.messages,
    temperature: options.temperature ?? 0.5,
    maxTokens: options.maxTokens ?? 1100,
  });

  const cancelStream = () => {
    aborted = true;
    void stream.cancel().catch(() => {});
  };

  options.signal?.addEventListener('abort', cancelStream, { once: true });
  scope.signal.addEventListener('abort', cancelStream, { once: true });

  try {
    for await (const event of stream as AsyncIterable<NimiLocalAppTextTurnEvent>) {
      if (aborted || options.signal?.aborted || scope.signal.aborted) {
        return { status: 'canceled', text: fullText };
      }
      if (event.type === 'delta' && event.text) {
        fullText += event.text;
        options.onDelta(event.text, fullText);
      } else if (event.type === 'failed') {
        const hint = event.actionHint ? ` (${event.actionHint})` : '';
        return {
          status: 'failed',
          message: `${event.reasonCode || 'On-device archival synthesis failed'}${hint}`,
          text: fullText,
        };
      } else if (event.type === 'completed') {
        return { status: 'completed', text: fullText };
      }
    }

    return aborted
      ? { status: 'canceled', text: fullText }
      : { status: 'completed', text: fullText };
  } catch (error) {
    if (aborted || options.signal?.aborted || scope.signal.aborted) {
      return { status: 'canceled', text: fullText };
    }
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
      text: fullText,
    };
  } finally {
    options.signal?.removeEventListener('abort', cancelStream);
    scope.signal.removeEventListener('abort', cancelStream);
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

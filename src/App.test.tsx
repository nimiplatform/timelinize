import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from './App';
import { attachPassiveNimiLifecycle } from './lib/nimi-adapter';
import { TIMELINIZE_STORAGE_KEY } from './timeline/seed';
import type { NimiShellElement } from '@nimiplatform/app-shell';

describe('Timelinize App UI & Passive Lifecycle', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders 16 starter memories, interactive SVG histogram, and zero nimi-model-pill before opening AI drawer', () => {
    const { container } = render(<App />);

    expect(screen.getByTestId('tl-memory-count')).toHaveTextContent('16 memories');
    expect(screen.getByTestId('tl-histogram-svg')).toBeInTheDocument();
    expect(screen.getByTestId('tl-nav-timeline')).toBeInTheDocument();
    expect(screen.getByTestId('tl-nav-chapters')).toBeInTheDocument();
    expect(screen.getByTestId('tl-nav-import')).toBeInTheDocument();
    expect(container.querySelector('nimi-model-pill')).toBeNull();
  });

  it('navigates cleanly between Timeline, Chapters (On This Day), and Import & Export views', () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('tl-nav-chapters'));
    expect(screen.getByText('On This Day')).toBeInTheDocument();
    expect(screen.getByText('University & Kyoto Exchange')).toBeInTheDocument();
    expect(screen.getByText('Coastal Road Trip')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('tl-nav-import'));
    expect(screen.getByText(/Data Sources & Takeout Importer/i)).toBeInTheDocument();
    expect(screen.getByText(/Export Full JSON Archive/i)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('tl-nav-timeline'));
    expect(screen.getByTestId('tl-histogram-svg')).toBeInTheDocument();
  });

  it('opens On-Device Archivist drawer with archivist model pill, generates memoir, and saves it to timeline', async () => {
    const mockStream = vi.fn().mockImplementation(async ({ onDelta }) => {
      const json = JSON.stringify({
        title: 'Kyoto Lanterns & Early Roots — Memoir',
        narrative: 'Two luminous years of architecture sketches, rain-soaked runs, and lifelong friendship.',
        highlights: ['Accepted into Kyoto fellowship', 'Sakura dusk along Philosopher’s Path'],
        people: ['Kenji Sato', 'Hana Mori'],
        places: ['Arashiyama, Kyoto'],
        tags: ['kyoto', 'memoir'],
      });
      onDelta(json, json);
      return { status: 'completed', text: json };
    });

    const { container } = render(<App streamTurnFn={mockStream} />);

    fireEvent.click(screen.getByTestId('tl-open-ai-btn'));
    expect(screen.getByTestId('tl-ai-drawer')).toBeInTheDocument();

    const pill = container.querySelector('nimi-model-pill');
    expect(pill).not.toBeNull();
    expect(pill?.getAttribute('slot-id')).toBe('archivist');

    fireEvent.click(screen.getByTestId('tl-ai-memoir-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('tl-ai-output')).toHaveTextContent(
        'Kyoto Lanterns & Early Roots — Memoir',
      );
    });

    fireEvent.click(screen.getByTestId('tl-ai-save-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('tl-memory-count')).toHaveTextContent('17 memories');
    });

    const stored = JSON.parse(window.localStorage.getItem(TIMELINIZE_STORAGE_KEY) || '{}');
    expect(stored.memories).toHaveLength(17);
  });

  it('surfaces tl-ai-error cleanly when local on-device model connection is required', async () => {
    const mockStream = vi.fn().mockResolvedValue({ status: 'connection-required' });

    render(<App streamTurnFn={mockStream} />);
    fireEvent.click(screen.getByTestId('tl-open-ai-btn'));
    fireEvent.click(screen.getByTestId('tl-ai-memoir-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('tl-ai-error')).toHaveTextContent(/local_only/i);
    });
  });

  it('retains local timeline archive intact on transient nimi:scope-change disconnect while aborting in-flight AI work', () => {
    const fakeShell = document.createElement('div') as unknown as NimiShellElement;
    const onAbort = vi.fn();
    const onCleared = vi.fn();

    const detach = attachPassiveNimiLifecycle(
      {
        onAbortInFlightWork: onAbort,
        onAccountSessionCleared: onCleared,
      },
      { shell: fakeShell },
    );

    render(<App />);
    expect(screen.getByTestId('tl-memory-count')).toHaveTextContent('16 memories');

    // Simulate transient disconnect: scope: null, retained: true
    fakeShell.dispatchEvent(
      new CustomEvent('nimi:scope-change', {
        detail: { scope: null, retained: true, reason: 'transient-disconnect' },
      }),
    );

    expect(onAbort).toHaveBeenCalledTimes(1);
    expect(onCleared).not.toHaveBeenCalled();
    expect(screen.getByTestId('tl-memory-count')).toHaveTextContent('16 memories');

    // Simulate explicit sign-out: retained: false
    fakeShell.dispatchEvent(
      new CustomEvent('nimi:scope-change', {
        detail: { scope: null, retained: false, reason: 'signed-out' },
      }),
    );
    expect(onCleared).toHaveBeenCalledTimes(1);
    // Even after sign-out, personal local archive stays intact in localStorage!
    expect(screen.getByTestId('tl-memory-count')).toHaveTextContent('16 memories');

    detach();
  });
});

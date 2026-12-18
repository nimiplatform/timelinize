import React, { useMemo, useState } from 'react';
import { CalendarRange, RotateCcw } from 'lucide-react';
import { buildDensityHistogram } from '@/timeline/engine';
import {
  MEMORY_CATEGORIES,
  type DensityBucket,
  type HistogramGranularity,
  type MemoryItem,
} from '@/timeline/types';

interface DensityHistogramProps {
  readonly memories: readonly MemoryItem[];
  readonly selectedPeriod: string | null;
  readonly onSelectPeriod: (period: string | null) => void;
}

export const DensityHistogram: React.FC<DensityHistogramProps> = ({
  memories,
  selectedPeriod,
  onSelectPeriod,
}) => {
  const [granularity, setGranularity] = useState<HistogramGranularity>('year');
  const [hoveredBucket, setHoveredBucket] = useState<DensityBucket | null>(null);

  const histogram = useMemo(
    () => buildDensityHistogram(memories, granularity),
    [memories, granularity],
  );

  const svgWidth = 720;
  const svgHeight = 148;
  const padLeft = 18;
  const padRight = 18;
  const padTop = 22;
  const padBottom = 28;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  const bucketCount = Math.max(1, histogram.buckets.length);
  const slotWidth = plotWidth / bucketCount;
  const barGap = granularity === 'year' ? Math.min(18, slotWidth * 0.28) : Math.max(1.5, slotWidth * 0.22);
  const barWidth = Math.max(4, slotWidth - barGap);

  const activeBucket =
    hoveredBucket ??
    (selectedPeriod
      ? histogram.buckets.find((b) => b.key === selectedPeriod) ?? null
      : null);

  const handleGranularityChange = (next: HistogramGranularity) => {
    setGranularity(next);
    setHoveredBucket(null);
    if (selectedPeriod) {
      if (next === 'year' && selectedPeriod.length > 4) {
        onSelectPeriod(selectedPeriod.slice(0, 4));
      } else if (next === 'month' && selectedPeriod.length === 4) {
        onSelectPeriod(null);
      }
    }
  };

  return (
    <section
      className="tl-card rounded-2xl p-4 sm:p-5 space-y-3"
      aria-label="Timeline density histogram scrubber"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--tl-accent-soft)', color: 'var(--tl-accent)' }}
          >
            <CalendarRange className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold tracking-tight">
                Archive Density Scrubber
              </h2>
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
              >
                {histogram.minYear} – {histogram.maxYear}
              </span>
            </div>
            <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
              {activeBucket
                ? `${activeBucket.label}: ${activeBucket.count} ${activeBucket.count === 1 ? 'memory' : 'memories'}${selectedPeriod === activeBucket.key ? ' (filtered)' : ' — click bar to scrub'}`
                : `Click any ${granularity === 'year' ? 'year' : 'month'} bar to zoom straight into that period`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {selectedPeriod && (
            <button
              type="button"
              onClick={() => onSelectPeriod(null)}
              className="tl-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              All Years
            </button>
          )}
          <div
            className="inline-flex rounded-xl border p-0.5"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-card)' }}
            role="group"
            aria-label="Histogram granularity"
          >
            <button
              type="button"
              onClick={() => handleGranularityChange('year')}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer"
              style={
                granularity === 'year'
                  ? { backgroundColor: 'var(--bg-card)', color: 'var(--tl-accent)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              Years
            </button>
            <button
              type="button"
              onClick={() => handleGranularityChange('month')}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer"
              style={
                granularity === 'month'
                  ? { backgroundColor: 'var(--bg-card)', color: 'var(--tl-accent)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              Months
            </button>
          </div>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          data-testid="tl-histogram-svg"
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-36 min-w-[320px] select-none"
          role="img"
          aria-label={`Memory density histogram by ${granularity} from ${histogram.minYear} to ${histogram.maxYear}`}
        >
          <defs>
            <linearGradient id="tlBarGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4b90c6" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#044577" stopOpacity="0.92" />
            </linearGradient>
            <linearGradient id="tlBarActiveGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="1" />
              <stop offset="100%" stopColor="#b45309" stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal baseline and mid-line */}
          <line
            x1={padLeft}
            y1={padTop + plotHeight / 2}
            x2={svgWidth - padRight}
            y2={padTop + plotHeight / 2}
            stroke="var(--border-card)"
            strokeDasharray="3 4"
            strokeWidth="1"
          />
          <line
            x1={padLeft}
            y1={padTop + plotHeight}
            x2={svgWidth - padRight}
            y2={padTop + plotHeight}
            stroke="var(--border-input)"
            strokeWidth="1.2"
          />

          {histogram.buckets.map((bucket, idx) => {
            const x = padLeft + idx * slotWidth + barGap / 2;
            const totalHeight =
              bucket.count > 0
                ? Math.max(8, Math.round(bucket.normalizedHeight * (plotHeight - 6)))
                : 3;
            const y = padTop + plotHeight - totalHeight;
            const isSelected = selectedPeriod === bucket.key;
            const isHovered = hoveredBucket?.key === bucket.key;
            const showLabel =
              granularity === 'year' ||
              bucket.month === 1 ||
              idx === 0 ||
              idx === histogram.buckets.length - 1;

            // Compute stacked category segments inside each non-empty year bar
            let stackCursor = padTop + plotHeight;
            const segments =
              granularity === 'year' && bucket.count > 0 && !isSelected
                ? MEMORY_CATEGORIES.filter((cat) => bucket.byCategory[cat.id] > 0).map((cat) => {
                    const segH = Math.max(
                      2,
                      (bucket.byCategory[cat.id] / bucket.count) * totalHeight,
                    );
                    stackCursor -= segH;
                    return {
                      id: cat.id,
                      y: Math.max(y, stackCursor),
                      height: segH,
                      color: cat.colorVar,
                    };
                  })
                : [];

            return (
              <g
                key={bucket.key}
                role="button"
                tabIndex={0}
                aria-label={`${bucket.label}: ${bucket.count} ${bucket.count === 1 ? 'memory' : 'memories'}`}
                aria-pressed={isSelected}
                className="cursor-pointer focus:outline-none"
                onMouseEnter={() => setHoveredBucket(bucket)}
                onMouseLeave={() => setHoveredBucket(null)}
                onClick={() => onSelectPeriod(isSelected ? null : bucket.key)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectPeriod(isSelected ? null : bucket.key);
                  }
                }}
              >
                {/* Invisible full-column click target for easy scrubbing */}
                <rect
                  x={padLeft + idx * slotWidth}
                  y={padTop}
                  width={slotWidth}
                  height={plotHeight + padBottom}
                  fill="transparent"
                />

                {bucket.count === 0 ? (
                  <rect
                    x={x}
                    y={padTop + plotHeight - 3}
                    width={barWidth}
                    height={3}
                    rx={1.5}
                    fill="var(--border-card)"
                    opacity={isHovered ? 0.9 : 0.45}
                  />
                ) : segments.length > 0 ? (
                  <g opacity={selectedPeriod && !isSelected ? 0.45 : isHovered ? 1 : 0.92}>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={totalHeight}
                      rx={granularity === 'year' ? 6 : 2}
                      fill="url(#tlBarGradient)"
                    />
                    {segments.map((seg) => (
                      <rect
                        key={seg.id}
                        x={x + 2}
                        y={seg.y}
                        width={Math.max(2, barWidth - 4)}
                        height={Math.max(2, seg.height - 1)}
                        rx={2}
                        fill={seg.color}
                        opacity={0.88}
                      />
                    ))}
                  </g>
                ) : (
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={totalHeight}
                    rx={granularity === 'year' ? 6 : 2}
                    fill={isSelected ? 'url(#tlBarActiveGradient)' : 'url(#tlBarGradient)'}
                    opacity={selectedPeriod && !isSelected ? 0.4 : isHovered || isSelected ? 1 : 0.88}
                  />
                )}

                {granularity === 'year' && bucket.count > 0 && (
                  <text
                    x={x + barWidth / 2}
                    y={Math.max(13, y - 5)}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill={isSelected ? 'var(--tl-milestone)' : 'var(--text-secondary)'}
                  >
                    {bucket.count}
                  </text>
                )}

                {showLabel && (
                  <text
                    x={x + barWidth / 2}
                    y={svgHeight - 8}
                    textAnchor="middle"
                    fontSize={granularity === 'year' ? '11.5' : '9.5'}
                    fontWeight={isSelected ? '800' : '600'}
                    fill={isSelected ? 'var(--tl-accent)' : 'var(--text-muted)'}
                  >
                    {bucket.shortLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Category legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 border-t text-[11px]" style={{ borderColor: 'var(--border-card)', color: 'var(--text-muted)' }}>
        {MEMORY_CATEGORIES.map((cat) => (
          <span key={cat.id} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm inline-block"
              style={{ backgroundColor: cat.colorVar }}
            />
            {cat.label}
          </span>
        ))}
      </div>
    </section>
  );
};

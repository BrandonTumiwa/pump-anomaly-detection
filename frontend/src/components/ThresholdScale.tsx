import React from 'react';
import { PumpCalibration } from '../types/monitor';

interface ThresholdScaleProps {
  calibration: PumpCalibration;
  score: number;
  isAnomaly: boolean;
}

export const ThresholdScale: React.FC<ThresholdScaleProps> = ({
  calibration,
  score,
  isAnomaly,
}) => {
  const { id, threshold, scaleMin, scaleMax, ticks } = calibration;
  const span = scaleMax - scaleMin;

  const thresholdPct = ((threshold - scaleMin) / span) * 100;
  const scorePct = ((score - scaleMin) / span) * 100;

  const scoreAlignClass =
    scorePct < 14
      ? 'translate-x-0'
      : scorePct > 86
      ? '-translate-x-full'
      : '-translate-x-1/2';

  const thresholdAlignClass =
    thresholdPct < 16
      ? 'translate-x-0'
      : thresholdPct > 84
      ? '-translate-x-full'
      : '-translate-x-1/2';

  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-[#334155]">
          Score vs. threshold scale (Pump {id})
        </span>
        <span className="font-mono text-xs text-[#64748B] tabular-nums">
          Range {scaleMin.toPrecision(3)} – {scaleMax.toPrecision(3)}
        </span>
      </div>

      {/* Threshold header label row */}
      <div className="relative mb-1.5 h-5">
        <div
          style={{ left: `${thresholdPct}%` }}
          className={`absolute top-0 ${thresholdAlignClass} whitespace-nowrap font-mono text-[11px] font-medium text-[#334155] tabular-nums`}
        >
          Threshold {threshold.toPrecision(4)}
        </div>
      </div>

      {/* Linear horizontal calibration bar */}
      <div className="relative h-8 flex items-center">
        <div className="relative h-3 w-full overflow-hidden rounded-sm border border-[#CBD5E1] bg-white">
          {/* Normal region (<= threshold) */}
          <div
            style={{ width: `${thresholdPct}%` }}
            className="absolute inset-y-0 left-0 bg-[#DCFCE7]"
          />
          {/* Flagged region (> threshold) */}
          <div
            style={{ left: `${thresholdPct}%`, right: 0 }}
            className="absolute inset-y-0 bg-[#FEE2E2]"
          />
        </div>

        {/* Vertical threshold reference line */}
        <div
          style={{ left: `${thresholdPct}%` }}
          aria-hidden="true"
          className="pointer-events-none absolute top-0.5 bottom-0.5 w-[2px] -translate-x-1/2 bg-[#0F172A]"
        />

        {/* Score pin marker */}
        <div
          style={{ left: `${scorePct}%` }}
          aria-label={`Anomaly score marker at ${score.toPrecision(4)}`}
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
        >
          <div
            className={`h-5 w-5 rounded-full border-2 border-white shadow-sm ${
              isAnomaly ? 'bg-[#B91C1C]' : 'bg-[#15803D]'
            }`}
          />
        </div>
      </div>

      {/* Score pin callout row */}
      <div className="relative mt-1 h-5">
        <div
          style={{ left: `${scorePct}%` }}
          className={`absolute top-0 ${scoreAlignClass} whitespace-nowrap font-mono text-xs font-semibold tabular-nums ${
            isAnomaly ? 'text-[#B91C1C]' : 'text-[#15803D]'
          }`}
        >
          Score {score.toPrecision(4)}
        </div>
      </div>

      {/* Axis ticks */}
      <div className="mt-2.5 flex items-center justify-between border-t border-[#E2E8F0] pt-2 font-mono text-[11px] text-[#64748B] tabular-nums">
        {ticks.map((tick) => (
          <span key={tick}>{tick.toPrecision(3)}</span>
        ))}
      </div>

      {/* Scale legend & model comparability note */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs border border-[#86EFAC] bg-[#DCFCE7]" />
            <span>Normal zone</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs border border-[#FCA5A5] bg-[#FEE2E2]" />
            <span>Anomaly zone</span>
          </span>
        </div>
        <span className="text-[#64748B]">
          Scale applies to Pump {id} only
        </span>
      </div>
    </div>
  );
};

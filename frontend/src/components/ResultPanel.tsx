import React from 'react';
import {
  AlertTriangle,
  AudioWaveform,
  CheckCircle2,
  Loader2,
  SlidersHorizontal,
} from 'lucide-react';
import { InspectionResult, InspectionStatus, PumpId } from '../types/monitor';
import { ThresholdScale } from './ThresholdScale';

interface ResultPanelProps {
  selectedPump: PumpId;
  status: InspectionStatus;
  result: InspectionResult | null;
}

export const ResultPanel: React.FC<ResultPanelProps> = ({
  selectedPump,
  status,
  result,
}) => {

  return (
    <section
      aria-labelledby="result-panel-heading"
      aria-live="polite"
      className="flex flex-col justify-between rounded-xl border border-[#CBD5E1] bg-white p-6"
    >
      <div className="space-y-6">
        <div className="flex items-baseline justify-between border-b border-[#E2E8F0] pb-3.5">
          <h2 id="result-panel-heading" className="text-base font-semibold text-[#0F172A]">
            Inspection result
          </h2>
          {result?.isExample && (status === 'normal' || status === 'anomaly') ? (
            <span className="text-xs font-medium text-[#1D4ED8]">
              Example output
            </span>
          ) : (
            <span className="font-mono text-xs text-[#64748B] tabular-nums">
              Pump {selectedPump}
            </span>
          )}
        </div>

        {/* State 1: Initial / Empty */}
        {status === 'initial' && (
          <div className="flex flex-col justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-6 py-12 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569]">
              <AudioWaveform className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[#0F172A]">
              Waiting for pump recording
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#475569]">
              Select a pump ID and upload a 10-second 16 kHz mono WAV clip on the left. Once analyzed, this panel displays the prediction status, anomaly score, and decision threshold for Pump {selectedPump}.
            </p>
          </div>
        )}

        {/* State 2: File Ready */}
        {status === 'ready' && (
          <div className="flex flex-col justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-6 py-12 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]">
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[#0F172A]">
              Recording ready for inspection
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#475569]">
              You can listen to the audio preview first, then click{' '}
              <span className="font-semibold text-[#0F172A]">Analyze recording</span>{' '}
              to score this clip against Pump {selectedPump}&apos;s acoustic model.
            </p>
          </div>
        )}

        {/* State 3: Processing */}
        {status === 'processing' && (
          <div className="space-y-5">
            <div className="flex items-center gap-3.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-4">
              <Loader2
                className="h-5 w-5 shrink-0 animate-spin text-[#1D4ED8]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[#1E3A8A]">
                  Running acoustic inspection
                </p>
                <p className="mt-0.5 text-xs text-[#1D4ED8]">
                  Computing anomaly score using the Pump {selectedPump} model...
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="h-24 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="h-3 w-24 rounded bg-[#E2E8F0]" />
                <div className="mt-4 h-7 w-20 rounded bg-[#E2E8F0]" />
              </div>
              <div className="h-24 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="h-3 w-28 rounded bg-[#E2E8F0]" />
                <div className="mt-4 h-7 w-20 rounded bg-[#E2E8F0]" />
              </div>
            </div>

            <div className="h-32 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="h-3 w-48 rounded bg-[#E2E8F0]" />
              <div className="mt-6 h-3 w-full rounded bg-[#E2E8F0]" />
            </div>
          </div>
        )}

        {/* State 6: Invalid File Error */}
        {status === 'error' && (
          <div className="flex flex-col justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#0F172A]">
              Analysis unavailable
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#475569]">
              The selected file did not pass WAV format validation. Upload a valid 10-second, 16 kHz, mono, 16-bit PCM WAV recording to run the Pump {selectedPump} model.
            </p>
          </div>
        )}

        {/* States 4 & 5: Normal or Anomaly detected */}
        {(status === 'normal' || status === 'anomaly') && result && (
          <div className="space-y-5">
            {/* Prominent Prediction Banner (color + icon + explicit text label) */}
            {status === 'anomaly' ? (
              <div className="flex items-start gap-3.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4">
                <AlertTriangle
                  className="mt-0.5 h-6 w-6 shrink-0 text-[#B91C1C]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-xl font-bold tracking-tight text-[#991B1B]">
                      Anomaly detected
                    </h3>
                    <span className="font-mono text-xs font-medium text-[#991B1B] tabular-nums">
                      Pump {result.pumpId}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#7F1D1D]">
                    Acoustic pattern exceeds the Pump {result.pumpId} model&apos;s operating boundary.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3.5 rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] p-4">
                <CheckCircle2
                  className="mt-0.5 h-6 w-6 shrink-0 text-[#15803D]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-xl font-bold tracking-tight text-[#166534]">
                      Normal
                    </h3>
                    <span className="font-mono text-xs font-medium text-[#166534] tabular-nums">
                      Pump {result.pumpId}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#14532D]">
                    Acoustic pattern remains within the Pump {result.pumpId} model&apos;s normal boundary.
                  </p>
                </div>
              </div>
            )}

            {/* Score & Threshold Numeric Pair */}
            <div className="grid grid-cols-2 divide-x divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-white">
              <div className="p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-[#475569]">
                    Anomaly score
                  </span>
                  {result.isExample && (
                    <span className="text-[11px] font-medium text-[#64748B]">
                      Example
                    </span>
                  )}
                </div>
                <div
                  className={`mt-1.5 font-mono text-3xl font-semibold tracking-tight tabular-nums ${
                    status === 'anomaly' ? 'text-[#B91C1C]' : 'text-[#15803D]'
                  }`}
                >
                  {result.score.toPrecision(5)}
                </div>
              </div>

              <div className="p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-[#475569]">
                    Decision threshold
                  </span>
                  {result.isExample && (
                    <span className="text-[11px] font-medium text-[#64748B]">
                      Example
                    </span>
                  )}
                </div>
                <div className="mt-1.5 font-mono text-3xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
                  {result.threshold.toPrecision(5)}
                </div>
              </div>
            </div>

            {/* Linear Per-Pump Threshold Scale */}
            <ThresholdScale
              calibration={{
                id: result.pumpId,
                label: `Pump ${result.pumpId}`,
                threshold: result.threshold,
                scaleMin: result.scaleMin,
                scaleMax: result.scaleMax,
                ticks: Array.from({ length: 5 }, (_, i) =>
                  result.scaleMin + (i * (result.scaleMax - result.scaleMin)) / 4
                ),
              }}
              score={result.score}
              isAnomaly={status === 'anomaly'}
            />

            {/* Short Relationship Explanation */}
            <p className="text-xs leading-relaxed text-[#475569]">
              {status === 'anomaly' ? (
                <>
                  The anomaly score (
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {result.score.toPrecision(5)}
                  </span>
                  ) is above the Pump {result.pumpId} decision threshold (
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {result.threshold.toPrecision(5)}
                  </span>
                  ), so the model flags this clip as an anomaly.
                </>
              ) : (
                <>
                  The anomaly score (
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {result.score.toPrecision(5)}
                  </span>
                  ) is at or below the Pump {result.pumpId} decision threshold (
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {result.threshold.toPrecision(5)}
                  </span>
                  ), so the clip is classified as normal.
                </>
              )}{' '}
              This score is a unitless model output, not a confidence percentage, and scores from different pump IDs should not be compared directly.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};

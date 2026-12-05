import React, { useRef, useState } from 'react';
import { AlertCircle, FileAudio, Loader2, Upload } from 'lucide-react';
import { PUMP_IDS } from '../data/pumps';
import {
  AudioRecording,
  InspectionStatus,
  PumpId,
  ValidationError,
} from '../types/monitor';
import { WaveformPlayer } from './WaveformPlayer';

interface InputPanelProps {
  selectedPump: PumpId;
  status: InspectionStatus;
  recording: AudioRecording | null;
  validationError: ValidationError | null;
  onSelectPump: (id: PumpId) => void;
  onFileSelected: (file: File) => void;
  onClearFile: () => void;
  onAnalyze: () => void;
}

export const InputPanel: React.FC<InputPanelProps> = ({
  selectedPump,
  status,
  recording,
  validationError,
  onSelectPump,
  onFileSelected,
  onClearFile,
  onAnalyze,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const isProcessing = status === 'processing';
  const canAnalyze = recording !== null && !isProcessing && status !== 'error';

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || isProcessing) return;
    onFileSelected(files[0]);
  };

  return (
    <section
      aria-labelledby="input-panel-heading"
      className="flex flex-col justify-between rounded-xl border border-[#CBD5E1] bg-white p-6"
    >
      <div className="space-y-6">
        <div className="flex items-baseline justify-between border-b border-[#E2E8F0] pb-3.5">
          <h2 id="input-panel-heading" className="text-base font-semibold text-[#0F172A]">
            Input configuration
          </h2>
          <span className="font-mono text-xs text-[#64748B] tabular-nums">
            Model ID {selectedPump}
          </span>
        </div>

        {/* 1. Pump ID Selector */}
        <div>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <label className="text-sm font-semibold text-[#0F172A]">
              Pump ID
            </label>
            <span className="text-xs text-[#64748B]">
              Dedicated model per unit
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Select Pump ID"
            className="grid grid-cols-4 gap-2 rounded-lg bg-[#F1F5F9] p-1"
          >
            {PUMP_IDS.map((id) => {
              const active = selectedPump === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={isProcessing}
                  onClick={() => onSelectPump(id)}
                  className={`h-11 rounded-md font-mono text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] whitespace-nowrap ${
                    active
                      ? 'bg-[#1D4ED8] text-white shadow-xs'
                      : 'bg-transparent text-[#334155] hover:bg-white/80 hover:text-[#0F172A]'
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  {id}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. WAV Upload & Validation */}
        <div>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-[#0F172A]">
              Pump recording
            </span>
            <span className="font-mono text-xs text-[#64748B]">
              WAV · 16-bit PCM · Mono · 16 kHz · 10 s
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".wav,audio/wav,audio/x-wav"
            disabled={isProcessing}
            className="sr-only"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />

          {/* Error state box */}
          {status === 'error' && validationError ? (
            <div
              role="alert"
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-[#991B1B]">
                      Invalid recording file
                    </p>
                    {validationError.isExample && (
                      <span className="text-xs font-medium text-[#991B1B]">
                        Example error
                      </span>
                    )}
                  </div>
                  <p className="truncate font-mono text-xs text-[#7F1D1D]">
                    {validationError.fileName}
                  </p>
                  <p className="text-xs leading-relaxed text-[#991B1B]">
                    {validationError.reason}
                  </p>
                  <div className="space-y-0.5 border-t border-[#FECACA] pt-2 text-xs text-[#7F1D1D]">
                    <div>
                      <span className="font-medium">Expected:</span>{' '}
                      <span className="font-mono">{validationError.expected}</span>
                    </div>
                    <div>
                      <span className="font-medium">Received:</span>{' '}
                      <span className="font-mono">{validationError.received}</span>
                    </div>
                  </div>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-10 items-center justify-center rounded-md border border-[#FCA5A5] bg-white px-4 text-xs font-semibold text-[#991B1B] transition-colors hover:bg-[#FEF2F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] whitespace-nowrap"
                    >
                      Choose another WAV file
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : recording ? (
            /* Loaded valid WAV summary */
            <div className="rounded-lg border border-[#CBD5E1] bg-white p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#EFF6FF] text-[#1D4ED8]">
                    <FileAudio className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-mono text-sm font-medium text-[#0F172A]">
                      {recording.fileName}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[#475569] tabular-nums">
                      <span>{(recording.sampleRate / 1000).toFixed(0)} kHz</span>
                      <span aria-hidden="true">·</span>
                      <span>{recording.bitDepth}-bit PCM</span>
                      <span aria-hidden="true">·</span>
                      <span>Mono</span>
                      <span aria-hidden="true">·</span>
                      <span>{recording.durationSeconds.toFixed(1)} s</span>
                      {recording.isExample && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#1D4ED8]">
                            Example file
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-10 rounded-md border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={onClearFile}
                    className="h-10 rounded-md px-2.5 text-xs font-medium text-[#64748B] transition-colors hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Empty Dropzone */
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                if (!isProcessing) setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOver(false);
                handleFiles(e.dataTransfer.files);
              }}
              className={`flex w-full cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-6 py-8 text-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                isDragOver
                  ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                  : 'border-[#94A3B8] bg-[#F8FAFC] hover:border-[#1D4ED8] hover:bg-[#F1F5F9]'
              }`}
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155]">
                <Upload className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="text-sm font-semibold text-[#0F172A]">
                Drop a pump WAV recording here, or click to browse
              </span>
              <span className="mt-1 text-xs text-[#64748B]">
                Required format: PCM 16-bit, mono channel, 16 kHz, 10 seconds
              </span>
            </button>
          )}
        </div>

        {/* 3. Integrated Audio Preview + Waveform */}
        {recording && status !== 'error' && (
          <WaveformPlayer recording={recording} disabled={isProcessing} />
        )}
      </div>

      {/* 4. Primary Action CTA */}
      <div className="mt-6 border-t border-[#E2E8F0] pt-5">
        <button
          type="button"
          disabled={!canAnalyze}
          onClick={onAnalyze}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:bg-[#CBD5E1] disabled:text-[#64748B] whitespace-nowrap"
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Analyzing recording...</span>
            </>
          ) : (
            <span>Analyze recording</span>
          )}
        </button>
      </div>
    </section>
  );
};

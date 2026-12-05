import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2 } from 'lucide-react';
import { AudioRecording } from '../types/monitor';

interface WaveformPlayerProps {
  recording: AudioRecording;
  disabled?: boolean;
}

function formatClock(seconds: number): string {
  const clamped = Math.max(0, Math.round(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const WaveformPlayer: React.FC<WaveformPlayerProps> = ({
  recording,
  disabled = false,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(recording.durationSeconds || 10);
  const [showWaveform, setShowWaveform] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  // Reset playback state whenever a new recording loads
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(recording.durationSeconds || 10);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [recording.objectUrl, recording.durationSeconds]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || disabled) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const seekToRatio = (ratio: number) => {
    const audio = audioRef.current;
    const clampedRatio = Math.max(0, Math.min(1, ratio));
    const targetTime = clampedRatio * duration;
    setCurrentTime(targetTime);
    if (audio) {
      audio.currentTime = targetTime;
    }
  };

  const handlePointerSeek = (clientX: number) => {
    const el = trackRef.current;
    if (!el || disabled) return;
    const rect = el.getBoundingClientRect();
    const ratio = (clientX - rect.left) / Math.max(1, rect.width);
    seekToRatio(ratio);
  };

  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
      <audio
        ref={audioRef}
        src={recording.objectUrl}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setDuration(el.duration);
          }
        }}
        onTimeUpdate={(e) => {
          if (!isDragging) {
            setCurrentTime(e.currentTarget.currentTime);
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
      />

      <div className="mb-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-medium text-[#475569]">
          <Volume2 className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
          <span>Audio preview</span>
        </div>
        <button
          type="button"
          onClick={() => setShowWaveform((prev) => !prev)}
          className="text-xs font-medium text-[#475569] underline decoration-[#CBD5E1] underline-offset-4 transition-colors hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0"
        >
          {showWaveform ? 'Hide waveform' : 'Show waveform'}
        </button>
      </div>

      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={togglePlay}
          disabled={disabled}
          aria-label={isPlaying ? 'Pause recording' : 'Play recording'}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#1D4ED8] text-white transition-colors duration-150 hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:bg-[#94A3B8]"
        >
          {isPlaying ? (
            <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4 translate-x-0.5 fill-current" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          {showWaveform ? (
            <div
              ref={trackRef}
              role="slider"
              tabIndex={disabled ? -1 : 0}
              aria-label="Audio playback position"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              aria-valuetext={`${formatClock(currentTime)} of ${formatClock(duration)}`}
              onPointerDown={(e) => {
                if (disabled) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setIsDragging(true);
                handlePointerSeek(e.clientX);
              }}
              onPointerMove={(e) => {
                if (isDragging && !disabled) {
                  handlePointerSeek(e.clientX);
                }
              }}
              onPointerUp={() => setIsDragging(false)}
              onPointerCancel={() => setIsDragging(false)}
              onKeyDown={(e) => {
                if (disabled) return;
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  seekToRatio((currentTime + 1) / duration);
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  seekToRatio((currentTime - 1) / duration);
                }
              }}
              className="relative flex h-12 cursor-pointer items-center gap-[2px] rounded-md bg-white px-2.5 py-2 border border-[#E2E8F0] select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              {recording.waveformPeaks.map((peak, idx) => {
                const barRatio = (idx + 0.5) / recording.waveformPeaks.length;
                const isPlayed = barRatio <= progressRatio;
                const heightPercent = Math.round(Math.max(14, peak * 100));
                return (
                  <span
                    key={idx}
                    aria-hidden="true"
                    style={{ height: `${heightPercent}%` }}
                    className={`flex-1 rounded-[1px] transition-colors duration-75 ${
                      isPlayed ? 'bg-[#1D4ED8]' : 'bg-[#CBD5E1]'
                    }`}
                  />
                );
              })}

              {/* Playhead indicator */}
              <div
                aria-hidden="true"
                style={{ left: `calc(${progressRatio * 100}% - 1px)` }}
                className="pointer-events-none absolute top-1 bottom-1 w-[2px] bg-[#0F172A]/80"
              />
            </div>
          ) : (
            <div className="flex h-12 items-center rounded-md border border-[#E2E8F0] bg-white px-3">
              <input
                type="range"
                min={0}
                max={duration}
                step={0.1}
                value={currentTime}
                disabled={disabled}
                aria-label="Audio playback position"
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setCurrentTime(val);
                  if (audioRef.current) {
                    audioRef.current.currentTime = val;
                  }
                }}
                className="h-1.5 w-full cursor-pointer accent-[#1D4ED8]"
              />
            </div>
          )}
        </div>

        <div className="shrink-0 font-mono text-xs font-medium text-[#334155] tabular-nums">
          {formatClock(currentTime)} / {formatClock(duration)}
        </div>
      </div>
    </div>
  );
};

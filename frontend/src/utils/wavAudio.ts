import { AudioRecording, ValidationError } from '../types/monitor';

const REQUIRED_SAMPLE_RATE = 16000;
const REQUIRED_CHANNELS = 1;
const REQUIRED_BIT_DEPTH = 16;
const REQUIRED_DURATION_SECONDS = 10;
const WAVEFORM_BAR_COUNT = 96;

function readAscii(view: DataView, offset: number, length: number): string {
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += String.fromCharCode(view.getUint8(offset + i));
  }
  return result;
}

function extractWaveformPeaksFromPcm16(
  view: DataView,
  dataOffset: number,
  dataByteLength: number,
  barCount = WAVEFORM_BAR_COUNT
): number[] {
  const totalSamples = Math.floor(dataByteLength / 2);
  if (totalSamples <= 0) {
    return new Array(barCount).fill(0.15);
  }

  const samplesPerBar = Math.max(1, Math.floor(totalSamples / barCount));
  const rawPeaks: number[] = [];

  for (let b = 0; b < barCount; b += 1) {
    const startSample = b * samplesPerBar;
    const endSample = Math.min(totalSamples, startSample + samplesPerBar);
    const step = Math.max(1, Math.floor((endSample - startSample) / 64));

    let maxAbs = 0;
    for (let s = startSample; s < endSample; s += step) {
      const bytePos = dataOffset + s * 2;
      if (bytePos + 1 < view.byteLength) {
        const sample = Math.abs(view.getInt16(bytePos, true)) / 32768;
        if (sample > maxAbs) {
          maxAbs = sample;
        }
      }
    }
    rawPeaks.push(maxAbs);
  }

  const globalMax = Math.max(...rawPeaks, 0.01);
  return rawPeaks.map((p) => {
    const normalized = p / globalMax;
    return Number(Math.max(0.1, Math.min(1, normalized)).toFixed(3));
  });
}

export async function parseAndValidateWavFile(
  file: File
): Promise<{ ok: true; recording: AudioRecording } | { ok: false; error: ValidationError }> {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.wav')) {
    return {
      ok: false,
      error: {
        fileName: file.name,
        reason: 'Unsupported file container. Only uncompressed WAV audio files are accepted.',
        expected: 'WAV (.wav), PCM 16-bit, Mono, 16 kHz, 10 s',
        received: file.type || `${lowerName.split('.').pop()?.toUpperCase() || 'Unknown'} file`,
        isExample: false,
      },
    };
  }

  if (file.size > 1_048_576) {
    return {
      ok: false,
      error: {
        fileName: file.name,
        reason: 'The upload exceeds the 1 MiB WAV limit.',
        expected: 'A 10-second WAV under 1 MiB',
        received: `${file.size.toLocaleString()} bytes`,
        isExample: false,
      },
    };
  }

  const buffer = await file.arrayBuffer();
  if (buffer.byteLength < 44) {
    return {
      ok: false,
      error: {
        fileName: file.name,
        reason: 'File is too small to contain a valid RIFF/WAVE header.',
        expected: 'WAV PCM 16-bit, Mono, 16 kHz, 10 s',
        received: `${buffer.byteLength} bytes`,
        isExample: false,
      },
    };
  }

  const view = new DataView(buffer);
  const riffTag = readAscii(view, 0, 4);
  const waveTag = readAscii(view, 8, 4);

  if (riffTag !== 'RIFF' || waveTag !== 'WAVE') {
    return {
      ok: false,
      error: {
        fileName: file.name,
        reason: 'Invalid RIFF/WAVE header. File is not a standard WAV recording.',
        expected: 'RIFF/WAVE container',
        received: `${riffTag}/${waveTag}`,
        isExample: false,
      },
    };
  }

  let offset = 12;
  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= view.byteLength) {
    const chunkId = readAscii(view, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const payloadOffset = offset + 8;

    if (chunkId === 'fmt ' && payloadOffset + 16 <= view.byteLength) {
      audioFormat = view.getUint16(payloadOffset, true);
      numChannels = view.getUint16(payloadOffset + 2, true);
      sampleRate = view.getUint32(payloadOffset + 4, true);
      bitsPerSample = view.getUint16(payloadOffset + 14, true);
    } else if (chunkId === 'data') {
      dataOffset = payloadOffset;
      dataSize = Math.min(chunkSize, view.byteLength - payloadOffset);
      break;
    }

    offset = payloadOffset + chunkSize + (chunkSize % 2);
  }

  if (audioFormat === 0 || dataOffset === -1) {
    return {
      ok: false,
      error: {
        fileName: file.name,
        reason: 'Missing WAV format or audio data chunk.',
        expected: 'WAV PCM 16-bit, Mono, 16 kHz, 10 s',
        received: 'Incomplete WAV structure',
        isExample: false,
      },
    };
  }

  const bytesPerSample = Math.max(1, bitsPerSample / 8);
  const totalSamples = dataSize / (Math.max(1, numChannels) * bytesPerSample);
  const durationSeconds = sampleRate > 0 ? totalSamples / sampleRate : 0;

  const formatLabel = audioFormat === 1 ? 'PCM' : `Format code ${audioFormat}`;
  const channelLabel = numChannels === 1 ? 'Mono' : `${numChannels} channels`;
  const receivedSummary = `${formatLabel} ${bitsPerSample}-bit, ${channelLabel}, ${(sampleRate / 1000).toFixed(1).replace(/\.0$/, '')} kHz, ${durationSeconds.toFixed(1)} s`;

  const mismatches: string[] = [];
  if (audioFormat !== 1 || bitsPerSample !== REQUIRED_BIT_DEPTH) {
    mismatches.push(`expected PCM 16-bit (received ${formatLabel} ${bitsPerSample}-bit)`);
  }
  if (numChannels !== REQUIRED_CHANNELS) {
    mismatches.push(`expected Mono (received ${channelLabel})`);
  }
  if (sampleRate !== REQUIRED_SAMPLE_RATE) {
    mismatches.push(`expected 16 kHz (received ${(sampleRate / 1000).toFixed(1).replace(/\.0$/, '')} kHz)`);
  }
  if (totalSamples !== REQUIRED_SAMPLE_RATE * REQUIRED_DURATION_SECONDS) {
    mismatches.push(`expected 10.0 s duration (received ${durationSeconds.toFixed(1)} s)`);
  }

  if (mismatches.length > 0) {
    return {
      ok: false,
      error: {
        fileName: file.name,
        reason: `Recording does not match model input requirements: ${mismatches.join('; ')}.`,
        expected: 'WAV · PCM 16-bit · Mono · 16 kHz · 10.0 s',
        received: receivedSummary,
        isExample: false,
      },
    };
  }

  const waveformPeaks = extractWaveformPeaksFromPcm16(view, dataOffset, dataSize);
  const objectUrl = URL.createObjectURL(file);

  return {
    ok: true,
    recording: {
      fileName: file.name,
      sampleRate,
      channels: numChannels,
      bitDepth: bitsPerSample,
      durationSeconds,
      fileSizeBytes: file.size,
      objectUrl,
      waveformPeaks,
      isExample: false,
    },
  };
}

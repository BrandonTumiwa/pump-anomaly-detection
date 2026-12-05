import { useEffect, useRef, useState } from 'react';
import { InputPanel } from './components/InputPanel';
import { ResultPanel } from './components/ResultPanel';
import type { AudioRecording, InspectionResult, InspectionStatus, PumpId, ValidationError } from './types/monitor';
import { parseAndValidateWavFile } from './utils/wavAudio';

type Prediction = {
  pump_id: PumpId;
  prediction: 'normal' | 'anomaly';
  anomaly_score: number;
  threshold: number;
};

const expectedFormat = 'WAV · PCM 16-bit · Mono · 16 kHz · 10.0 s';

export default function App() {
  const [selectedPump, setSelectedPump] = useState<PumpId>('02');
  const [status, setStatus] = useState<InspectionStatus>('initial');
  const [recording, setRecording] = useState<AudioRecording | null>(null);
  const [result, setResult] = useState<InspectionResult | null>(null);
  const [validationError, setValidationError] = useState<ValidationError | null>(null);
  const fileRef = useRef<File | null>(null);
  const urlRef = useRef<string | null>(null);
  const uploadTicket = useRef(0);

  function replaceRecording(next: AudioRecording | null) {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = next?.objectUrl ?? null;
    setRecording(next);
  }

  useEffect(() => () => {
    uploadTicket.current += 1;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  function showError(file: File, reason: string) {
    setValidationError({
      fileName: file.name,
      reason,
      expected: expectedFormat,
      received: file.name,
      isExample: false,
    });
    setStatus('error');
  }

  function handleSelectPump(pump: PumpId) {
    if (status === 'processing' || pump === selectedPump) return;
    setSelectedPump(pump);
    setResult(null);
    setValidationError(null);
    setStatus(fileRef.current ? 'ready' : 'initial');
  }

  async function handleFileSelected(file: File) {
    if (status === 'processing') return;
    const ticket = ++uploadTicket.current;
    fileRef.current = null;
    replaceRecording(null);
    setResult(null);
    setValidationError(null);
    setStatus('initial');

    try {
      const parsed = await parseAndValidateWavFile(file);
      if (ticket !== uploadTicket.current) {
        if (parsed.ok) URL.revokeObjectURL(parsed.recording.objectUrl);
        return;
      }
      if (!parsed.ok) {
        setValidationError(parsed.error);
        setStatus('error');
        return;
      }
      fileRef.current = file;
      replaceRecording(parsed.recording);
      setStatus('ready');
    } catch {
      if (ticket === uploadTicket.current) showError(file, 'Could not read this WAV file.');
    }
  }

  function handleClearFile() {
    if (status === 'processing') return;
    uploadTicket.current += 1;
    fileRef.current = null;
    replaceRecording(null);
    setResult(null);
    setValidationError(null);
    setStatus('initial');
  }

  async function handleAnalyze() {
    const file = fileRef.current;
    if (!file || status === 'processing') return;
    setStatus('processing');
    setResult(null);
    setValidationError(null);
    const payload = new FormData();
    payload.append('pump_id', selectedPump);
    payload.append('file', file);

    try {
      const response = await fetch('/api/predict', { method: 'POST', body: payload });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(typeof body?.detail === 'string' ? body.detail : 'Analysis failed. Check the API terminal or try again.');
      }
      const data: Prediction = await response.json();
      const low = Math.min(0, data.anomaly_score, data.threshold);
      const high = Math.max(0, data.anomaly_score, data.threshold);
      const padding = Math.max((high - low) * 0.15, 0.0001);
      setResult({
        pumpId: data.pump_id,
        prediction: data.prediction === 'anomaly' ? 'Anomaly detected' : 'Normal',
        score: data.anomaly_score,
        threshold: data.threshold,
        scaleMin: low < 0 ? low - padding : 0,
        scaleMax: high + padding,
        isExample: false,
      });
      setStatus(data.prediction);
    } catch (error) {
      showError(file, error instanceof Error ? error.message : 'Analysis failed. Try again.');
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <main className="mx-auto w-full max-w-[1120px] px-6 py-8">
        <header className="mb-6 flex flex-col gap-1 border-b border-[#E2E8F0] pb-5">
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Pump Audio Monitor</h1>
          <p className="text-sm text-[#475569]">
            Upload a 10-second industrial pump recording to check it for acoustic anomalies.
          </p>
        </header>
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[440px_1fr]">
          <InputPanel
            selectedPump={selectedPump}
            status={status}
            recording={recording}
            validationError={validationError}
            onSelectPump={handleSelectPump}
            onFileSelected={handleFileSelected}
            onClearFile={handleClearFile}
            onAnalyze={handleAnalyze}
          />
          <ResultPanel selectedPump={selectedPump} status={status} result={result} />
        </div>
      </main>
    </div>
  );
}

export type PumpId = '00' | '02' | '04' | '06';

export type InspectionStatus =
  | 'initial'
  | 'ready'
  | 'processing'
  | 'normal'
  | 'anomaly'
  | 'error';

export interface PumpCalibration {
  id: PumpId;
  label: string;
  threshold: number;
  scaleMin: number;
  scaleMax: number;
  ticks: number[];
}

export interface AudioRecording {
  fileName: string;
  sampleRate: number;
  channels: number;
  bitDepth: number;
  durationSeconds: number;
  fileSizeBytes: number;
  objectUrl: string;
  waveformPeaks: number[];
  isExample: boolean;
}

export interface InspectionResult {
  pumpId: PumpId;
  prediction: 'Normal' | 'Anomaly detected';
  score: number;
  threshold: number;
  scaleMin: number;
  scaleMax: number;
  isExample: boolean;
}

export interface ValidationError {
  fileName: string;
  reason: string;
  expected: string;
  received: string;
  isExample: boolean;
}

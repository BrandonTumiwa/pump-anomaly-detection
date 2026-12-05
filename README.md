# Pump Audio Monitor

Pump Audio Monitor is a web demo for acoustic anomaly detection on industrial pumps. Select a pump ID and upload a 10-second WAV recording to see the prediction, anomaly score, and decision threshold. The dashboard accepts mono, 16 kHz, 16-bit PCM WAV.

## What the project does

| Pump | Audio preprocessing and model |
| --- | --- |
| 00 | 300 Hz notch, waveform statistics, and k-nearest neighbors with k=3 |
| 02 | 300 Hz notch, waveform statistics, six Welch peak shifts, and k-nearest neighbors with k=3 |
| 04 | Per-band standardized log-mel features and a reconstruction autoencoder |
| 06 | Waveform statistics and Local Outlier Factor with a conservative alarm threshold |

Notebook 04 exports the model bundle. The FastAPI dashboard loads it once at startup and sends uploaded recordings to the same inference module used for notebook parity checks. For 00 and 02, the fitted scaler and k-NN use normal reference features from the original audio. The notch is applied to calibration and incoming audio before feature extraction. Thresholds are computed from normal calibration scores.

## Run the dashboard locally

Use Python 3.12 and Node.js 24 LTS. From the project root on Windows CMD:

```cmd
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements-dashboard.txt
.venv\Scripts\python.exe -m pip install joblib librosa numpy scikit-learn scipy torch
cd frontend
npm ci
npm run build
cd ..
.venv\Scripts\python.exe -m uvicorn dashboard_api:app --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000. The application loads `data/processed/pump_models_notch0002.joblib`. Inference uses CPU. The bundle is a version-sensitive joblib artifact. If your environment reports a version mismatch, use the same environment that generated the bundle or regenerate it from Notebook 04. Keep artifacts from trusted sources.

## Dataset and reproducibility

The recordings come from the pump subset of the [DCASE 2020 Challenge Task 2 development dataset](https://doi.org/10.5281/zenodo.3678171), released by NTT Corporation and Hitachi, Ltd. under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The dataset record includes the requested citations for ToyADMOS, MIMII, and the DCASE 2020 task description.

1. Download `dev_data_pump.zip` from the dataset record and extract it so `data/pump/train/` and `data/pump/test/` contain the WAV files. The ZIP is about 1 GB and is downloaded separately.
2. Install notebook dependencies with `.venv\Scripts\python.exe -m pip install jupyterlab ipykernel pandas matplotlib`. Open the notebooks with the project's Python environment, using the repo root or the `notebooks/` directory as the working directory.
3. Run Notebook **01**, then **03**, then **04**, then **05**. Notebook 02 explores the signal characteristics. Notebooks 06 and 07 cover exploratory experiments and filter ablations when included. Run Notebook 01 to generate `data/split_manifest.csv`, which fixes the project split, and Notebook 03 to generate `data/processed/pump_clip_features.csv`. The source dataset's `test/` folder contains clips used for both the project's validation and internal test splits. Use the manifest when reproducing metrics.
4. Rebuild the frontend and restart the API if you changed source code or exported a new bundle.

## Internal test results

| Pump | Anomalies detected | False alarms | pAUC at FPR ≤ 10% |
| --- | ---: | ---: | ---: |
| 00 | 93/100 | 4/70 | 0.9526 |
| 02 | 66/78 | 7/70 | 0.8236 |
| 04 | 66/70 | 7/70 | 0.8668 |
| 06 | 31/71 | 1/70 | 0.7649 |

Across 599 clips, the dashboard configuration detected 256 of 319 anomalies, with 19 false alarms on 280 normal clips. The 300 Hz notch for pumps 00 and 02 was selected after inspecting internal test ablations. An independent set of recordings is needed to confirm the improvement. Pump 06 has the lowest recall in this evaluation.

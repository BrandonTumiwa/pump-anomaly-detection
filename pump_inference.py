"""Inference for the four pump pipelines frozen in Notebook 04."""

from functools import cached_property

import joblib
import numpy as np
from scipy import signal
from scipy.io import wavfile


class PumpPredictor:
    """Load the project's model bundle once and predict from one WAV at a time."""

    def __init__(self, bundle_path, device="cpu"):
        self._bundle = joblib.load(bundle_path)
        self._device = device

    def predict(self, pump_id, wav_source):
        """Accept a pump ID and a WAV path or seekable binary stream."""
        config = self._bundle["models"].get(pump_id)
        if config is None:
            raise ValueError(f"ID pompa tidak didukung: {pump_id!r}")

        sample_rate, pcm = wavfile.read(wav_source)
        expected_rate = self._bundle["sample_rate_hz"]
        expected_samples = self._bundle["samples_per_clip"]
        if sample_rate != expected_rate or pcm.shape != (expected_samples,) or pcm.dtype != np.int16:
            raise ValueError(
                f"Gunakan WAV PCM 16-bit mono, {expected_rate} Hz, "
                f"berdurasi {expected_samples / expected_rate:g} detik."
            )

        wave = pcm.astype(np.float64) / self._bundle["pcm_scale"]

        notch_sos = config.get("notch_sos")
        if notch_sos is not None:
            wave = signal.sosfiltfilt(notch_sos, wave)

        kind = config["kind"]
        if kind == "logmel_autoencoder":
            score = self._autoencoder_score(wave, config)
            threshold = config["threshold"]
        else:
            score, threshold = self._classical_score(wave, config)

        return {
            "pump_id": pump_id,
            "prediction": "anomaly" if score > threshold else "normal",
            "anomaly_score": float(score),
            "threshold": float(threshold),
        }

    def _classical_score(self, wave, config):
        peak = np.max(np.abs(wave))
        rms = np.sqrt(np.mean(wave**2))
        features = {
            "peak": peak,
            "rms": rms,
            "crest_factor": peak / max(rms, 1e-12),
        }
        values = [features[name] for name in self._bundle["feature_columns_time"]]
        kind = config["kind"]

        if kind == "knn_welch_peak_shifts":
            values.extend(self._welch_peak_shifts(wave, config))

        scaled = config["scaler"].transform([values])
        detector = config["detector"]

        if kind in {"knn", "knn_welch_peak_shifts"}:
            distances = detector.kneighbors(scaled, return_distance=True)[0]
            return distances.mean(), config["threshold"]

        if kind == "lof":
            return -detector.score_samples(scaled)[0], config["threshold"]

        raise ValueError(f"Konfigurasi model tidak didukung: {kind}")

    def _welch_peak_shifts(self, wave, config):
        _, psd = signal.welch(
            wave,
            fs=self._bundle["sample_rate_hz"],
            **config["welch_params"],
        )
        relative_power = psd / max(psd.sum(), 1e-12)
        relative_db = 10 * np.log10(np.maximum(relative_power, 1e-12))

        radius = config["radius_bins"]
        peak_bins = np.asarray(config["peak_bins"], dtype=int)
        windows = peak_bins[:, None] + np.arange(-radius, radius + 1)
        return relative_db[windows].argmax(axis=1) - radius

    @cached_property
    def _autoencoder(self):
        from torch import nn

        config = self._bundle["models"]["04"]
        input_size = config["input_size"]
        layers = []
        width = input_size
        for hidden_size in config["hidden_sizes"]:
            layers.extend([nn.Linear(width, hidden_size), nn.BatchNorm1d(hidden_size), nn.ReLU()])
            width = hidden_size
        layers.append(nn.Linear(width, input_size))
        model = nn.Sequential(*layers)
        model.load_state_dict(config["model_state_dict"], strict=True)
        return model.to(self._device).eval()

    def _autoencoder_score(self, wave, config):
        import librosa
        import torch

        mel_power = librosa.feature.melspectrogram(
            y=wave.astype(np.float32),
            sr=self._bundle["sample_rate_hz"],
            **config["mel_params"],
        )
        epsilon = np.float64(config["log_epsilon"])
        log_mel = (10.0 * np.log10(mel_power + epsilon)).T
        log_mel = (log_mel.astype(np.float32) - config["mel_mean"]) / config["mel_scale"]
        windows = np.lib.stride_tricks.sliding_window_view(
            log_mel, config["context_frames"], axis=0
        )
        
        frames = windows.transpose(0, 2, 1).reshape(-1, config["input_size"]).astype(np.float32)

        with torch.inference_mode():
            x = torch.from_numpy(frames).to(self._device)
            errors = (self._autoencoder(x) - x).square().mean(dim=1).cpu().numpy()
        return errors.mean()

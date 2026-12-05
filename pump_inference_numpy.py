"""CPU deployment of the frozen Pump 04 autoencoder without PyTorch."""

import numpy as np
from scipy import fft

from pump_inference import PumpPredictor as BasePumpPredictor


class PumpPredictor(BasePumpPredictor):
    """Use exported arrays for Pump 04 and the existing logic for other pumps."""

    def _autoencoder_score(self, wave, config):
        mel_params = config["mel_params"]
        n_fft = mel_params["n_fft"]
        waveform = wave.astype(np.float32)
        if mel_params["center"]:
            waveform = np.pad(waveform, n_fft // 2)

        frames = np.lib.stride_tricks.sliding_window_view(waveform, n_fft)
        frames = frames[::mel_params["hop_length"]]
        spectrum = fft.rfft(frames * config["stft_window"], axis=1).astype(np.complex64)
        power = np.abs(spectrum) ** mel_params["power"]
        mel_power = np.einsum("tf,mf->tm", power, config["mel_basis"], optimize=True)
        log_mel = 10.0 * np.log10(mel_power + np.float64(config["log_epsilon"]))
        log_mel = (log_mel.astype(np.float32) - config["mel_mean"]) / config["mel_scale"]

        windows = np.lib.stride_tricks.sliding_window_view(
            log_mel, config["context_frames"], axis=0
        )
        inputs = windows.transpose(0, 2, 1).reshape(-1, config["input_size"]).astype(np.float32)
        reconstruction = inputs
        for weight, bias, batchnorm_scale, batchnorm_offset in config["hidden_layers_numpy"]:
            reconstruction = reconstruction @ weight.T + bias
            reconstruction = np.maximum(reconstruction * batchnorm_scale + batchnorm_offset, 0)

        weight, bias = config["output_layer_numpy"]
        reconstruction = reconstruction @ weight.T + bias
        return np.mean(np.square(reconstruction - inputs))

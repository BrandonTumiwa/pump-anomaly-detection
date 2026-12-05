from pathlib import Path

import joblib
import librosa
import numpy as np
from scipy.signal import get_window

data = Path(__file__).resolve().parents[1] / "data" / "processed"
source = data / "pump_models_notch0002.joblib"
target = data / "pump_models_vercel.joblib"
bundle = joblib.load(source)
config = bundle["models"]["04"]
params = config["mel_params"]
assert params.keys() == {"n_fft", "hop_length", "n_mels", "power", "center"}
state = {key: value.detach().cpu().numpy() for key, value in config.pop("model_state_dict").items()}
config["stft_window"] = get_window("hann", params["n_fft"], fftbins=True)
config["mel_basis"] = librosa.filters.mel(
    sr=bundle["sample_rate_hz"], n_fft=params["n_fft"], n_mels=params["n_mels"]
)

hidden = []
for layer in range(len(config["hidden_sizes"])):
    linear = str(3 * layer)
    bn = str(3 * layer + 1)
    scale = state[f"{bn}.weight"] / np.sqrt(state[f"{bn}.running_var"] + 1e-5)
    offset = state[f"{bn}.bias"] - state[f"{bn}.running_mean"] * scale
    hidden.append((state[f"{linear}.weight"], state[f"{linear}.bias"], scale, offset))

config["hidden_layers_numpy"] = hidden
output = str(3 * len(hidden))
config["output_layer_numpy"] = (state[f"{output}.weight"], state[f"{output}.bias"])
joblib.dump(bundle, target, compress=3)

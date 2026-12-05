"""Serve the dashboard and its prediction endpoint using the final pump bundle."""

from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path
from threading import Lock
from typing import Annotated, Literal

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.staticfiles import StaticFiles

from pump_inference_numpy import PumpPredictor


ROOT = Path(__file__).resolve().parent
BUNDLE = ROOT / "data" / "processed" / "pump_models_vercel.joblib"
BUILD_DIR = ROOT / "frontend" / "dist"
MAX_WAV_BYTES = 1_048_576
predict_lock = Lock()


@asynccontextmanager
async def lifespan(app: FastAPI):
    if not BUNDLE.is_file():
        raise FileNotFoundError(f"Bundle final tidak ditemukan: {BUNDLE}")
    app.state.predictor = PumpPredictor(BUNDLE, device="cpu")
    yield


app = FastAPI(title="Pump Audio Monitor", lifespan=lifespan)


@app.post("/api/predict")
def predict(
    request: Request,
    pump_id: Annotated[Literal["00", "02", "04", "06"], Form()],
    file: Annotated[UploadFile, File()],
):
    try:
        wav = file.file.read(MAX_WAV_BYTES + 1)
    finally:
        file.file.close()

    if len(wav) > MAX_WAV_BYTES:
        raise HTTPException(status_code=413, detail="Upload a 10-second WAV under 1 MiB.")
    if not wav:
        raise HTTPException(status_code=400, detail="The uploaded WAV file is empty.")

    with predict_lock:
        try:
            return request.app.state.predictor.predict(pump_id, BytesIO(wav))
        except (ValueError, EOFError) as error:
            raise HTTPException(status_code=422, detail=str(error)) from error


if BUILD_DIR.is_dir():
    app.mount("/", StaticFiles(directory=BUILD_DIR, html=True), name="dashboard")

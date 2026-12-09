import base64
import os
import subprocess
import wave
from typing import Any, Dict, List, Tuple

import cv2
import imageio_ffmpeg
import numpy as np


def get_ffmpeg_bin() -> str:
    return imageio_ffmpeg.get_ffmpeg_exe()


def extract_audio_and_metrics(video_path: str, output_dir: str) -> Tuple[str, Dict[str, Any]]:
    """Extract MP3 for OpenAI Audio API and WAV for audio energy/silence metrics."""
    ffmpeg = get_ffmpeg_bin()
    mp3_path = os.path.join(output_dir, "audio.mp3")
    wav_path = os.path.join(output_dir, "audio.wav")

    subprocess.run(
        [ffmpeg, "-y", "-i", video_path, "-vn", "-acodec", "libmp3lame", "-q:a", "4", mp3_path],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )

    subprocess.run(
        [ffmpeg, "-y", "-i", video_path, "-vn", "-ac", "1", "-ar", "16000", "-f", "wav", wav_path],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )

    metrics: Dict[str, Any] = {
        "has_audio": bool(os.path.exists(mp3_path) and os.path.getsize(mp3_path) > 0),
        "rms_db": None,
        "peak_db": None,
        "silence_ratio": None,
        "audio_duration_seconds": None,
    }

    if os.path.exists(wav_path) and os.path.getsize(wav_path) > 44:
        try:
            with wave.open(wav_path, "rb") as wf:
                sample_rate = wf.getframerate() or 16000
                n_frames = wf.getnframes()
                raw = wf.readframes(n_frames)
                samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
                if len(samples) > 0:
                    rms = float(np.sqrt(np.mean(samples ** 2)))
                    peak = float(np.max(np.abs(samples)))
                    rms_db = float(round(20.0 * float(np.log10(max(rms, 1e-7))), 2))
                    peak_db = float(round(20.0 * float(np.log10(max(peak, 1e-7))), 2))
                    silence_ratio = float(round(float(np.mean(np.abs(samples) < 0.015)), 3))
                    metrics["rms_db"] = rms_db
                    metrics["peak_db"] = peak_db
                    metrics["silence_ratio"] = silence_ratio
                    metrics["audio_duration_seconds"] = float(round(n_frames / float(sample_rate), 2))
        except Exception:
            pass

    return mp3_path, metrics


def _encode_frame_jpeg(frame: np.ndarray, max_width: int = 720) -> str:
    h, w = frame.shape[:2]
    if w > max_width:
        scale = max_width / float(w)
        frame = cv2.resize(frame, (max_width, int(h * scale)), interpolation=cv2.INTER_AREA)
    ok, buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
    if not ok:
        return ""
    return base64.b64encode(buf.tobytes()).decode("utf-8")


def extract_timestamped_frames(video_path: str, max_total_frames: int = 16) -> Dict[str, Any]:
    """
    Extract dense frames in the opening 3 seconds, scene-transition frames,
    and periodic interval frames across the video.
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise ValueError(f"Could not open video file: {video_path}")

    fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
    duration = float(round(total_frames / fps, 2)) if fps > 0 and total_frames > 0 else 0.0

    # 1. Opening 3 seconds dense timestamps
    opening_targets = [t for t in [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0] if t <= max(duration, 0.1)]

    # 2. Scan for scene transitions (sample every ~0.25s)
    scene_timestamps: List[float] = []
    prev_hist = None
    step_frames = max(1, int(fps * 0.25))
    for frame_idx in range(0, total_frames, step_frames):
        cap.set(cv2.CAP_PROP_POS_FRAMES, frame_idx)
        ret, frame = cap.read()
        if not ret:
            break
        hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        hist = cv2.calcHist([hsv], [0, 1], None, [16, 16], [0, 180, 0, 256])
        cv2.normalize(hist, hist)
        if prev_hist is not None:
            diff = float(cv2.compareHist(prev_hist, hist, cv2.HISTCMP_BHATTACHARYYA))
            ts = float(round(frame_idx / fps, 2))
            if diff > 0.35:
                scene_timestamps.append(ts)
        prev_hist = hist

    # 3. Combine opening + scene transitions + periodic intervals
    selected: List[Tuple[float, str]] = [(t, "opening_3s") for t in opening_targets]
    for ts in scene_timestamps[:6]:
        min_gap = 0.25 if ts <= 3.0 else 0.6
        if all(abs(ts - existing_t) >= min_gap for existing_t, _ in selected):
            selected.append((ts, "scene_transition"))

    if duration > 3.5 and len(selected) < max_total_frames:
        remaining = max_total_frames - len(selected)
        interval = (duration - 3.0) / (remaining + 1)
        for i in range(1, remaining + 1):
            ts = float(round(3.0 + i * interval, 2))
            if ts < duration and all(abs(ts - existing_t) > 0.6 for existing_t, _ in selected):
                selected.append((ts, "interval"))

    selected.sort(key=lambda x: x[0])
    selected = selected[:max_total_frames]

    frames_out: List[Dict[str, Any]] = []
    for ts, reason in selected:
        frame_idx = min(max(0, int(ts * fps)), max(0, total_frames - 1))
        cap.set(cv2.CAP_PROP_POS_FRAMES, frame_idx)
        ret, frame = cap.read()
        if not ret:
            continue
        b64 = _encode_frame_jpeg(frame)
        if b64:
            frames_out.append(
                {
                    "timestamp_seconds": float(ts),
                    "reason": reason,
                    "image_base64": b64,
                }
            )

    cap.release()
    return {
        "duration_seconds": duration,
        "fps": float(round(fps, 2)),
        "resolution": f"{width}x{height}",
        "frames": frames_out,
    }

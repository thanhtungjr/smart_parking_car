#!/usr/bin/env python3
"""
Weather and lighting robustness test for the SmartParking vehicle detector.

Usage:
    python weather_lighting_test.py [--model PATH] [--images DIR] [--output results.json]

If no images dir is provided, uses synthetic frames.
"""
import argparse
import json
import os
import sys
import time
from pathlib import Path

import cv2
import numpy as np


# ── Augmentation helpers ─────────────────────────────────────────────────────

def aug_rain(img: np.ndarray, intensity: float = 0.5) -> np.ndarray:
    """Add vertical rain streaks."""
    out = img.copy()
    h, w = out.shape[:2]
    n_drops = int(intensity * 800)
    for _ in range(n_drops):
        x = np.random.randint(0, w)
        y1 = np.random.randint(0, h - 20)
        length = np.random.randint(10, 25)
        alpha = np.random.uniform(0.4, 0.8)
        y2 = min(h - 1, y1 + length)
        cv2.line(out, (x, y1), (x, y2), (200, 200, 220), 1)
    # slight blue-grey tint
    out = cv2.addWeighted(out, 0.85, np.full_like(out, (180, 185, 190)), 0.15, 0)
    return out


def aug_fog(img: np.ndarray, intensity: float = 0.5) -> np.ndarray:
    """Blend with white to simulate fog."""
    fog_layer = np.full_like(img, 220)
    return cv2.addWeighted(img, 1 - intensity * 0.7, fog_layer, intensity * 0.7, 0)


def aug_night(img: np.ndarray, brightness: float = 0.25) -> np.ndarray:
    """Darken image and add slight noise for night conditions."""
    dark = (img.astype(np.float32) * brightness).clip(0, 255).astype(np.uint8)
    noise = np.random.normal(0, 8, dark.shape).astype(np.int16)
    return np.clip(dark.astype(np.int16) + noise, 0, 255).astype(np.uint8)


def aug_overexposed(img: np.ndarray, factor: float = 1.8) -> np.ndarray:
    """Overexpose / strong sunlight."""
    return np.clip(img.astype(np.float32) * factor, 0, 255).astype(np.uint8)


def aug_motion_blur(img: np.ndarray, kernel_size: int = 15) -> np.ndarray:
    """Horizontal motion blur (camera pan or fast vehicle)."""
    kernel = np.zeros((kernel_size, kernel_size))
    kernel[kernel_size // 2, :] = 1.0 / kernel_size
    return cv2.filter2D(img, -1, kernel)


def aug_haze(img: np.ndarray, intensity: float = 0.4) -> np.ndarray:
    """Yellow-orange haze (dust / sunset)."""
    haze_layer = np.full_like(img, (180, 160, 120))
    return cv2.addWeighted(img, 1 - intensity * 0.6, haze_layer, intensity * 0.6, 0)


def aug_none(img: np.ndarray) -> np.ndarray:
    return img.copy()


AUGMENTATIONS = {
    "clean":       (aug_none,        {}),
    "rain_light":  (aug_rain,        {"intensity": 0.3}),
    "rain_heavy":  (aug_rain,        {"intensity": 0.8}),
    "fog_light":   (aug_fog,         {"intensity": 0.3}),
    "fog_heavy":   (aug_fog,         {"intensity": 0.7}),
    "night":       (aug_night,       {"brightness": 0.2}),
    "overexposed": (aug_overexposed, {"factor": 2.0}),
    "motion_blur": (aug_motion_blur, {"kernel_size": 21}),
    "haze":        (aug_haze,        {"intensity": 0.5}),
}


# ── Synthetic frame generator ─────────────────────────────────────────────────

def make_synthetic_frame(idx: int = 0) -> np.ndarray:
    """Generate a simple synthetic parking-lot scene."""
    img = np.zeros((480, 640, 3), dtype=np.uint8)
    # Sky
    img[:200] = (180, 200, 220)
    # Road
    img[200:] = (80, 80, 80)
    # Lane lines
    for x in range(0, 640, 60):
        cv2.line(img, (x, 240), (x, 480), (255, 255, 255), 2)

    rng = np.random.RandomState(idx)
    colors_car = [(0, 0, 200), (0, 150, 0), (150, 0, 0), (200, 200, 0), (0, 200, 200)]
    for _ in range(rng.randint(2, 5)):
        cx = rng.randint(60, 580)
        cy = rng.randint(250, 420)
        w = rng.randint(80, 130)
        h = rng.randint(50, 80)
        col = colors_car[rng.randint(len(colors_car))]
        cv2.rectangle(img, (cx - w//2, cy - h//2), (cx + w//2, cy + h//2), col, -1)
        cv2.rectangle(img, (cx - w//2, cy - h//2), (cx + w//2, cy + h//2), (255,255,255), 1)
    return img


# ── Main ──────────────────────────────────────────────────────────────────────

def run_inference(model, frame: np.ndarray, conf: float = 0.1):
    t0 = time.perf_counter()
    results = model(frame, conf=conf, verbose=False)
    latency_ms = (time.perf_counter() - t0) * 1000
    boxes = results[0].boxes
    if boxes is None:
        return 0, 0.0, latency_ms
    n = len(boxes)
    avg_conf = float(boxes.conf.mean().item()) if n > 0 else 0.0
    return n, round(avg_conf, 4), round(latency_ms, 2)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default=None, help="Path to .pt model file")
    parser.add_argument("--images", default=None, help="Directory of test images (JPG/PNG)")
    parser.add_argument("--output", default="weather_test_results.json")
    parser.add_argument("--n-synthetic", type=int, default=10, help="Number of synthetic frames")
    parser.add_argument("--conf", type=float, default=0.1)
    args = parser.parse_args()

    # Resolve model path
    if args.model:
        model_path = args.model
    else:
        script_dir = Path(__file__).parent
        custom = script_dir.parent / "backend" / "models" / "vehicle_detector.pt"
        model_path = str(custom) if custom.exists() else "yolov8n.pt"

    print(f"Loading model: {model_path}")
    try:
        from ultralytics import YOLO
        model = YOLO(model_path)
    except Exception as e:
        print(f"ERROR: Could not load model — {e}")
        sys.exit(1)

    # Collect frames
    frames = []
    if args.images and os.path.isdir(args.images):
        for ext in ("*.jpg", "*.jpeg", "*.png"):
            import glob
            for p in glob.glob(os.path.join(args.images, ext)):
                img = cv2.imread(p)
                if img is not None:
                    frames.append((os.path.basename(p), img))
        print(f"Loaded {len(frames)} images from {args.images}")

    if not frames:
        print(f"Generating {args.n_synthetic} synthetic frames…")
        frames = [(f"synthetic_{i:03d}", make_synthetic_frame(i)) for i in range(args.n_synthetic)]

    # Run tests
    results = {}
    print(f"\n{'Condition':<20} {'Avg Detections':>15} {'Avg Conf':>10} {'Avg Latency':>14} {'Drop vs Clean':>14}")
    print("-" * 78)

    clean_detections = None

    for aug_name, (aug_fn, aug_kwargs) in AUGMENTATIONS.items():
        det_counts, confs, latencies = [], [], []
        for _, frame in frames:
            aug_frame = aug_fn(frame, **aug_kwargs)
            n, c, ms = run_inference(model, aug_frame, args.conf)
            det_counts.append(n)
            confs.append(c)
            latencies.append(ms)

        avg_det = round(sum(det_counts) / len(det_counts), 2)
        avg_conf = round(sum(confs) / len(confs), 4)
        avg_lat = round(sum(latencies) / len(latencies), 2)

        if aug_name == "clean":
            clean_detections = avg_det

        drop = ""
        if clean_detections and clean_detections > 0 and aug_name != "clean":
            pct = (clean_detections - avg_det) / clean_detections * 100
            drop = f"{pct:+.1f}%"

        results[aug_name] = {
            "avg_detections": avg_det,
            "avg_confidence": avg_conf,
            "avg_latency_ms": avg_lat,
            "detection_drop_pct": drop,
        }
        print(f"{aug_name:<20} {avg_det:>15.2f} {avg_conf:>10.4f} {avg_lat:>12.2f}ms {drop:>14}")

    # Save results
    output = {
        "model": model_path,
        "n_frames": len(frames),
        "conditions": results,
    }
    with open(args.output, "w") as f:
        json.dump(output, f, indent=2)
    print(f"\nResults saved to {args.output}")


if __name__ == "__main__":
    main()

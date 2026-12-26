#!/usr/bin/env python3
"""
Benchmark YOLOv8 model variants: latency, FPS, detection count.

Usage:
    python benchmark_models.py [--output benchmark_results.json]
"""
import argparse
import json
import os
import sys
import time
from pathlib import Path

import numpy as np


def benchmark_model(model_path: str, n_runs: int = 20):
    try:
        from ultralytics import YOLO
        import cv2
        model = YOLO(model_path)
    except Exception as e:
        return {"error": str(e)}

    import cv2
    frame = np.zeros((480, 640, 3), dtype=np.uint8)
    # Add some content
    cv2.rectangle(frame, (100, 200), (250, 350), (0, 0, 200), -1)
    cv2.rectangle(frame, (350, 200), (540, 340), (0, 150, 0), -1)

    # Warm-up
    for _ in range(3):
        model(frame, verbose=False)

    latencies = []
    det_counts = []
    for _ in range(n_runs):
        t0 = time.perf_counter()
        r = model(frame, conf=0.1, verbose=False)
        latencies.append((time.perf_counter() - t0) * 1000)
        boxes = r[0].boxes
        det_counts.append(len(boxes) if boxes is not None else 0)

    latencies.sort()
    avg = sum(latencies) / len(latencies)
    p50 = latencies[len(latencies) // 2]
    p95 = latencies[int(len(latencies) * 0.95)]

    return {
        "avg_latency_ms": round(avg, 2),
        "p50_latency_ms": round(p50, 2),
        "p95_latency_ms": round(p95, 2),
        "fps": round(1000 / avg, 1),
        "avg_detections": round(sum(det_counts) / len(det_counts), 2),
        "device": "cpu",
        "runs": n_runs,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="benchmark_results.json")
    parser.add_argument("--runs", type=int, default=20)
    args = parser.parse_args()

    script_dir = Path(__file__).parent
    custom_vehicle = script_dir.parent / "backend" / "models" / "vehicle_detector.pt"
    custom_plate = script_dir.parent / "backend" / "models" / "plate_detector.pt"

    models_to_test = [
        ("YOLOv8n (COCO)",   "yolov8n.pt"),
        ("YOLOv8s (COCO)",   "yolov8s.pt"),
        ("YOLOv8m (COCO)",   "yolov8m.pt"),
    ]
    if custom_vehicle.exists():
        models_to_test.insert(0, ("YOLOv8n (Custom Vehicle)", str(custom_vehicle)))
    if custom_plate.exists():
        models_to_test.append(("YOLOv8n (Custom Plate)", str(custom_plate)))

    results = {}
    print(f"{'Model':<30} {'Avg ms':>10} {'p50 ms':>10} {'p95 ms':>10} {'FPS':>8}")
    print("-" * 72)

    for name, path in models_to_test:
        print(f"  Benchmarking {name}…", flush=True)
        r = benchmark_model(path, n_runs=args.runs)
        results[name] = r
        if "error" in r:
            print(f"{name:<30} ERROR: {r['error']}")
        else:
            print(f"{name:<30} {r['avg_latency_ms']:>10.1f} {r['p50_latency_ms']:>10.1f} {r['p95_latency_ms']:>10.1f} {r['fps']:>8.1f}")

    with open(args.output, "w") as f:
        json.dump(results, f, indent=2)
    print(f"\nSaved to {args.output}")


if __name__ == "__main__":
    main()

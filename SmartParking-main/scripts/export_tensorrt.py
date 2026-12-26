#!/usr/bin/env python3
"""
Export a YOLO model to TensorRT engine format for NVIDIA Jetson deployment.

Requirements:
  - Run ON the Jetson device (or an x86 machine with NVIDIA GPU + TensorRT installed)
  - pip install ultralytics tensorrt

Usage:
    python scripts/export_tensorrt.py --model yolov8n.pt --imgsz 640 --int8
    python scripts/export_tensorrt.py --model yolov8n.pt --imgsz 416 --fp16
"""
import argparse
import os
import sys
import time

try:
    from ultralytics import YOLO
except ImportError:
    print("ultralytics not installed: pip install ultralytics")
    sys.exit(1)


def export_engine(
    model_path: str,
    imgsz: int,
    half: bool,
    int8: bool,
    batch: int,
    workspace: int,
    device: int,
):
    print(f"Loading model: {model_path}")
    model = YOLO(model_path)

    precision = "INT8" if int8 else ("FP16" if half else "FP32")
    print(f"Exporting to TensorRT ({precision}, imgsz={imgsz}, batch={batch})…")
    t0 = time.time()

    exported = model.export(
        format="engine",
        imgsz=imgsz,
        half=half,
        int8=int8,
        batch=batch,
        workspace=workspace,
        device=device,
        verbose=True,
    )

    elapsed = time.time() - t0
    print(f"\nExport complete in {elapsed:.1f}s")
    print(f"Engine file: {exported}")

    # Quick latency test
    print("\nRunning latency test (10 warmup + 20 timed)…")
    engine_model = YOLO(exported)
    import numpy as np
    dummy = np.random.randint(0, 255, (imgsz, imgsz, 3), dtype=np.uint8)

    # Warmup
    for _ in range(10):
        engine_model(dummy, device=device, verbose=False)

    import statistics
    times_ms = []
    for _ in range(20):
        t = time.perf_counter()
        engine_model(dummy, device=device, verbose=False)
        times_ms.append((time.perf_counter() - t) * 1000)

    print(f"  avg latency : {statistics.mean(times_ms):.2f} ms")
    print(f"  p95 latency : {sorted(times_ms)[int(0.95*len(times_ms))]:.2f} ms")
    print(f"  throughput  : {1000/statistics.mean(times_ms):.1f} FPS")
    print(f"\nDeploy engine with:")
    print(f"  YOLO_MODEL_PATH={exported} python run.py")


def main():
    parser = argparse.ArgumentParser(description="Export YOLO → TensorRT for Jetson")
    parser.add_argument("--model", default="yolov8n.pt", help="YOLO weights file")
    parser.add_argument("--imgsz", type=int, default=640, help="Inference image size")
    parser.add_argument("--fp16", action="store_true", help="FP16 precision (recommended for Jetson)")
    parser.add_argument("--int8", action="store_true", help="INT8 precision (fastest, needs calibration)")
    parser.add_argument("--batch", type=int, default=1, help="Batch size")
    parser.add_argument("--workspace", type=int, default=4, help="TensorRT workspace GB")
    parser.add_argument("--device", type=int, default=0, help="GPU device index")
    args = parser.parse_args()

    if not os.path.exists(args.model):
        print(f"Model not found: {args.model}")
        sys.exit(1)

    export_engine(
        model_path=args.model,
        imgsz=args.imgsz,
        half=args.fp16,
        int8=args.int8,
        batch=args.batch,
        workspace=args.workspace,
        device=args.device,
    )


if __name__ == "__main__":
    main()

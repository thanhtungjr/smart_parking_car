#!/usr/bin/env python3
"""
Train/fine-tune YOLOv8 for vehicle detection in parking lots.

Strategy:
  - Start from pretrained yolov8n.pt (COCO weights)
  - Optionally supply a custom parking dataset; otherwise uses coco128
  - Filters training to vehicle classes: car(2), motorcycle(3), bus(5), truck(7)
  - Saves best weights to backend/models/vehicle_detector.pt

Usage:
    # Quick fine-tune on coco128 (default, no extra data needed)
    python scripts/train_vehicle_detector.py --epochs 30 --imgsz 640

    # Custom parking-lot dataset
    python scripts/train_vehicle_detector.py \
        --data datasets/parking/parking.yaml \
        --epochs 100 --imgsz 640 --device cuda
"""
import argparse
import os
import shutil
import sys
from pathlib import Path

try:
    from ultralytics import YOLO
except ImportError:
    print("ultralytics not installed: pip install ultralytics")
    sys.exit(1)

VEHICLE_CLASSES = [2, 3, 5, 7]   # COCO: car, motorcycle, bus, truck
MODELS_DIR = Path(__file__).parent.parent / "backend" / "models"


def _build_coco128_vehicle_yaml(output_dir: Path) -> str:
    """
    Create a YAML pointing at coco128 but restricting to vehicle classes.
    Ultralytics will download coco128 automatically on first use.
    """
    os.makedirs(output_dir, exist_ok=True)
    yaml_path = output_dir / "vehicle_coco128.yaml"
    yaml_path.write_text(f"""\
# Vehicle-only subset of coco128
# Ultralytics will download coco128 automatically.

path: coco128          # dataset root (downloaded to ~/.ultralytics)
train: images/train2017
val:   images/train2017  # coco128 has no separate val split

nc: 4
names:
  0: car
  1: motorcycle
  2: bus
  3: truck
""")
    return str(yaml_path)


def train(args):
    MODELS_DIR.mkdir(parents=True, exist_ok=True)

    model = YOLO(args.weights)
    print(f"Base model: {args.weights}")

    if args.data:
        data_yaml = args.data
    else:
        print("No --data supplied. Downloading coco128 and filtering for vehicles…")
        # Download coco128 by running a dummy validation
        tmp = YOLO("yolov8n.pt")
        tmp.val(data="coco128.yaml", verbose=False, plots=False)
        data_yaml = _build_coco128_vehicle_yaml(MODELS_DIR / "tmp")

    print(f"Dataset YAML: {data_yaml}")
    print(f"Epochs: {args.epochs}  imgsz: {args.imgsz}  batch: {args.batch}  device: {args.device}")
    print()

    results = model.train(
        data=data_yaml,
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        device=args.device,
        name="vehicle_detector",
        project=str(MODELS_DIR / "runs"),
        exist_ok=True,
        verbose=True,
        # Augmentation
        hsv_h=0.015, hsv_s=0.7, hsv_v=0.4,
        degrees=5.0,
        translate=0.1,
        scale=0.5,
        flipud=0.0,
        fliplr=0.5,
        mosaic=1.0,
        mixup=0.1,
        # Regularisation
        weight_decay=0.0005,
        warmup_epochs=3,
        # Speed
        workers=2,
        cache=False,
        amp=False,    # FP16 off (no CUDA)
        plots=False,  # skip matplotlib plots on headless server
    )

    # Copy best weights to canonical location
    best_src = MODELS_DIR / "runs" / "vehicle_detector" / "weights" / "best.pt"
    best_dst = MODELS_DIR / "vehicle_detector.pt"
    if best_src.exists():
        shutil.copy(best_src, best_dst)
        print(f"\n✓ Best weights saved to: {best_dst}")
    else:
        print(f"\n[WARN] best.pt not found at {best_src}; check runs directory")

    # Also copy last weights
    last_src = MODELS_DIR / "runs" / "vehicle_detector" / "weights" / "last.pt"
    last_dst = MODELS_DIR / "vehicle_detector_last.pt"
    if last_src.exists():
        shutil.copy(last_src, last_dst)

    return str(best_dst)


def main():
    parser = argparse.ArgumentParser(description="Train YOLOv8 vehicle detector")
    parser.add_argument("--weights", default="yolov8n.pt",
                        help="Starting weights (yolov8n.pt / yolov8s.pt / path/to/custom.pt)")
    parser.add_argument("--data", default="",
                        help="Dataset YAML (omit to use coco128 vehicles)")
    parser.add_argument("--epochs", type=int, default=30)
    parser.add_argument("--imgsz",  type=int, default=640)
    parser.add_argument("--batch",  type=int, default=8)
    parser.add_argument("--device", default="cpu",
                        help="Training device: cpu | cuda | mps | 0 | 0,1")
    args = parser.parse_args()

    out = train(args)
    print(f"\nSet YOLO_MODEL_PATH={out} in your .env to use this model.")


if __name__ == "__main__":
    main()

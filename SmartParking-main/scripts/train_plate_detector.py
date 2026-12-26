#!/usr/bin/env python3
"""
Train YOLOv8 to detect license plate regions in vehicle images.

The trained model localises plates so EasyOCR only processes the tight
plate crop — greatly improving LPR accuracy and speed.

Usage:
    # Generate synthetic data + train (no internet needed)
    python scripts/train_plate_detector.py --generate --train 1000 --val 200 --epochs 40

    # Train on an existing YOLO-format plate dataset
    python scripts/train_plate_detector.py --data datasets/plates/plates.yaml --epochs 60
"""
import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

try:
    from ultralytics import YOLO
except ImportError:
    print("ultralytics not installed: pip install ultralytics")
    sys.exit(1)

MODELS_DIR = Path(__file__).parent.parent / "backend" / "models"
SCRIPTS_DIR = Path(__file__).parent
DATASETS_DIR = Path(__file__).parent.parent / "datasets" / "plates"


def generate_dataset(n_train: int, n_val: int) -> str:
    """Call generate_plate_dataset.py and return path to plates.yaml."""
    gen_script = SCRIPTS_DIR / "generate_plate_dataset.py"
    print(f"Generating synthetic plate dataset ({n_train} train / {n_val} val)…")
    cmd = [
        sys.executable, str(gen_script),
        "--root", str(DATASETS_DIR),
        "--train", str(n_train),
        "--val", str(n_val),
    ]
    subprocess.run(cmd, check=True)
    return str(DATASETS_DIR / "plates.yaml")


def train(data_yaml: str, args):
    MODELS_DIR.mkdir(parents=True, exist_ok=True)

    model = YOLO(args.weights)
    print(f"Base model : {args.weights}")
    print(f"Dataset    : {data_yaml}")
    print(f"Epochs     : {args.epochs}  imgsz: {args.imgsz}  batch: {args.batch}  device: {args.device}")
    print()

    model.train(
        data=data_yaml,
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        device=args.device,
        name="plate_detector",
        project=str(MODELS_DIR / "runs"),
        exist_ok=True,
        verbose=True,
        # Augmentation tuned for plate detection (less aggressive)
        hsv_h=0.01,
        hsv_s=0.5,
        hsv_v=0.4,
        degrees=3.0,
        translate=0.08,
        scale=0.4,
        flipud=0.0,
        fliplr=0.3,
        mosaic=0.5,
        mixup=0.0,
        # Regularisation
        weight_decay=0.0005,
        warmup_epochs=3,
        workers=2,
        cache=False,
        amp=False,
        plots=False,
    )

    best_src = MODELS_DIR / "runs" / "plate_detector" / "weights" / "best.pt"
    best_dst = MODELS_DIR / "plate_detector.pt"
    if best_src.exists():
        shutil.copy(best_src, best_dst)
        print(f"\n✓ Best weights saved to: {best_dst}")
    else:
        print(f"\n[WARN] best.pt not found at {best_src}")

    last_src = MODELS_DIR / "runs" / "plate_detector" / "weights" / "last.pt"
    if last_src.exists():
        shutil.copy(last_src, MODELS_DIR / "plate_detector_last.pt")

    return str(best_dst)


def main():
    parser = argparse.ArgumentParser(description="Train YOLOv8 license plate detector")
    parser.add_argument("--weights", default="yolov8n.pt")
    parser.add_argument("--data", default="",
                        help="Dataset YAML. If omitted and --generate is set, a synthetic dataset is created.")
    parser.add_argument("--generate", action="store_true",
                        help="Generate a synthetic plate dataset before training")
    parser.add_argument("--train",  type=int, default=1000, help="Number of train images to generate")
    parser.add_argument("--val",    type=int, default=200,  help="Number of val images to generate")
    parser.add_argument("--epochs", type=int, default=40)
    parser.add_argument("--imgsz",  type=int, default=640)
    parser.add_argument("--batch",  type=int, default=8)
    parser.add_argument("--device", default="cpu")
    args = parser.parse_args()

    if args.data:
        data_yaml = args.data
    elif args.generate or not (DATASETS_DIR / "plates.yaml").exists():
        data_yaml = generate_dataset(args.train, args.val)
    else:
        data_yaml = str(DATASETS_DIR / "plates.yaml")
        print(f"Using existing dataset at {data_yaml}")

    out = train(data_yaml, args)
    print(f"\nSet PLATE_DETECTOR_PATH={out} in your .env to use this model.")


if __name__ == "__main__":
    main()

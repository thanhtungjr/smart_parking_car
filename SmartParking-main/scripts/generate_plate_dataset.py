#!/usr/bin/env python3
"""
Generate a synthetic license plate detection dataset in YOLO format.

Creates realistic-looking parking lot images with:
  - Gray asphalt background
  - Perspective-distorted parking slot lines
  - Vehicle body rectangles (varying colors)
  - License plate sub-regions at the correct vehicle position
  - Correct YOLO-format labels (class 0 = license_plate)

Usage:
    python scripts/generate_plate_dataset.py --train 800 --val 200
"""
import argparse
import os
import random
import string
import math
import numpy as np
import cv2

PLATE_CLASS = 0  # only class: license_plate

W, H = 640, 480  # output image size

VEHICLE_COLORS = [
    (30,  30,  30),   # dark grey
    (200, 200, 200),  # silver
    (20,  40,  200),  # blue
    (200, 30,  30),   # red
    (30,  150, 30),   # green
    (200, 150, 30),   # gold/yellow
    (220, 220, 255),  # white
    (100, 60,  20),   # brown
]

PLATE_CHARS = string.ascii_uppercase + string.digits


def _random_plate_text(length=7):
    return ''.join(random.choices(PLATE_CHARS, k=length))


def _draw_asphalt(img):
    """Simple asphalt texture."""
    noise = np.random.randint(40, 80, img.shape[:2], dtype=np.uint8)
    img[:] = cv2.cvtColor(noise, cv2.COLOR_GRAY2BGR)
    # parking lines
    for x in range(0, W, 90):
        cv2.line(img, (x, 0), (x, H), (120, 120, 120), 2)


def _place_vehicle(img, vx1, vy1, vx2, vy2, color):
    """Draw a simplified vehicle body and return the plate bbox."""
    cv2.rectangle(img, (vx1, vy1), (vx2, vy2), color, -1)
    # windshield
    ws_x1 = int(vx1 + (vx2 - vx1) * 0.15)
    ws_x2 = int(vx1 + (vx2 - vx1) * 0.85)
    ws_y1 = vy1 + 6
    ws_y2 = int(vy1 + (vy2 - vy1) * 0.35)
    cv2.rectangle(img, (ws_x1, ws_y1), (ws_x2, ws_y2), (160, 200, 220), -1)
    # wheels
    r = int((vx2 - vx1) * 0.10)
    for wx in [int(vx1 + (vx2 - vx1) * 0.2), int(vx1 + (vx2 - vx1) * 0.8)]:
        cv2.circle(img, (wx, vy2), r, (20, 20, 20), -1)

    # licence plate — bottom-centre of vehicle
    pw = int((vx2 - vx1) * 0.38)
    ph = int(pw * 0.22)
    ph = max(ph, 8)
    px1 = int((vx1 + vx2) / 2 - pw / 2)
    py1 = vy2 - ph - 4
    px2 = px1 + pw
    py2 = py1 + ph
    # clamp to image
    px1, py1 = max(0, px1), max(0, py1)
    px2, py2 = min(W - 1, px2), min(H - 1, py2)

    # plate background (white/yellow)
    bg = (255, 255, 255) if random.random() > 0.3 else (0, 255, 255)
    cv2.rectangle(img, (px1, py1), (px2, py2), bg, -1)
    cv2.rectangle(img, (px1, py1), (px2, py2), (0, 0, 0), 1)

    # plate text
    text = _random_plate_text(random.choice([6, 7, 8]))
    font_scale = max(0.25, (pw / 90.0) * 0.45)
    tw, th = cv2.getTextSize(text, cv2.FONT_HERSHEY_SIMPLEX, font_scale, 1)[0]
    tx = px1 + max(0, (pw - tw) // 2)
    ty = py2 - max(2, (ph - th) // 2)
    cv2.putText(img, text, (tx, ty), cv2.FONT_HERSHEY_SIMPLEX, font_scale, (0, 0, 0), 1, cv2.LINE_AA)

    return px1, py1, px2, py2


def _to_yolo(x1, y1, x2, y2, img_w=W, img_h=H):
    cx = ((x1 + x2) / 2) / img_w
    cy = ((y1 + y2) / 2) / img_h
    bw = (x2 - x1) / img_w
    bh = (y2 - y1) / img_h
    return cx, cy, bw, bh


def _apply_lighting(img):
    """Random brightness / shadow."""
    alpha = random.uniform(0.6, 1.3)
    beta = random.randint(-20, 20)
    img = cv2.convertScaleAbs(img, alpha=alpha, beta=beta)
    # add shadow strip
    if random.random() < 0.4:
        sx = random.randint(0, W)
        sw = random.randint(40, 200)
        overlay = img.copy()
        cv2.rectangle(overlay, (sx, 0), (sx + sw, H), (0, 0, 0), -1)
        cv2.addWeighted(overlay, 0.25, img, 0.75, 0, img)
    return img


def generate_image(idx: int) -> tuple:
    """Returns (img_np, labels_list) where labels are YOLO strings."""
    img = np.zeros((H, W, 3), dtype=np.uint8)
    _draw_asphalt(img)

    labels = []
    n_vehicles = random.randint(1, 4)
    occupied_areas = []

    for _ in range(n_vehicles):
        for _ in range(20):  # retry to avoid overlap
            vw = random.randint(100, 180)
            vh = int(vw * random.uniform(0.55, 0.75))
            vx1 = random.randint(10, W - vw - 10)
            vy1 = random.randint(30, H - vh - 30)
            vx2, vy2 = vx1 + vw, vy1 + vh
            # check overlap
            overlaps = False
            for ax1, ay1, ax2, ay2 in occupied_areas:
                if not (vx2 < ax1 or vx1 > ax2 or vy2 < ay1 or vy1 > ay2):
                    overlaps = True
                    break
            if not overlaps:
                break
        else:
            continue

        occupied_areas.append((vx1, vy1, vx2, vy2))
        color = random.choice(VEHICLE_COLORS)
        px1, py1, px2, py2 = _place_vehicle(img, vx1, vy1, vx2, vy2, color)
        if px2 > px1 + 4 and py2 > py1 + 2:
            cx, cy, bw, bh = _to_yolo(px1, py1, px2, py2)
            labels.append(f"{PLATE_CLASS} {cx:.6f} {cy:.6f} {bw:.6f} {bh:.6f}")

    img = _apply_lighting(img)
    # blur to simulate motion / camera quality
    if random.random() < 0.3:
        k = random.choice([3, 5])
        img = cv2.GaussianBlur(img, (k, k), 0)

    return img, labels


def write_split(root: str, split: str, n: int):
    img_dir = os.path.join(root, "images", split)
    lbl_dir = os.path.join(root, "labels", split)
    os.makedirs(img_dir, exist_ok=True)
    os.makedirs(lbl_dir, exist_ok=True)
    print(f"  Generating {n} {split} images…", flush=True)
    for i in range(n):
        img, labels = generate_image(i)
        fname = f"plate_{split}_{i:05d}"
        cv2.imwrite(os.path.join(img_dir, fname + ".jpg"), img, [cv2.IMWRITE_JPEG_QUALITY, 92])
        with open(os.path.join(lbl_dir, fname + ".txt"), "w") as f:
            f.write("\n".join(labels))
        if (i + 1) % 100 == 0:
            print(f"    {i+1}/{n}", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", default="datasets/plates")
    parser.add_argument("--train", type=int, default=800)
    parser.add_argument("--val",   type=int, default=200)
    args = parser.parse_args()

    root = os.path.abspath(args.root)
    write_split(root, "train", args.train)
    write_split(root, "val",   args.val)

    yaml_path = os.path.join(root, "plates.yaml")
    with open(yaml_path, "w") as f:
        f.write(f"""\
path: {root}
train: images/train
val:   images/val

nc: 1
names:
  0: license_plate
""")
    print(f"\nDataset ready at {root}")
    print(f"YAML: {yaml_path}")


if __name__ == "__main__":
    main()

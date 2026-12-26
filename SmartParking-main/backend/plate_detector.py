"""
Two-stage license plate recognition pipeline:
  Stage 1 — YOLOv8 plate detector:  locates plate bounding box in the full frame
  Stage 2 — EasyOCR:                reads the text from the tight plate crop

Falls back gracefully to single-stage (crop-only EasyOCR) when the
plate_detector model is not available.
"""
from __future__ import annotations

import os
import logging
from typing import Optional

import cv2
import numpy as np

logger = logging.getLogger(__name__)

try:
    from .config import Config as _Config
    _PLATE_DETECTOR_PATH = _Config.PLATE_DETECTOR_PATH
except ImportError:
    try:
        from config import Config as _Config
        _PLATE_DETECTOR_PATH = _Config.PLATE_DETECTOR_PATH
    except ImportError:
        _PLATE_DETECTOR_PATH = os.getenv(
            "PLATE_DETECTOR_PATH",
            os.path.join(os.path.dirname(__file__), "models", "plate_detector.pt"),
        )

_plate_model = None
_detector_available = False


def _load_plate_detector():
    global _plate_model, _detector_available
    if _plate_model is not None:
        return _plate_model
    if not os.path.exists(_PLATE_DETECTOR_PATH):
        logger.info("Plate detector model not found at %s — using crop-only LPR", _PLATE_DETECTOR_PATH)
        _detector_available = False
        return None
    try:
        from ultralytics import YOLO
        _plate_model = YOLO(_PLATE_DETECTOR_PATH)
        _detector_available = True
        logger.info("Plate detector loaded from %s", _PLATE_DETECTOR_PATH)
    except Exception as exc:
        logger.warning("Could not load plate detector: %s", exc)
        _detector_available = False
    return _plate_model


def detect_plates(frame: np.ndarray, conf: float = 0.25) -> list[tuple[int, int, int, int, float]]:
    """
    Run the plate detector on a full frame.
    Returns list of (x1, y1, x2, y2, confidence) tuples.
    """
    model = _load_plate_detector()
    if model is None:
        return []

    try:
        results = model(frame, conf=conf, verbose=False)
        plates = []
        if results and results[0].boxes is not None:
            for box in results[0].boxes:
                x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                c = float(box.conf[0].cpu().numpy())
                plates.append((int(x1), int(y1), int(x2), int(y2), c))
        return plates
    except Exception as exc:
        logger.debug("Plate detection error: %s", exc)
        return []


def read_plate_from_frame(
    frame: np.ndarray,
    vehicle_bbox: Optional[tuple] = None,
    conf_threshold: float = 0.25,
) -> tuple[Optional[str], Optional[float]]:
    """
    Full two-stage LPR on a frame (or vehicle-crop if vehicle_bbox supplied).

    Returns (plate_text, confidence) or (None, None).
    """
    try:
        from lpr import read_plate_with_confidence
    except ImportError:
        from .lpr import read_plate_with_confidence

    h, w = frame.shape[:2]

    # Stage 1 — detect plate location
    search_area = frame
    offset_x = offset_y = 0

    if vehicle_bbox is not None:
        vx1, vy1, vx2, vy2 = [int(v) for v in vehicle_bbox]
        vx1, vy1 = max(0, vx1), max(0, vy1)
        vx2, vy2 = min(w, vx2), min(h, vy2)
        search_area = frame[vy1:vy2, vx1:vx2]
        offset_x, offset_y = vx1, vy1

    plates = detect_plates(search_area, conf=conf_threshold)

    if plates:
        # use highest-confidence plate
        plates.sort(key=lambda p: p[4], reverse=True)
        px1, py1, px2, py2, _ = plates[0]
        # absolute coords
        px1 += offset_x; py1 += offset_y
        px2 += offset_x; py2 += offset_y
        px1, py1 = max(0, px1), max(0, py1)
        px2, py2 = min(w, px2), min(h, py2)
        crop = frame[py1:py2, px1:px2]
    elif vehicle_bbox is not None:
        # Stage-1 missed — fall back to bottom-centre of vehicle box
        vx1, vy1, vx2, vy2 = [int(v) for v in vehicle_bbox]
        bw, bh = vx2 - vx1, vy2 - vy1
        cx1 = int(vx1 + bw * 0.2); cx2 = int(vx2 - bw * 0.2)
        cy1 = int(vy1 + bh * 0.55); cy2 = int(vy1 + bh * 0.95)
        cx1, cy1 = max(0, cx1), max(0, cy1)
        cx2, cy2 = min(w, cx2), min(h, cy2)
        crop = frame[cy1:cy2, cx1:cx2]
    else:
        crop = search_area

    if crop is None or crop.size == 0:
        return None, None

    # Stage 2 — OCR
    return read_plate_with_confidence(crop, confidence_threshold=0.2)

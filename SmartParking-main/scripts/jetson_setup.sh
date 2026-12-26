#!/usr/bin/env bash
# =============================================================================
# SmartParking — NVIDIA Jetson Edge Deployment Setup
# Tested on: Jetson Orin NX / AGX Orin (JetPack 6.x, Ubuntu 22.04)
# =============================================================================
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "======================================="
echo " SmartParking Jetson Setup"
echo " JetPack version: $(cat /etc/nv_tegra_release 2>/dev/null | head -1 || echo 'unknown')"
echo "======================================="

# 1. System dependencies
sudo apt-get update -qq
sudo apt-get install -y --no-install-recommends \
    python3-pip python3-dev python3-opencv \
    libgstreamer1.0-dev libgstreamer-plugins-base1.0-dev \
    gstreamer1.0-tools gstreamer1.0-plugins-good \
    gstreamer1.0-plugins-bad gstreamer1.0-libav \
    v4l-utils

# 2. Python virtual environment
python3 -m pip install --upgrade pip virtualenv
python3 -m virtualenv "$REPO_DIR/.venv"
source "$REPO_DIR/.venv/bin/activate"

# 3. PyTorch for Jetson (from NVIDIA wheels — adjust URL for your JetPack version)
JETPACK_VER=$(python3 -c "import subprocess; r=subprocess.run(['dpkg','-l','nvidia-jetpack'],capture_output=True,text=True); print(r.stdout.split()[9] if 'nvidia-jetpack' in r.stdout else '6.0')" 2>/dev/null || echo "6.0")
echo "[INFO] JetPack version detected: $JETPACK_VER"

# Use pre-built PyTorch wheel from Jetson Zoo
PY_VER=$(python3 -c "import sys; print(f'{sys.version_info.major}{sys.version_info.minor}')")
echo "[INFO] Python version: $PY_VER"

pip3 install --no-cache-dir \
    "https://developer.download.nvidia.com/compute/redist/jp/v60/pytorch/torch-2.3.0+nv24.4-cp310-cp310-linux_aarch64.whl" \
    || echo "[WARN] Could not install Jetson PyTorch wheel — falling back to CPU torch"

pip3 install --no-cache-dir torchvision

# 4. Install project requirements (skip torch/torchvision from requirements.txt)
pip3 install --no-cache-dir \
    fastapi==0.104.1 \
    uvicorn[standard]==0.24.0 \
    sqlalchemy==2.0.23 \
    pydantic==2.5.0 \
    python-multipart==0.0.6 \
    "numpy<2" \
    pillow \
    openpyxl \
    reportlab \
    easyocr \
    certifi \
    stripe \
    "ultralytics>=8.0.222"

# 5. Export YOLO to TensorRT
echo ""
echo "[INFO] Exporting YOLOv8n to TensorRT (FP16) …"
python3 "$REPO_DIR/scripts/export_tensorrt.py" \
    --model "$REPO_DIR/backend/yolov8n.pt" \
    --imgsz 640 \
    --fp16 \
    --device 0 \
    && echo "[OK] TensorRT engine exported" \
    || echo "[WARN] TensorRT export failed — will use PyTorch inference"

# 6. Set environment for TensorRT engine
ENGINE_FILE="$REPO_DIR/backend/yolov8n.engine"
if [ -f "$ENGINE_FILE" ]; then
    echo "export YOLO_MODEL_PATH=$ENGINE_FILE" >> "$REPO_DIR/.env.jetson"
    echo "[INFO] Set YOLO_MODEL_PATH=$ENGINE_FILE in .env.jetson"
fi

# 7. Systemd service
SERVICE_FILE="/etc/systemd/system/smartparking.service"
sudo tee "$SERVICE_FILE" > /dev/null <<EOF
[Unit]
Description=SmartParking Edge Service
After=network.target

[Service]
Type=simple
User=$USER
WorkingDirectory=$REPO_DIR
EnvironmentFile=-$REPO_DIR/.env.jetson
ExecStart=$REPO_DIR/.venv/bin/python $REPO_DIR/run.py
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable smartparking
echo "[OK] Systemd service installed — start with: sudo systemctl start smartparking"

# 8. GStreamer camera source hint
echo ""
echo "======================================="
echo " Camera source hints for Jetson:"
echo "   CSI camera : nvarguscamerasrc ! ..."
echo "   USB camera : /dev/video0"
echo "   Set VIDEO_SOURCE in .env.jetson"
echo "======================================="
echo "Setup complete."

FROM python:3.10-slim

WORKDIR /app

# System deps for OpenCV
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1-mesa-glx \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN mkdir -p videos exports data backend/models

EXPOSE 8000

ENV PYTHONUNBUFFERED=1

# Run from repo root so backend package imports work
CMD ["uvicorn", "backend.api:app", "--host", "0.0.0.0", "--port", "8000"]

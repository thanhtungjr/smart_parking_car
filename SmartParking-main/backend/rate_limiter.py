"""
Sliding-window in-memory rate limiter.
Usage:
    limiter = RateLimiter()
    @app.post("/login")
    async def login(request: Request):
        limiter.check(request, limit=5, window=60)   # 5 req / 60 s
"""
import time
from collections import defaultdict, deque
from fastapi import HTTPException, Request


class RateLimiter:
    def __init__(self):
        self._windows: dict[str, deque] = defaultdict(deque)

    def _key(self, request: Request, endpoint: str) -> str:
        forwarded = request.headers.get("X-Forwarded-For")
        ip = forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else "unknown")
        return f"{ip}:{endpoint}"

    def check(self, request: Request, limit: int = 60, window: int = 60, endpoint: str = "") -> None:
        key = self._key(request, endpoint or str(request.url.path))
        now = time.monotonic()
        q = self._windows[key]
        # drop timestamps outside the window
        while q and q[0] < now - window:
            q.popleft()
        if len(q) >= limit:
            raise HTTPException(status_code=429, detail="Too many requests. Please slow down.")
        q.append(now)


# Module-level singleton
limiter = RateLimiter()

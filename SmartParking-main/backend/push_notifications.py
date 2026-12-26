"""
Firebase Cloud Messaging (FCM) push notification support.

Set the environment variable FCM_SERVER_KEY to your FCM legacy server key,
or FCM_SERVICE_ACCOUNT_JSON to the path of a service-account JSON file for
the FCM v1 API.  When neither is configured the module degrades gracefully
and notifications are silently queued in the database only.
"""
import json
import os
import logging
from datetime import datetime

logger = logging.getLogger(__name__)

FCM_SERVER_KEY = os.getenv("FCM_SERVER_KEY", "")
_fcm_available = False

try:
    import firebase_admin
    from firebase_admin import credentials, messaging
    _sa_path = os.getenv("FCM_SERVICE_ACCOUNT_JSON", "")
    if _sa_path and os.path.exists(_sa_path):
        cred = credentials.Certificate(_sa_path)
        firebase_admin.initialize_app(cred)
        _fcm_available = True
        logger.info("FCM initialised via service-account JSON")
    elif os.getenv("FCM_SERVER_KEY"):
        _fcm_available = False  # legacy key path not supported via SDK
        logger.info("FCM_SERVER_KEY set but firebase-admin SDK not configured; using HTTP v1 path")
except Exception:
    _fcm_available = False


def send_push(token: str, title: str, body: str, data: dict | None = None) -> bool:
    """Send a single push notification.  Returns True on success."""
    if not token:
        return False

    # --- Firebase Admin SDK (v1 API) ---
    if _fcm_available:
        try:
            msg = messaging.Message(
                notification=messaging.Notification(title=title, body=body),
                data={str(k): str(v) for k, v in (data or {}).items()},
                token=token,
            )
            messaging.send(msg)
            return True
        except Exception as exc:
            logger.warning("FCM send failed: %s", exc)
            return False

    # --- Legacy HTTP key fallback ---
    if FCM_SERVER_KEY:
        try:
            import urllib.request
            payload = json.dumps({
                "to": token,
                "notification": {"title": title, "body": body},
                "data": data or {},
            }).encode()
            req = urllib.request.Request(
                "https://fcm.googleapis.com/fcm/send",
                data=payload,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"key={FCM_SERVER_KEY}",
                },
            )
            with urllib.request.urlopen(req, timeout=5) as resp:
                return resp.status == 200
        except Exception as exc:
            logger.warning("FCM HTTP send failed: %s", exc)
            return False

    return False


def broadcast_push(tokens: list[str], title: str, body: str, data: dict | None = None) -> int:
    """Send to multiple tokens.  Returns count of successful sends."""
    return sum(send_push(t, title, body, data) for t in tokens if t)


# ---------------------------------------------------------------------------
# Convenience helpers
# ---------------------------------------------------------------------------

def notify_slot_available(tokens: list[str], slot_id: str, lot_name: str = "Main Lot") -> int:
    return broadcast_push(
        tokens,
        title="Parking Spot Available",
        body=f"Slot {slot_id} in {lot_name} is now free.",
        data={"type": "slot_available", "slot_id": slot_id, "lot_name": lot_name},
    )


def notify_lot_full(tokens: list[str], lot_name: str = "Main Lot", occupancy: float = 100.0) -> int:
    return broadcast_push(
        tokens,
        title="Lot Full",
        body=f"{lot_name} is {occupancy:.0f}% full. Consider an alternative.",
        data={"type": "lot_full", "lot_name": lot_name, "occupancy": str(occupancy)},
    )


def notify_reservation_confirmed(token: str, code: str, slot_id: str, start: str) -> bool:
    return send_push(
        token,
        title="Reservation Confirmed",
        body=f"Your booking {code} for slot {slot_id} starts at {start}.",
        data={"type": "reservation_confirmed", "code": code, "slot_id": slot_id},
    )


def notify_abandoned_vehicle(tokens: list[str], slot_id: str, duration_min: int) -> int:
    return broadcast_push(
        tokens,
        title="Abandoned Vehicle Alert",
        body=f"Vehicle in slot {slot_id} has been stationary for {duration_min} minutes.",
        data={"type": "abandoned_vehicle", "slot_id": slot_id, "duration_min": str(duration_min)},
    )

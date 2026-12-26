"""
Predictive analytics for SmartParking.

Approach:
  - Aggregate OccupancyHistory into (day-of-week, hour) buckets.
  - Use exponentially-weighted averages to produce a 24-hour forecast.
  - Suggest dynamic pricing from predicted demand.
"""
from __future__ import annotations

import math
from collections import defaultdict
from datetime import datetime, timedelta
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from sqlalchemy.orm import Session


def _occupancy_by_hour(db: "Session") -> dict[tuple[int, int], list[float]]:
    """Return {(weekday, hour): [occupancy_rate, ...]} from OccupancyHistory."""
    try:
        from database import OccupancyHistory
    except ImportError:
        from .database import OccupancyHistory

    cutoff = datetime.utcnow() - timedelta(days=90)
    rows = (
        db.query(OccupancyHistory.timestamp, OccupancyHistory.occupancy_rate)
        .filter(OccupancyHistory.timestamp >= cutoff)
        .all()
    )

    buckets: dict[tuple[int, int], list[float]] = defaultdict(list)
    for ts, rate in rows:
        if ts and rate is not None:
            buckets[(ts.weekday(), ts.hour)].append(float(rate))
    return buckets


def _ewma(values: list[float], alpha: float = 0.3) -> float:
    """Exponentially-weighted moving average of a list (oldest first)."""
    if not values:
        return 0.0
    result = values[0]
    for v in values[1:]:
        result = alpha * v + (1 - alpha) * result
    return result


def predict_occupancy_24h(db: "Session") -> list[dict]:
    """
    Return a list of 24 hourly predictions starting from the next hour.
    Each item: {hour_label, predicted_occupancy, confidence}
    """
    buckets = _occupancy_by_hour(db)
    now = datetime.utcnow()
    predictions = []

    for offset in range(1, 25):
        future = now + timedelta(hours=offset)
        key = (future.weekday(), future.hour)
        samples = buckets.get(key, [])
        if samples:
            predicted = _ewma(samples)
            confidence = min(1.0, len(samples) / 20.0)
        else:
            predicted = 50.0  # neutral default
            confidence = 0.0

        predictions.append({
            "hour_label": future.strftime("%a %H:00"),
            "datetime": future.isoformat() + "Z",
            "predicted_occupancy": round(predicted, 1),
            "confidence": round(confidence, 2),
        })

    return predictions


def suggest_dynamic_pricing(
    db: "Session",
    base_pricing: dict[str, float] | None = None,
) -> dict:
    """
    Return suggested zone prices based on predicted demand.
    Strategy: surge 25 % when predicted > 75 %, discount 20 % when < 30 %.
    """
    if base_pricing is None:
        base_pricing = {"A": 2.0, "B": 1.0, "C": 4.0}

    preds = predict_occupancy_24h(db)
    # Use next-6-hour average
    next_6 = preds[:6]
    avg_occ = sum(p["predicted_occupancy"] for p in next_6) / max(1, len(next_6))

    suggested = {}
    for zone, price in base_pricing.items():
        if avg_occ >= 75.0:
            factor = 1.25
            reason = "high demand"
        elif avg_occ <= 30.0:
            factor = 0.80
            reason = "low demand"
        else:
            factor = 1.0
            reason = "normal demand"
        suggested[zone] = {
            "base_price": price,
            "suggested_price": round(price * factor, 2),
            "factor": factor,
            "reason": reason,
        }

    return {
        "average_occupancy_next_6h": round(avg_occ, 1),
        "zones": suggested,
        "generated_at": datetime.utcnow().isoformat() + "Z",
    }


def peak_hours_summary(db: "Session") -> list[dict]:
    """Return the top-5 busiest (weekday, hour) slots from historical data."""
    buckets = _occupancy_by_hour(db)
    ranked = [
        {
            "weekday": k[0],
            "weekday_name": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][k[0]],
            "hour": k[1],
            "avg_occupancy": round(_ewma(v), 1),
            "sample_count": len(v),
        }
        for k, v in buckets.items()
        if len(v) >= 3
    ]
    ranked.sort(key=lambda x: x["avg_occupancy"], reverse=True)
    return ranked[:10]


def carbon_savings_estimate(db: "Session") -> dict:
    """
    Estimate CO₂ saved by reducing aimless circling.

    Assumptions (conservative, cited in literature):
    - Average driver circles 8.1 minutes to find a spot (Shoup 2006).
    - With real-time guidance: 2 minutes.
    - Average petrol car emits 0.192 kg CO₂ / km.
    - Average speed while circling: 15 km/h.
    """
    try:
        from database import ParkingSession
    except ImportError:
        from .database import ParkingSession

    MINUTES_CIRCLING_WITHOUT = 8.1
    MINUTES_CIRCLING_WITH = 2.0
    SAVED_MINUTES = MINUTES_CIRCLING_WITHOUT - MINUTES_CIRCLING_WITH
    KM_PER_MINUTE_AT_15 = 15.0 / 60.0
    KG_CO2_PER_KM = 0.192

    total_sessions = db.query(ParkingSession).count()
    saved_km = total_sessions * SAVED_MINUTES * KM_PER_MINUTE_AT_15
    saved_kg_co2 = saved_km * KG_CO2_PER_KM
    trees_equivalent = saved_kg_co2 / 21.77  # 1 tree absorbs ~21.77 kg CO₂/yr

    return {
        "total_parking_sessions": total_sessions,
        "avg_circling_saved_minutes": SAVED_MINUTES,
        "total_km_saved": round(saved_km, 2),
        "total_kg_co2_saved": round(saved_kg_co2, 2),
        "equivalent_trees_per_year": round(trees_equivalent, 1),
        "methodology": "Shoup 2006; avg 15 km/h circling speed; 0.192 kg CO₂/km",
    }


def cost_analysis(total_slots: int = 50) -> dict:
    """
    Compare deployment cost of SmartParking vs traditional parking management.
    All figures are illustrative USD estimates.
    """
    traditional = {
        "human_attendants_annual": total_slots * 2 * 35000,  # 2 FTEs per 50 slots
        "physical_signage_setup": 15000,
        "manual_payment_processing": total_slots * 500,
        "total_year_1": 0,
    }
    traditional["total_year_1"] = (
        traditional["human_attendants_annual"]
        + traditional["physical_signage_setup"]
        + traditional["manual_payment_processing"]
    )

    smart = {
        "camera_hardware": total_slots * 150,   # ~$150/slot for camera+mount
        "edge_server": 2500,                     # Jetson AGX Orin
        "software_dev_amortised": 8000,
        "cloud_hosting_annual": 1200,
        "maintenance_annual": 2000,
        "total_year_1": 0,
    }
    smart["total_year_1"] = (
        smart["camera_hardware"]
        + smart["edge_server"]
        + smart["software_dev_amortised"]
        + smart["cloud_hosting_annual"]
        + smart["maintenance_annual"]
    )

    savings = traditional["total_year_1"] - smart["total_year_1"]
    roi_years = smart["total_year_1"] / max(1, savings) if savings > 0 else None

    return {
        "total_slots": total_slots,
        "traditional": traditional,
        "smart_parking": smart,
        "annual_savings_usd": round(savings, 2),
        "roi_payback_years": round(roi_years, 1) if roi_years else "N/A (smart costs more at this scale)",
        "additional_revenue_potential": "Dynamic pricing can increase revenue 15–30% (literature estimate)",
    }

"""
Lightweight hash-chain for tamper-proof payment records.

Each block stores:
  - block_index
  - payment_id  (references Transaction / PaymentRecord)
  - amount
  - timestamp
  - prev_hash   (SHA-256 of the previous block's canonical data)
  - block_hash  (SHA-256 of this block's canonical data)

The chain is stored in BlockchainRecord (see database.py).
Verification re-computes every hash and checks continuity.
"""
import hashlib
import json
from datetime import datetime
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from sqlalchemy.orm import Session

GENESIS_HASH = "0" * 64  # sentinel for the first block


def _canonical(block_index: int, payment_id: int | None, amount: float,
               timestamp: str, prev_hash: str) -> str:
    return json.dumps({
        "block_index": block_index,
        "payment_id": payment_id,
        "amount": amount,
        "timestamp": timestamp,
        "prev_hash": prev_hash,
    }, sort_keys=True, separators=(",", ":"))


def _sha256(data: str) -> str:
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


def add_payment_block(db: "Session", payment_id: int | None, amount: float,
                      extra: dict | None = None) -> "BlockchainRecord":  # type: ignore[name-defined]
    """Append a new payment block to the chain and return the record."""
    try:
        from database import BlockchainRecord
    except ImportError:
        from .database import BlockchainRecord

    last = (
        db.query(BlockchainRecord)
        .order_by(BlockchainRecord.block_index.desc())
        .first()
    )
    if last:
        prev_hash = last.block_hash
        block_index = last.block_index + 1
    else:
        prev_hash = GENESIS_HASH
        block_index = 0

    timestamp = datetime.utcnow().isoformat()
    canonical = _canonical(block_index, payment_id, amount, timestamp, prev_hash)
    block_hash = _sha256(canonical)

    record = BlockchainRecord(
        block_index=block_index,
        payment_id=payment_id,
        amount=amount,
        timestamp=datetime.utcnow(),
        prev_hash=prev_hash,
        block_hash=block_hash,
        block_data=json.dumps(extra or {}, separators=(",", ":")),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def verify_chain(db: "Session") -> dict:
    """
    Re-compute all block hashes and check that the chain is intact.
    Returns {valid: bool, length: int, broken_at: int | None, message: str}.
    """
    try:
        from database import BlockchainRecord
    except ImportError:
        from .database import BlockchainRecord

    records = (
        db.query(BlockchainRecord)
        .order_by(BlockchainRecord.block_index)
        .all()
    )

    if not records:
        return {"valid": True, "length": 0, "broken_at": None, "message": "Chain is empty"}

    prev_hash = GENESIS_HASH
    for rec in records:
        canonical = _canonical(
            rec.block_index,
            rec.payment_id,
            float(rec.amount),
            rec.timestamp.isoformat(),
            prev_hash,
        )
        expected_hash = _sha256(canonical)
        if rec.block_hash != expected_hash or rec.prev_hash != prev_hash:
            return {
                "valid": False,
                "length": len(records),
                "broken_at": rec.block_index,
                "message": f"Chain integrity broken at block {rec.block_index}",
            }
        prev_hash = rec.block_hash

    return {
        "valid": True,
        "length": len(records),
        "broken_at": None,
        "message": "Chain integrity verified — all hashes valid",
    }


def serialize_block(rec) -> dict:
    return {
        "block_index": rec.block_index,
        "payment_id": rec.payment_id,
        "amount": float(rec.amount),
        "timestamp": rec.timestamp.isoformat() + "Z" if rec.timestamp else None,
        "prev_hash": rec.prev_hash,
        "block_hash": rec.block_hash,
        "extra": json.loads(rec.block_data) if rec.block_data else {},
    }

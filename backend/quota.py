import asyncio
import time
from contextvars import ContextVar
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from pymongo import ReturnDocument
import stripe
from db import db
from auth import get_current_user, require_admin

router = APIRouter(prefix="/api")
DEFAULTS = {"free_total": 50, "pack_size": 50, "pack_price": 10.0}
PRO_LOOKUP_KEY = "pro_yearly"
# Set per request from the X-Timezone header (see server.py middleware); used for local dates.
current_tz: ContextVar[str | None] = ContextVar("current_tz", default=None)
# A dict the middleware creates per request; consume() fills free_left (Magic left in total) for the X-Magic-Free-Left header.
quota_note: ContextVar[dict | None] = ContextVar("quota_note", default=None)
_price_cache: dict = {}


class QuotaExceeded(Exception):
    def __init__(self, info: dict):
        self.info = info


async def quota_exceeded_handler(_: Request, exc: QuotaExceeded):
    i = exc.info
    return JSONResponse(status_code=429, content={
        "detail": f"You've used all your Magic generations. Buy +{i['pack_size']} more for {i['price_text']}.",
        "code": "daily_limit", **i})


def _pro_price():
    data = stripe.Price.list(lookup_keys=[PRO_LOOKUP_KEY], active=True, limit=1).data
    return data[0] if data else None


async def pro_currency() -> tuple[str, str | None]:
    if _price_cache.get("at", 0) > time.time() - 600:
        return _price_cache["value"]
    p = await asyncio.to_thread(_pro_price)
    value = ((p.currency if p else "nzd"), (p.get("tax_behavior") if p else None))
    _price_cache.update(at=time.time(), value=value)
    return value


def price_text(amount: float, currency: str) -> str:
    sym = {"nzd": "NZ$", "usd": "US$", "aud": "A$", "gbp": "£", "eur": "€", "cad": "CA$"}.get(currency.lower(), f"{currency.upper()} ")
    return f"{sym}{amount:g}" if amount == int(amount) else f"{sym}{amount:.2f}"


async def get_settings() -> dict:
    doc = await db.app_settings.find_one({"key": "magic_quota"}, {"_id": 0, "key": 0}) or {}
    return {**DEFAULTS, **{k: doc[k] for k in DEFAULTS if k in doc}}


def local_today(tz: str | None = None) -> str:
    tz = tz or current_tz.get()
    try:
        zone = ZoneInfo(tz) if tz else timezone.utc
    except Exception:
        zone = timezone.utc
    return datetime.now(zone).date().isoformat()


async def _fresh(user_id: str) -> dict:
    """Creates the usage doc if needed. Everyone gets the free Magic once (accounts from the old daily limit start fresh)."""
    await db.magic_quota.update_one({"user_id": user_id}, {"$setOnInsert": {"free_used": 0, "purchased_allowance": 0}}, upsert=True)
    await db.magic_quota.update_one({"user_id": user_id, "free_used": {"$exists": False}}, {"$set": {"free_used": 0}})
    return await db.magic_quota.find_one({"user_id": user_id}, {"_id": 0})


def packs(s: dict, currency: str) -> list:
    return [{"id": "small", "size": s["pack_size"], "price": s["pack_price"], "price_text": price_text(s["pack_price"], currency)}]


def _left(s: dict, doc: dict) -> int:
    return max(0, s["free_total"] - int(doc.get("free_used", 0))) + int(doc.get("purchased_allowance", 0))


async def status(user_id: str) -> dict:
    s, doc = await get_settings(), await _fresh(user_id)
    bought = int(doc.get("purchased_allowance", 0))
    free_left, total = max(0, s["free_total"] - int(doc.get("free_used", 0))), _left(s, doc)
    currency, _ = await pro_currency()
    # "X of Y left": Y is the free allowance until the first top-up, then the balance straight after the last top-up.
    return {**s, "free_left": free_left, "purchased_allowance": bought, "left": total, "of": max(total, int(doc.get("fill") or s["free_total"])),
            "fish_free_left": max(0, FREE_FISH - int(doc.get("fish_free_used", 0))), "fish_free_total": FREE_FISH,
            "currency": currency, "price_text": price_text(s["pack_price"], currency), "packs": packs(s, currency)}


def _note_left(s: dict, doc: dict):
    note = quota_note.get()
    if note is not None and doc:
        note["free_left"] = _left(s, doc)


async def consume(user_id: str) -> str:
    """Takes one Magic generation: the free allowance first, then purchased allowance. Returns the source used."""
    s = await get_settings()
    await _fresh(user_id)
    doc = await db.magic_quota.find_one_and_update({"user_id": user_id, "free_used": {"$lt": s["free_total"]}}, {"$inc": {"free_used": 1}},
                                                   return_document=ReturnDocument.AFTER)
    if doc:
        _note_left(s, doc)
        return "free"
    doc = await db.magic_quota.find_one_and_update({"user_id": user_id, "purchased_allowance": {"$gt": 0}}, {"$inc": {"purchased_allowance": -1}},
                                                   return_document=ReturnDocument.AFTER)
    if doc:
        _note_left(s, doc)
        return "purchased"
    raise QuotaExceeded(await status(user_id))


FREE_FISH = 5


async def consume_fish(user_id: str) -> str:
    """Free plan Magic Fish Whisperer: 5 free scans, then only topped-up Magic (or Pro)."""
    s = await get_settings()
    await _fresh(user_id)
    doc = await db.magic_quota.find_one_and_update({"user_id": user_id, "$or": [{"fish_free_used": {"$exists": False}}, {"fish_free_used": {"$lt": FREE_FISH}}]},
                                                   {"$inc": {"fish_free_used": 1}}, return_document=ReturnDocument.AFTER)
    if doc:
        return "fish_free"
    doc = await db.magic_quota.find_one_and_update({"user_id": user_id, "purchased_allowance": {"$gt": 0}}, {"$inc": {"purchased_allowance": -1}},
                                                   return_document=ReturnDocument.AFTER)
    if doc:
        _note_left(s, doc)
        return "purchased"
    info = await status(user_id)
    raise QuotaExceeded({**info, "pro_offer": True, "detail": f"You've used your {FREE_FISH} free Magic Fish Whisperer scans. Buy +{s['pack_size']} more Magic for {info['price_text']}, or upgrade to Pro."})


async def refund(user_id: str, source: str):
    note = quota_note.get()
    if note is not None:
        note.pop("free_left", None)
    if source == "fish_free":
        await db.magic_quota.update_one({"user_id": user_id, "fish_free_used": {"$gt": 0}}, {"$inc": {"fish_free_used": -1}})
    elif source == "free":
        await db.magic_quota.update_one({"user_id": user_id, "free_used": {"$gt": 0}}, {"$inc": {"free_used": -1}})
    else:
        await db.magic_quota.update_one({"user_id": user_id}, {"$inc": {"purchased_allowance": 1}})


async def left(user_id: str) -> int:
    return (await status(user_id))["left"]


async def credit_topup(session_id: str, meta: dict | None = None) -> bool:
    """Atomically marks a top-up paid and adds its pack once, however many times Stripe or the client confirms it."""
    now = datetime.now(timezone.utc)
    tx = await db.payment_transactions.find_one_and_update(
        {"session_id": session_id, "kind": "magic_topup", "credited": {"$ne": True}},
        {"$set": {"credited": True, "status": "completed", "payment_status": "paid", "updated_at": now}})
    if not tx and meta and meta.get("user_id") and str(meta.get("pack_size", "")).isdigit():
        # Webhook fallback when the checkout's transaction row was never saved: create it already credited, only once.
        res = await db.payment_transactions.update_one({"session_id": session_id}, {"$setOnInsert": {
            "user_id": meta["user_id"], "kind": "magic_topup", "pack_size": int(meta["pack_size"]), "credited": True,
            "status": "completed", "payment_status": "paid", "created_at": now, "updated_at": now}}, upsert=True)
        tx = {"user_id": meta["user_id"], "pack_size": int(meta["pack_size"])} if res.upserted_id else None
    if not tx:
        return False
    await db.magic_quota.update_one({"user_id": tx["user_id"]}, {"$inc": {"purchased_allowance": int(tx["pack_size"])},
                                                                 "$setOnInsert": {"free_used": 0}}, upsert=True)
    doc = await db.magic_quota.find_one({"user_id": tx["user_id"]}, {"_id": 0})
    await db.magic_quota.update_one({"user_id": tx["user_id"]}, {"$set": {"fill": _left(await get_settings(), doc)}})
    return True


@router.get("/magic/quota")
async def my_quota(user: dict = Depends(get_current_user)):
    return await status(user["user_id"])


class QuotaSettingsIn(BaseModel):
    free_total: int = Field(ge=0, le=10000)
    pack_size: int = Field(ge=1, le=1000)
    pack_price: float = Field(ge=1, le=500)


@router.get("/admin/settings/quota")
async def admin_get_quota(_: dict = Depends(require_admin)):
    currency, _t = await pro_currency()
    return {**await get_settings(), "currency": currency}


@router.put("/admin/settings/quota")
async def admin_set_quota(body: QuotaSettingsIn, admin: dict = Depends(require_admin)):
    vals = {k: (round(v, 2) if k.endswith("price") else v) for k, v in body.model_dump(exclude_none=True).items()}
    await db.app_settings.update_one({"key": "magic_quota"}, {"$set": {**vals, "updated_by": admin["email"], "updated_at": datetime.now(timezone.utc).isoformat()}}, upsert=True)
    currency, _t = await pro_currency()
    return {**await get_settings(), "currency": currency}


async def migrate_running_total():
    """One-off switch from the daily limit to the running total: 50 free once, then 50 for 10."""
    if await db.migrations.find_one({"_id": "magic_running_total"}):
        return
    await db.app_settings.update_one({"key": "magic_quota"}, {"$set": {"free_total": 50, "pack_size": 50, "pack_price": 10.0},
                                                             "$unset": {"daily_limit": "", "big_pack_size": "", "big_pack_price": ""}})
    await db.magic_quota.update_many({}, {"$set": {"free_used": 0}, "$unset": {"daily_used": "", "last_reset_date": "", "fill": ""}})
    await db.migrations.insert_one({"_id": "magic_running_total", "at": datetime.now(timezone.utc).isoformat()})

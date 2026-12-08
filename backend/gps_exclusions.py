from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from auth import get_current_user, signed_in_user
from db import db

router = APIRouter(prefix="/api")
OLD_LIST = "Admin - GPS broadcast exclusion users"


def excluded(user: dict) -> bool:
    """My Settings > Privacy Settings: this person broadcasts to their shore contact even on or near land."""
    return bool((user.get("privacy") or {}).get("ignore_300"))


class PrivacyIn(BaseModel):
    ignore_300: bool


@router.put("/me/privacy")
async def set_privacy(p: PrivacyIn, user: dict = Depends(get_current_user)):
    now = datetime.now(timezone.utc).isoformat()
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"privacy.ignore_300": p.ignore_300, "privacy.ignore_300_at": now}})
    return await signed_in_user(user["user_id"])


class FeaturesIn(BaseModel):
    show_sundowners: Optional[bool] = None
    show_list_footer: Optional[bool] = None
    show_fish_icon: Optional[bool] = None
    show_bar_icon: Optional[bool] = None
    show_print_cards: Optional[bool] = None
    show_hide_area: Optional[bool] = None
    show_nav_ask: Optional[bool] = None
    show_weather_photos: Optional[bool] = None
    show_topup: Optional[bool] = None
    show_post_departure: Optional[bool] = None
    show_magic_provisions: Optional[bool] = None
    show_magic_meal_plan: Optional[bool] = None
    show_magic_doctor: Optional[bool] = None
    show_magic_electrical: Optional[bool] = None
    show_magic_engine: Optional[bool] = None
    show_magic_budget: Optional[bool] = None
    show_magic_paper_logs: Optional[bool] = None
    show_magic_passage: Optional[bool] = None


@router.put("/me/features")
async def set_features(f: FeaturesIn, user: dict = Depends(get_current_user)):
    """My Settings > Feature Settings, for this person on every boat."""
    sets = {f"features.{k}": v for k, v in f.model_dump(exclude_none=True).items()}
    if sets:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": sets})
    return await signed_in_user(user["user_id"])


class PrefsIn(BaseModel):
    tide_datum: Optional[Literal["CD", "MSL"]] = None
    show_tides: Optional[bool] = None
    tide_ack_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


@router.put("/me/preferences")
async def set_preferences(p: PrefsIn, user: dict = Depends(get_current_user)):
    """My Settings > User Preferences: tides on or off (off by default), heights above Chart Datum (default) or from Mean Sea Level,
    and the day the tide warning was last ticked (it comes back the next day)."""
    sets = {f"prefs.{k}": v for k, v in p.model_dump(exclude_none=True).items()}
    if sets:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": sets})
    return await signed_in_user(user["user_id"])


async def seed_exclusions():
    """Runs once: the admin exclusion list is replaced by each person's own privacy setting."""
    if await db.migrations.find_one({"_id": "gps_exclusion_list_removed"}):
        return
    await db.list_templates.delete_many({"custom": True, "name": {"$regex": rf"^\s*{OLD_LIST}\s*$", "$options": "i"}})
    await db.migrations.insert_one({"_id": "gps_exclusion_list_removed", "at": datetime.now(timezone.utc).isoformat()})

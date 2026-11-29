# Magic Fish Whisperer "Suggest Something Else..." endpoint: POST /api/ai/fish/{catch_id}/meal (no real AI calls here)
import os
import uuid
from datetime import datetime, timedelta, timezone

import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
PRO = "test_session_pro_1"
PRO_CATCH = "3dfad3dbe79d474c87ef185a83d63b5f"


def _db():
    env = dict(l.strip().split("=", 1) for l in open("/app/backend/.env") if "=" in l and not l.startswith("#"))
    return MongoClient(env["MONGO_URL"].strip('"'))[env["DB_NAME"].strip('"')]


@pytest.fixture(scope="module")
def empty_user():
    """A TEST_ user with no Magic left and one catch of its own."""
    db = _db()
    uid = f"TEST_fishmeal_{uuid.uuid4().hex[:8]}"
    tok = f"TEST_sess_{uuid.uuid4().hex}"
    cid = uuid.uuid4().hex
    now = datetime.now(timezone.utc)
    db.users.insert_one({"user_id": uid, "email": f"{uid.lower()}@example.com", "name": "TEST Fish Meal", "role": "free", "created_at": now.isoformat(),
                         "terms_accepted": True, "auth_provider": "google"})
    db.user_sessions.insert_one({"session_token": tok, "user_id": uid, "created_at": now, "expires_at": now + timedelta(days=1)})
    settings = db.magic_settings.find_one({}) or {}
    db.magic_quota.insert_one({"user_id": uid, "free_used": 10_000, "purchased_allowance": 0, "fish_free_used": 5})
    db.fish_catches.insert_one({"catch_id": cid, "user_id": uid, "is_deleted": False, "created_at": now.isoformat(),
                                "report": {"species": {"common_name": "TEST Snapper"}, "meal": {"name": "TEST meal"}}})
    yield {"uid": uid, "tok": tok, "cid": cid, "settings": settings}
    db.users.delete_one({"user_id": uid})
    db.user_sessions.delete_one({"session_token": tok})
    db.magic_quota.delete_one({"user_id": uid})
    db.fish_catches.delete_one({"catch_id": cid})


def _post(tok, cid, phrase="Curry"):
    return requests.post(f"{BASE_URL}/api/ai/fish/{cid}/meal", json={"phrase": phrase}, cookies={"session_token": tok} if tok else None, timeout=60)


class TestFishMealGuards:
    def test_unauthenticated_401(self):
        r = _post(None, PRO_CATCH)
        assert r.status_code == 401

    def test_bad_catch_id_422(self):
        r = _post(PRO, "not-a-hex-id")
        assert r.status_code == 422

    def test_phrase_too_long_422(self):
        r = _post(PRO, PRO_CATCH, "x" * 201)
        assert r.status_code == 422

    def test_unknown_catch_404(self):
        r = _post(PRO, uuid.uuid4().hex)
        assert r.status_code == 404
        assert r.json()["detail"] == "Catch not found"

    def test_other_users_catch_404(self, empty_user):
        # Pro session asking about the TEST user's catch
        r = _post(PRO, empty_user["cid"])
        assert r.status_code == 404
        # and the TEST user asking about the pro catch
        r = _post(empty_user["tok"], PRO_CATCH)
        assert r.status_code == 404

    def test_no_magic_429_daily_limit_and_meal_unchanged(self, empty_user):
        r = _post(empty_user["tok"], empty_user["cid"])
        assert r.status_code == 429
        assert r.json().get("code") == "daily_limit"
        doc = _db().fish_catches.find_one({"catch_id": empty_user["cid"]})
        assert doc["report"]["meal"]["name"] == "TEST meal"
        q = _db().magic_quota.find_one({"user_id": empty_user["uid"]})
        assert q["purchased_allowance"] == 0


class TestParseMeal:
    def test_parse_meal_unit(self):
        import sys
        sys.path.insert(0, "/app/backend")
        from fish import parse_meal
        m = parse_meal('x {"meal": {"name": "Fishcakes", "meal_type": "brunch", "recipe": "Mix", "ingredients": ["fish", ""]}} y')
        assert m == {"name": "Fishcakes", "meal_type": "dinner", "recipe": "Mix", "ingredients": ["fish"]}
        with pytest.raises(ValueError):
            parse_meal('{"meal": {"name": ""}}')
        with pytest.raises(ValueError):
            parse_meal("no json")

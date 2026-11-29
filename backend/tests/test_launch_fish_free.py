# MFW QR launch (PUT/GET /api/welcome launch) + Free plan Fish Whisperer quota (fish_free_left, consume_fish/refund)
import asyncio
import os
import sys
import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
sys.path.insert(0, "/app/backend")
MONGO = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
DB = MONGO[os.environ.get("DB_NAME", "test_database")]


def sess(token):
    s = requests.Session()
    s.cookies.set("session_token", token)
    s.headers.update({"Content-Type": "application/json", "Origin": BASE_URL})
    return s


@pytest.fixture
def welcome_backup():
    docs = {u["user_id"]: u.get("welcome") for u in DB.users.find({"user_id": {"$in": ["test-user-pro", "test-user-free"]}}, {"user_id": 1, "welcome": 1})}
    yield
    for uid, w in docs.items():
        if w is None:
            DB.users.update_one({"user_id": uid}, {"$unset": {"welcome": ""}})
        else:
            DB.users.update_one({"user_id": uid}, {"$set": {"welcome": w}})


class TestWelcomeLaunch:
    def test_get_welcome_has_launch_and_auto(self):
        r = sess("test_session_pro_1").get(f"{BASE_URL}/api/welcome")
        assert r.status_code == 200
        d = r.json()
        assert "launch" in d and "auto" in d
        assert isinstance(d["auto"], bool)

    def test_put_launch_fish_sets_launch_home_set_auto_false(self, welcome_backup):
        s = sess("test_session_free_1")
        DB.users.update_one({"user_id": "test-user-free"}, {"$unset": {"welcome.launch": "", "welcome.home_set": ""}})
        r = s.put(f"{BASE_URL}/api/welcome", json={"launch": "fish"})
        assert r.status_code == 200 and r.json()["ok"] is True
        d = s.get(f"{BASE_URL}/api/welcome").json()
        assert d["launch"] == "fish"
        assert d["auto"] is False
        assert d["home_set"] is True
        u = DB.users.find_one({"user_id": "test-user-free"})
        assert u["welcome"]["launch"] == "fish" and u["welcome"]["home_set"] is True

    def test_put_launch_invalid_rejected(self):
        r = sess("test_session_pro_1").put(f"{BASE_URL}/api/welcome", json={"launch": "bogus"})
        assert r.status_code == 422

    def test_welcome_requires_auth(self):
        assert requests.get(f"{BASE_URL}/api/welcome").status_code == 401


class TestFishQuota:
    def test_quota_has_fish_free_fields(self):
        r = sess("test_session_free_1").get(f"{BASE_URL}/api/magic/quota")
        assert r.status_code == 200
        d = r.json()
        assert d["fish_free_total"] == 5
        assert 0 <= d["fish_free_left"] <= 5

    def test_consume_fish_unit(self):
        # Direct unit check on a throwaway user id: 5 fish_free, then QuotaExceeded with pro_offer (no purchased allowance), refund restores one.
        import quota
        uid = "TEST_fish_quota_user"

        async def run():
            DB.magic_quota.delete_many({"user_id": uid})
            try:
                srcs = [await quota.consume_fish(uid) for _ in range(5)]
                assert srcs == ["fish_free"] * 5
                with pytest.raises(quota.QuotaExceeded) as ei:
                    await quota.consume_fish(uid)
                info = ei.value.info
                assert info["pro_offer"] is True and "5 free Magic Fish Whisperer scans" in info["detail"] and info["packs"]
                r = await quota.quota_exceeded_handler(None, ei.value)
                import json as _j
                body = _j.loads(r.body)
                assert r.status_code == 429 and body["code"] == "daily_limit" and body["pro_offer"] is True and "Fish Whisperer" in body["detail"]
                st = await quota.status(uid)
                assert st["fish_free_left"] == 0
                await quota.refund(uid, "fish_free")
                st = await quota.status(uid)
                assert st["fish_free_left"] == 1
                return info
            finally:
                DB.magic_quota.delete_many({"user_id": uid})
        try:
            info = asyncio.run(run())
        except ModuleNotFoundError:
            pytest.skip("backend modules not importable")
        print("QuotaExceeded info:", str(info)[:300])

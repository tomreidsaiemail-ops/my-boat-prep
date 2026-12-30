import asyncio
import logging
import math
import time
from collections import OrderedDict

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from auth import get_current_user
from land import HEADERS
from my_places import my_place_names
from water_map import land_parts, shore_water, water_path

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api")
_calls: dict = {}
PER_10_MIN = 300  # each check reads a few map tiles, so keep it fair to the free tile server


class LineIn(BaseModel):
    line: list[list[float]] = Field(min_length=2, max_length=80)


def _limit(user: dict):
    now = time.monotonic()
    recent = [t for t in _calls.get(user["user_id"], []) if now - t < 600]
    if len(recent) >= PER_10_MIN:
        raise HTTPException(status_code=429, detail="That's a lot of route checks in a short time. Wait a few minutes.")
    _calls[user["user_id"]] = recent + [now]


@router.post("/sea-check")
async def sea_check(body: LineIn, user: dict = Depends(get_current_user)):
    """Route Planning map: which straight parts of a leg (pins and the skipper's waypoints) cross land,
    against OpenStreetMap's coastline and water outlines (the same ones routes are drawn with)."""
    _limit(user)
    try:
        return {"land": await land_parts(body.line)}
    except Exception as e:  # noqa: BLE001
        log.warning("Sea check failed: %r", e)
        raise HTTPException(status_code=503, detail="Couldn't read the map to check for land. Try again shortly.") from e


@router.post("/sea-route")
async def sea_route(body: LineIn, user: dict = Depends(get_current_user)):
    """Waypoints that take a leg from its first to last point over the water (none needed when the straight line is clear):
    A* over a water grid that keeps 10 m off the shore where it can, straightened, smoothed and checked."""
    _limit(user)
    try:
        path, land = await water_path(body.line[0], body.line[-1])
    except (httpx.HTTPError, ValueError) as e:
        log.warning("Sea route failed: %r", e)
        raise HTTPException(status_code=503, detail="Couldn't load the map to plan around land. Try again shortly.") from e
    return {"path": []} if path == [] else {"path": path, "land": land} if path else {"path": None}


class MendIn(BaseModel):
    line: list[list[float]] = Field(min_length=2, max_length=80)
    seg: int = Field(ge=0, le=78)
    tap: list[float] = Field(min_length=2, max_length=2)


@router.post("/sea-mend")
async def sea_mend(body: MendIn, user: dict = Depends(get_current_user)):
    """A tap on a red (over land) part of a leg: a waypoint goes on the nearest water off the shore,
    and the line either side of it is re-drawn over the water. Returns the leg's new waypoints."""
    _limit(user)
    line, j = body.line, body.seg
    if j >= len(line) - 1:
        raise HTTPException(status_code=400, detail="That part of the line wasn't found")
    try:
        w = await shore_water(*body.tap)
        if not w:
            raise HTTPException(status_code=404, detail="No water found near that tap. Drag a handle out over the water instead.")
        before, _ = await water_path(line[j], w)
        after, _ = await water_path(w, line[j + 1])
    except (httpx.HTTPError, ValueError) as e:
        log.warning("Sea mend failed: %r", e)
        raise HTTPException(status_code=503, detail="Couldn't load the map to plan around land. Try again shortly.") from e
    out = line[:j + 1] + (before or []) + [w] + (after or []) + line[j + 1:]
    if len(out) > 80:
        raise HTTPException(status_code=400, detail="This leg has too many waypoints. Double-tap some to remove them first.")
    return {"path": out[1:-1]}


_names: OrderedDict = OrderedDict()  # (lat, lon) to 3 places -> {"names": map names nearest first, "deep": all sources asked}
_name_lock = asyncio.Lock()
_name_at = [0.0]


@router.get("/place-name")
async def place_name(lat: float, lon: float, boat_id: str = Query("", max_length=40), skip: list[str] = Query([]), user: dict = Depends(get_current_user)):
    """The nearest bay, headland, marina or place name for a map tap, e.g. "Off Cape Terawhiti" (blank when OpenStreetMap has none).
    The skipper's own name for a point within about 500 m comes first. skip: names already suggested (Try another name), so a
    different one comes back. Map names are cached, and at most one lookup a second, as Nominatim asks."""
    _limit(user)
    seen = {s.strip().lower() for s in skip[:20] if s.strip()}

    def fresh(names):
        return next((n for n in names if n and n.strip().lower() not in seen), "")
    mine = fresh(await my_place_names(user["user_id"], boat_id, lat, lon))
    if mine:
        return {"name": mine, "mine": True}
    key = (round(lat, 3), round(lon, 3))
    got = _names.get(key)
    if got and fresh(got["names"]):
        return {"name": fresh(got["names"])}
    if got and got["deep"]:
        return {"name": ""}
    async with _name_lock:
        wait = 1.1 - (time.monotonic() - _name_at[0])
        if wait > 0:
            await asyncio.sleep(wait)
        names = await _lookup(lat, lon, key, deep=bool(seen))
        _name_at[0] = time.monotonic()  # a lookup can make several Nominatim calls: the next one waits a second after the last
        return {"name": fresh(names)}


# Nearby named coast features; a tap within NEAR_M of one (or inside its outline) is "at" it, else "Off" it.
COAST_TAGS = ("natural:bay", "natural:cape", "natural:peninsula", "natural:beach", "natural:reef", "place:island", "place:islet", "leisure:marina")
NEAR_M = {"bay": 800, "marina": 300, "beach": 120}


NOM = "nominatim.openstreetmap.org"
_down: dict = {}  # map server -> when to try it again after it refused or rate-limited this server


async def _fetch(client: httpx.AsyncClient, host: str, path: str, params, pause: bool = False) -> httpx.Response:
    """A map server call that backs off when the server refuses or blocks us, so the block can lift."""
    if time.monotonic() < _down.get(host, 0):
        raise ValueError(f"{host} backing off")
    if pause:
        await asyncio.sleep(1.1)  # Nominatim asks for one lookup a second
    try:
        r = await client.get(f"https://{host}{path}", params=params)
    except httpx.TransportError:
        _down[host] = time.monotonic() + 120
        raise
    if r.status_code in (403, 429, 629) or r.status_code >= 500:
        _down[host] = time.monotonic() + 300
        log.warning("%s answered %s, backing off for 5 minutes", host, r.status_code)
        raise ValueError(f"{host} {r.status_code}")
    return r


def _metres(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    dy = math.radians(lat2 - lat1) * 6371000
    dx = math.radians(lon2 - lon1) * 6371000 * math.cos(math.radians((lat1 + lat2) / 2))
    return math.hypot(dx, dy)


async def _coast_names(client: httpx.AsyncClient, lat: float, lon: float) -> list:
    """Bays, headlands, beaches, islands and marinas within 10 km, nearest first (Photon, built on OpenStreetMap)."""
    params = [("lat", lat), ("lon", lon), ("limit", 8), ("radius", 10)] + [("osm_tag", t) for t in COAST_TAGS]
    r = await _fetch(client, "photon.komoot.io", "/reverse", params)
    if r.status_code != 200:
        raise ValueError(f"Photon {r.status_code}")
    found = []
    for f in r.json().get("features") or []:
        p, (flon, flat) = f.get("properties") or {}, f["geometry"]["coordinates"]
        if p.get("name"):
            found.append((_metres(lat, lon, flat, flon), p))
    out = []
    for d, p in sorted(found, key=lambda x: x[0]):
        ext = p.get("extent")  # [west, north, east, south] for outlined features
        inside = bool(ext) and ext[0] <= lon <= ext[2] and ext[3] <= lat <= ext[1]
        out.append(p["name"] if inside or d <= NEAR_M.get(p.get("osm_value"), 0) else f"Off {p['name']}")
    return out


COAST_TYPES = {"marina", "bay", "cape", "peninsula", "beach", "reef", "island", "islet"}


async def _nominatim_coast(client: httpx.AsyncClient, lat: float, lon: float) -> str:
    """When Photon can't be reached: the marina, bay, headland, beach or island Nominatim finds at street level, same "Off" rule."""
    r = await _fetch(client, NOM, "/reverse", {"format": "jsonv2", "lat": lat, "lon": lon, "zoom": 18, "layer": "poi,natural"})
    d = r.json() if r.status_code == 200 else {}
    if not d.get("name") or d.get("type") not in COAST_TYPES:  # then a marina within about 500 m, the usual departing point
        box = f"{lon - 0.006},{lat + 0.0045},{lon + 0.006},{lat - 0.0045}"
        r = await _fetch(client, NOM, "/search", {"format": "jsonv2", "q": "marina", "viewbox": box, "bounded": 1, "limit": 1}, pause=True)
        d = next((m for m in (r.json() if r.status_code == 200 else []) if m.get("type") == "marina" and m.get("name")), {})
        if not d:
            return ""
    bb = [float(x) for x in d.get("boundingbox") or []]  # south, north, west, east
    inside = len(bb) == 4 and bb[0] <= lat <= bb[1] and bb[2] <= lon <= bb[3]
    near = _metres(lat, lon, float(d["lat"]), float(d["lon"])) <= NEAR_M.get(d["type"], 0)
    return d["name"] if inside or near else f"Off {d['name']}"


async def _lookup(lat: float, lon: float, key: tuple, deep: bool = False) -> list:
    """Map names for a tap, nearest coast feature first. deep (Try another name): the bay or sea and the nearby
    place names are asked for too, even when coast names were found."""
    got = _names.get(key)
    names, asked = list(got["names"]) if got else [], False

    def add(*ns):
        for n in ns:
            if n and n.lower() not in {x.lower() for x in names}:
                names.append(n)
    try:
        async with httpx.AsyncClient(headers=HEADERS, timeout=10) as client:
            if not got:
                try:
                    add(*await _coast_names(client, lat, lon))
                except (httpx.HTTPError, ValueError, KeyError, TypeError):
                    log.warning("Coast name lookup failed for %s, trying Nominatim", key)
                    try:
                        asked = True
                        add(await _nominatim_coast(client, lat, lon))
                    except (httpx.HTTPError, ValueError, KeyError, TypeError):
                        pass
            if not names or deep:  # far from the coast: the bay, strait or sea it lies in
                r = await _fetch(client, NOM, "/reverse", {"format": "jsonv2", "lat": lat, "lon": lon, "zoom": 16, "layer": "natural"}, pause=asked)
                d = r.json() if r.status_code == 200 else {}
                add(d.get("name") if d.get("type") in ("bay", "strait", "sea", "sound", "fjord") else "")
            if not names or deep:
                r = await _fetch(client, NOM, "/reverse", {"format": "jsonv2", "lat": lat, "lon": lon, "zoom": 14, "addressdetails": 1}, pause=True)
                d = r.json() if r.status_code == 200 else {}
                a = d.get("address") or {}
                add(d.get("name") or "", *[a[k] for k in ("bay", "marina", "harbour", "beach", "island", "hamlet", "village", "suburb", "locality", "town", "city") if a.get(k)])
            deep = deep or got is not None
    except (httpx.HTTPError, ValueError):
        pass
    if names:  # a blank may be a busy map server, so it's asked again next time
        _names[key] = {"names": names, "deep": deep}
    if len(_names) > 2000:
        _names.popitem(last=False)
    return names

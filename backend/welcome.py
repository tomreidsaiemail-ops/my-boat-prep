"""Welcome screen: the questions skippers answer (from the private admin list "Admin - Welcome Screen"), the visits they've made,
and the Global Config line that sends everyone back to Welcome once: "Force Welcome screen visit, <number>"."""
import re
from datetime import datetime, timezone
from typing import Dict, Literal, Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from auth import get_current_user, require_admin
from db import db
from model_vessel import MODEL_BOAT_ID, ensure_model_vessel
from twofa import NO_WELCOME_ANALYTICS, behaves_first, tagged

router = APIRouter(prefix="/api")
LIST_NAME = "Admin - Welcome Screen"
FORCE = re.compile(r"^\s*force welcome screen visit\s*,\s*(\d{1,6})\s*$", re.I)
TOPICS = (("find", r"find anything"), ("crew", r"crew to be better"), ("trip", r"draft a plan"), ("racer", r"racer"),
          ("sell", r"sell my boat|resale"), ("lend", r"lend my boat"), ("fish", r"fishing"), ("provision", r"provisioning"))

LINES = """1. I would like to be able to find anything on my boat easily and quickly.
**Map & scan your boat:** Define zones (like the cockpit, galley, or forward cabin), scan what's inside each cupboard, and locate items anytime—even offline offshore.
**Organize paperwork:** Scan folders or boxes of manuals, receipts, and rigging reports, assign them to a cupboard near your nav station, and find them in seconds.
**Search fast under pressure:** Instantly look up critical gear like *"bolt cutters,"* *"bung,"* *"Raymarine,"* or *"autopilot"* during stressful situations.
2. I would like my crew to be better prepared and safer.
**Pre-trip prep & expectations:** Send prep info, boat rules (toilets, seacocks, holding tanks), and briefing start times via email or WhatsApp days before arrival—freeing up dock time for critical safety checks.
**Role-based virtual walkthroughs:** Assign crew roles early and tailor what they see before boarding (e.g., show technical lockers to an engineer, or galley layouts and cabins to someone handling provisioning).
**Targeted safety & liability sign-off:** Give new crew detailed safety walkthroughs and hazard warnings in advance without boring experienced sailors, then have them sign off to confirm they've been briefed.
**Guided emergency Mayday calls:** Assign a **"Radio Operator"** role with a quick GPS button and a pre-filled Mayday script (including boat details and coordinates) so crew can broadcast from the main VHF while you handle the emergency.
3. I would like to draft a plan for a trip quickly, and keep my crew in the loop with my rough plan.
3.1 *(Even for crew without your weather routing or passage planning software)*
**Plans for every trip type:** Create quick drafts—complete with crew safety features—for day sails, overnighters, flexible cruising (easily add or drop legs for weather or fishing spots), and ocean passages.
**Shareable crew details:** Send rough plans, provisioning lists, and checklists to your crew alongside your preferred weather and routing tools.
**Track essentials & logs:** Monitor fuel, water, and LPG levels, and automatically record everything into a single, collapsed summary line in your ship's log.
**Live shore tracking:** Share a live map so a shore contact always knows your location.
4. I'm interested in Trip Provisioning.
**Delegate shopping:** Assign provisioning tasks to crew so you aren't always doing—or paying for—all the shopping yourself.
**Customizable meal plans:** Start with built-in meal ideas and easily add, edit, or remove your own.
**Smart shopping lists:** Auto-generate a list based on your meal plan, crew size, and current onboard inventory to prevent duplicate buys.
**Onboard cocktail ideas:** Discover what cocktails you can mix using what's already on board.
5. I'm a racer interested in boat weight, maintenance schedules, and crew safety.
**Auto-loaded rigging inventory:** Pre-populate your deck rigging based on your boat's make, model, and year—with full freedom to add, rename, or remove modified components.
**Maintenance & ship's log:** Set reminders for upcoming inspections and automatically record engine, electrical, and rigging service history in your ship's log.
**Weight tracking:** View the combined weight of everything on board alongside estimated crew weights.
**Quick committee sign-on:** Email critical crew details directly to the committee boat for emergency readiness.
6. I want to maximize my boat's resale value.
**Showcase your inventory:** Easily display everything included with the boat.
**Verify maintenance:** Attach complete engine, electrical, and rigging service histories to build buyer trust.
**Pre-sale checklist:** Follow a step-by-step checklist of everything to cover before listing.
**Private ownership transfer:** Hand over the boat's profile to the new owner while automatically redacting logs and excluding your personal trips and crew details.
7. I would like to lend my boat out.
**Easy onboarding:** Give your temporary skipper full access to your **myboatprep** inventory so they can find anything on board.
**Selective log syncing:** Choose which ship's logs and to-do items to keep when the boat is returned.
**Protected master copy:** Prevent changes to your original boat profile while easily comparing the boat's condition before and after the trip.
8. I'm into fishing and would like to know what I've caught, and what the local rules and regs are.
I'd like to share photos of my fish with how much it weighs to my friends.
I'd like to record where I caught something""".split("\n")


def topic(question: str) -> str:
    return next((k for k, pat in TOPICS if re.search(pat, question, re.I)), "")


def welcome_no(user: dict) -> list:
    return [k for k, v in ((user.get("welcome") or {}).get("answers") or {}).items() if v == "no"]


async def _lines(name: str) -> list:
    d = await db.list_templates.find_one({"custom": True, "name": {"$regex": rf"^\s*{re.escape(name)}\s*$", "$options": "i"}}, {"_id": 0, "items": 1})
    return [str(i.get("label") or "").strip() for i in (d or {}).get("items") or [] if str(i.get("label") or "").strip()]


async def force_number() -> int:
    for line in await _lines("Admin - Global Config"):
        m = FORCE.match(line)
        if m:
            return int(m.group(1))
    return 1


def questions(lines: list) -> list:
    """"1. Question" lines start a question; "3.1 (...)" is a note under it; every other line is one of its bullets."""
    out = []
    for line in lines:
        q = re.match(r"^(\d+)\.\s+(.+)$", line)
        note = re.match(r"^\d+\.\d+\s+(.+)$", line)
        if q:
            out.append({"key": topic(q.group(2)) or f"q{q.group(1)}", "text": q.group(2), "notes": [], "bullets": []})
        elif out:
            out[-1]["notes" if note else "bullets"].append(note.group(1) if note else line)
    return out


async def is_skipper(user: dict) -> bool:
    """Invited crew (crew on someone's boat, no named boat of their own) and shore-only contacts aren't skippers."""
    if user.get("shore_only"):
        return False
    uid = user["user_id"]
    if await db.user_boats.find_one({"owner_id": uid, "model": {"$ne": True}, "boat.vessel": {"$regex": r"\S"}}, {"_id": 1}):
        return True
    return not await db.user_boats.find_one({"crew": uid}, {"_id": 1})


@router.get("/welcome")
async def get_welcome(user: dict = Depends(get_current_user)):
    w = user.get("welcome") or {}
    n = await force_number()
    visits = w.get("visits") or []
    qs = questions(await _lines(LIST_NAME))
    answers = w.get("answers") or {}
    complete = bool(w.get("mv_ack")) and all(q["key"] in answers for q in qs)
    skipper = await is_skipper(user)
    return {"questions": qs, "force": n, "due": n not in visits, "first": not visits, "answers": answers, "mv_ack": bool(w.get("mv_ack")),
            "section": w.get("section") or "", "complete": complete, "skipper": skipper, "home_set": bool(w.get("home_set")),
            "launch": w.get("launch") or "", "auto": skipper and not w.get("launch") and (not complete or n not in visits)}


@router.post("/me/first-time-reset")
async def first_time_reset(user: dict = Depends(get_current_user)):
    """Tagged ",Behave Like First Time" on ADMIN - 2FA Special Users: the Welcome screen and walkthroughs start again and the
    Model Vessel is a fresh copy. Their own boats, lists and inventory stay as they are; training magic already given isn't given twice."""
    if not await behaves_first(user.get("email")):
        return {"reset": False}
    uid = user["user_id"]
    await db.users.update_one({"user_id": uid}, {"$unset": {"welcome": ""}})
    await db.wizard_progress.update_many({"user_id": uid}, {"$unset": {"finished_at": ""}})
    for coll in ("user_boats", "crew_invites", "trip_archives"):
        await db[coll].delete_many({"owner_id": uid, "boat_id": MODEL_BOAT_ID})
    await ensure_model_vessel(user, None)
    return {"reset": True}


@router.post("/welcome/visited")
async def welcome_visited(user: dict = Depends(get_current_user)):
    n = await force_number()
    await db.users.update_one({"user_id": user["user_id"]}, {"$addToSet": {"welcome.visits": n}})
    return {"ok": True, "visit": n}


class WelcomeIn(BaseModel):
    answers: Optional[Dict[str, Literal["yes", "no"]]] = Field(default=None, max_length=30)
    mv_ack: Optional[bool] = None
    section: Optional[str] = Field(default=None, pattern=r"^[a-z0-9_]{0,20}$")
    home_set: Optional[bool] = None
    launch: Optional[Literal["fish"]] = None


@router.put("/welcome")
async def save_welcome(p: WelcomeIn, user: dict = Depends(get_current_user)):
    now = datetime.now(timezone.utc).isoformat()
    keys = [k for k in (p.answers or {}) if re.fullmatch(r"[a-z0-9_]{1,20}", k)]
    sets = {f"welcome.answers.{k}": p.answers[k] for k in keys}
    sets.update({f"welcome.answered_at.{k}": now for k in keys})
    if p.mv_ack is not None:
        sets["welcome.mv_ack"] = p.mv_ack
    if p.section is not None:
        sets["welcome.section"] = p.section
    if p.home_set is not None:
        sets["welcome.home_set"] = p.home_set
    # The Magic Fish Whisperer QR: that list is home, and Welcome never opens by itself (Help > Welcome still does).
    if p.launch:
        sets.update({"welcome.launch": p.launch, "welcome.home_set": True})
    if sets:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": sets})
    return {"ok": True}


@router.post("/welcome/restart")
async def restart_welcome(user: dict = Depends(get_current_user)):
    """Help > Welcome > Go through Welcome again: clears the answers, the Model Vessel tick and the remembered place."""
    await db.users.update_one({"user_id": user["user_id"]}, {"$unset": {"welcome.answers": "", "welcome.answered_at": "", "welcome.mv_ack": "", "welcome.section": ""}})
    return {"ok": True}


def _all_yes(answers: dict, keys: list) -> bool:
    return bool(keys) and all(answers.get(k) == "yes" for k in keys)


async def interest_stats() -> dict:
    """Admin analytics: how many skippers ticked interested / not interested on each Welcome question, and interested in everything."""
    qs = questions(await _lines(LIST_NAME))
    keys = [q["key"] for q in qs]
    counts = {k: {"yes": 0, "no": 0} for k in keys}
    everything = 0
    skip = await tagged(NO_WELCOME_ANALYTICS)
    async for u in db.users.find({"welcome.answers": {"$exists": True}}, {"_id": 0, "email": 1, "welcome.answers": 1}):
        if (u.get("email") or "").strip().lower() in skip:
            continue
        a = (u.get("welcome") or {}).get("answers") or {}
        for k in keys:
            if a.get(k) in ("yes", "no"):
                counts[k][a[k]] += 1
        everything += _all_yes(a, keys)
    return {"questions": [{"key": q["key"], "text": q["text"], **counts[q["key"]]} for q in qs], "everything": everything}


@router.get("/admin/welcome-interest")
async def welcome_interest_users(key: str = Query(pattern=r"^[a-z0-9_]{1,20}$|^everything$"), answer: Literal["yes", "no"] = "yes", _: dict = Depends(require_admin)):
    """The first 100 skippers to tick interested (or not) on one question, earliest first; 'everything' = interested in every question."""
    keys = [q["key"] for q in questions(await _lines(LIST_NAME))]
    match = {f"welcome.answers.{k}": "yes" for k in keys} if key == "everything" else {f"welcome.answers.{key}": answer}
    if not match:
        return {"total": 0, "users": []}
    rows = []
    skip = await tagged(NO_WELCOME_ANALYTICS)
    async for u in db.users.find(match, {"_id": 0, "name": 1, "email": 1, "welcome.answers": 1, "welcome.answered_at": 1}):
        if (u.get("email") or "").strip().lower() in skip:
            continue
        w = u.get("welcome") or {}
        at = w.get("answered_at") or {}
        when = max((at.get(k) or "" for k in keys), default="") if key == "everything" else at.get(key) or ""
        rows.append({"name": u.get("name") or "", "email": u.get("email") or "", "at": when or None, "everything": _all_yes(w.get("answers") or {}, keys)})
    rows.sort(key=lambda r: (r["at"] is None, r["at"] or ""))
    return {"total": len(rows), "users": rows[:100]}


DROPPED = {"i would never put my details into an app where i could not get the same details back out, and any changes i made also back out.",
           "i want to be able to take my own full back up of what i have on board"}


async def drop_backup_lines():
    """Once (here and in production): the two back-up bullets come off the "find anything" Welcome question."""
    if await db.migrations.find_one({"_id": "welcome_drop_backup_lines_v1"}):
        return
    now = datetime.now(timezone.utc).isoformat()
    q = {"custom": True, "name": {"$regex": rf"^\s*{re.escape(LIST_NAME)}\s*$", "$options": "i"}}
    doc = await db.list_templates.find_one(q, {"_id": 0, "items": 1})
    items = (doc or {}).get("items") or []
    keep = [i for i in items if " ".join(str(i.get("label") or "").lower().split()) not in DROPPED]
    if len(keep) != len(items):
        await db.list_templates.update_one(q, {"$set": {"items": keep, "updated_at": now, "updated_by": "system"}})
    await db.migrations.insert_one({"_id": "welcome_drop_backup_lines_v1", "at": now, "removed": len(items) - len(keep)})


async def seed_welcome():
    """Creates the private "Admin - Welcome Screen" list and the Global Config force line once (here and in production)."""
    if await db.migrations.find_one({"_id": "welcome_screen_seed"}):
        return
    now = datetime.now(timezone.utc).isoformat()
    if not await _lines(LIST_NAME):
        await db.list_templates.insert_one({"list_id": f"tpl_welcome_{now[:10]}", "custom": True, "name": LIST_NAME, "private": True,
                                            "description": "Questions on the Welcome screen. \"1. Question\" starts a question, \"3.1 (note)\" adds a note under it, other lines are its bullets.",
                                            "items": [{"id": n + 1, "label": t} for n, t in enumerate(LINES)], "created_at": now, "updated_at": now, "updated_by": "system"})
    cfg = {"custom": True, "name": {"$regex": r"^\s*admin - global config\s*$", "$options": "i"}}
    doc = await db.list_templates.find_one(cfg, {"_id": 0, "items": 1})
    if doc is not None and not any(FORCE.match(str(i.get("label") or "")) for i in doc.get("items") or []):
        items = doc.get("items") or []
        await db.list_templates.update_one(cfg, {"$set": {"items": [*items, {"id": max([int(i.get("id") or 0) for i in items] or [0]) + 1, "label": "Force Welcome screen visit, 1"}], "updated_at": now}})
    await db.migrations.insert_one({"_id": "welcome_screen_seed", "at": now})


# The old "find anything" bullets and their bold-led replacements (**bold** and *italic* show on the Welcome screen).
FIND_BULLETS = {
    "i'd like to define the zones of my boat, like cockpit, galley, saloon, forward cabin and so on, and then scan what is in those cupboards, and be able to find them, even offshore and disconnected.": LINES[1],
    "i can never find my manuals, receipts and last rigging report, ideally i'd like to be able to scan a folder or a box, and place that in a cupboard around my nav station, and be able to find those too.": LINES[2],
    'i want to be able to search for items like "bolt" cutters, "bung", "raymarine", "autopilot" would be really useful in a stressful situation.': LINES[3],
}


async def refresh_find_bullets():
    """Once (here and in production): the three "find anything" bullets get the new wording; bullets the admin has already changed stay."""
    if await db.migrations.find_one({"_id": "welcome_find_bullets_v1"}):
        return
    now = datetime.now(timezone.utc).isoformat()
    q = {"custom": True, "name": {"$regex": rf"^\s*{re.escape(LIST_NAME)}\s*$", "$options": "i"}}
    doc = await db.list_templates.find_one(q, {"_id": 0, "items": 1})
    items = (doc or {}).get("items") or []
    swapped = 0
    for i in items:
        new = FIND_BULLETS.get(" ".join(str(i.get("label") or "").lower().split()))
        if new:
            i["label"] = new
            swapped += 1
    if swapped:
        await db.list_templates.update_one(q, {"$set": {"items": items, "updated_at": now, "updated_by": "system"}})
    await db.migrations.insert_one({"_id": "welcome_find_bullets_v1", "at": now, "swapped": swapped})


async def _replace_question(mig: str, key: str, title: bool = False):
    """Once (here and in production): a Welcome question's notes and bullets (and its wording, if title) in the admin list become the ones in LINES."""
    if await db.migrations.find_one({"_id": mig}):
        return
    now = datetime.now(timezone.utc).isoformat()
    q = {"custom": True, "name": {"$regex": rf"^\s*{re.escape(LIST_NAME)}\s*$", "$options": "i"}}
    doc = await db.list_templates.find_one(q, {"_id": 0, "items": 1})
    items = (doc or {}).get("items") or []
    labels = [str(i.get("label") or "").strip() for i in items]
    at = _question_at(labels, key)
    if at >= 0:
        end = _question_end(labels, at)
        top = max([int(i.get("id") or 0) for i in items] or [0])
        fresh = [{"id": top + n + 1, "label": t} for n, t in enumerate(seed_lines(key))]
        wording = re.sub(r"^\d+\.\s+", "", LINES[_question_at(LINES, key)])
        head = {**items[at], "label": f"{labels[at].split('.', 1)[0]}. {wording}"} if title else items[at]
        items = [*items[:at], head, *fresh, *items[end:]]
        await db.list_templates.update_one(q, {"$set": {"items": items, "updated_at": now, "updated_by": "system"}})
    await db.migrations.insert_one({"_id": mig, "at": now, "found": at >= 0})


def _question_at(labels: list, key: str) -> int:
    return next((n for n, t in enumerate(labels) if re.match(r"^\d+\.\s+", t) and topic(t) == key), -1)


def _question_end(labels: list, at: int) -> int:
    return next((n for n in range(at + 1, len(labels)) if re.match(r"^\d+\.\s+", labels[n])), len(labels))


def seed_lines(key: str) -> list:
    at = _question_at(LINES, key)
    return LINES[at + 1:_question_end(LINES, at)]


async def refresh_crew_bullets():
    await _replace_question("welcome_crew_bullets_v1", "crew")


async def refresh_trip_bullets():
    await _replace_question("welcome_trip_bullets_v1", "trip")


async def refresh_racer_bullets():
    await _replace_question("welcome_racer_bullets_v1", "racer", title=True)


async def refresh_sell_bullets():
    await _replace_question("welcome_sell_bullets_v1", "sell", title=True)


async def refresh_lend_bullets():
    await _replace_question("welcome_lend_bullets_v1", "lend", title=True)


async def refresh_provision_bullets():
    await _replace_question("welcome_provision_bullets_v1", "provision", title=True)


def _renumber(labels: list) -> list:
    out, n = [], 0
    for t in labels:
        q, note = re.match(r"^\d+\.\s+(.+)$", t), re.match(r"^\d+\.(\d+)\s+(.+)$", t)
        if q:
            n += 1
            out.append(f"{n}. {q.group(1)}")
        else:
            out.append(f"{n}.{note.group(1)} {note.group(2)}" if note else t)
    return out


async def move_provision_after_trip():
    """Once (here and in production): the Trip Provisioning question moves to just after the trip plan question, and the questions are renumbered."""
    if await db.migrations.find_one({"_id": "welcome_move_provision_v1"}):
        return
    now = datetime.now(timezone.utc).isoformat()
    q = {"custom": True, "name": {"$regex": rf"^\s*{re.escape(LIST_NAME)}\s*$", "$options": "i"}}
    doc = await db.list_templates.find_one(q, {"_id": 0, "items": 1})
    items = (doc or {}).get("items") or []
    labels = [str(i.get("label") or "").strip() for i in items]
    p, t = _question_at(labels, "provision"), _question_at(labels, "trip")
    moved = p >= 0 and t >= 0 and p != _question_end(labels, t)
    if moved:
        block = items[p:_question_end(labels, p)]
        rest = [i for i in items if i not in block]
        rl = [str(i.get("label") or "").strip() for i in rest]
        at = _question_end(rl, _question_at(rl, "trip"))
        items = [*rest[:at], *block, *rest[at:]]
        items = [{**i, "label": lab} for i, lab in zip(items, _renumber([str(i.get("label") or "").strip() for i in items]))]
        await db.list_templates.update_one(q, {"$set": {"items": items, "updated_at": now, "updated_by": "system"}})
    await db.migrations.insert_one({"_id": "welcome_move_provision_v1", "at": now, "moved": moved})

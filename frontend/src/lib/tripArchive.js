import { DEFAULT_TRIP, tripBoat, tripLists } from "@/lib/trips";
import { when } from "@/lib/routeNotes";

const hm = (ms) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };

// An archived trip's line in the Ship's Log, removed again if the trip is restored.
export const logLine = (a) => {
  const s = a.stats || {};
  const route = [a.route_start, a.route_dest].filter(Boolean).join(" to ");
  const dates = [a.depart_at && `departed ${when(a.depart_at)}`, a.finish_at && `finished ${when(a.finish_at)}`].filter(Boolean).join(", ");
  const track = s.points ? `${s.distance_nm} nm tracked${s.tracked_from && s.tracked_to ? ` over ${hm(new Date(s.tracked_to) - new Date(s.tracked_from))}` : ""}` : "";
  const crew = (a.crew_names || []).length ? `Crew: ${a.crew_names.join(", ")}` : "No crew listed";
  return [`Trip "${a.name}"${route ? `: ${route}` : ""}`, dates, track, crew, `Checklist ${s.ticked || 0}/${s.total || 0} ticked`].filter(Boolean).join(". ") + ".";
};
export const addLogEntry = (s, a) => ({ ...s, data: { ...s.data, shipsLog: [...(s.data.shipsLog || []), { id: Date.now(), label: logLine(a), checked: false, archive_id: a.archive_id }] } });
export const removeLogEntry = (s, archiveId) => ({ ...s, data: { ...s.data, shipsLog: (s.data.shipsLog || []).filter((i) => i.archive_id !== archiveId) } });
export const statLine = (s = {}) => [`${s.ticked || 0}/${s.total || 0} ticked`, `${s.crew || 0} crew`, s.points ? `${s.distance_nm} nm tracked` : "no GPS path"].join(" · ");
const SNOOZE_KEY = "mbp_trip_done_snooze";
const today = () => new Date().toLocaleDateString("en-CA");
const day = (v, t) => (v && v.length === 10 ? `${v}T${t}` : v);
const iso = (v) => { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null; };

export const tripDetails = (boat, id) => (id === DEFAULT_TRIP
  ? { route_start: boat.route_start || "", route_dest: boat.route_dest || "", weather: boat.weather || {} }
  : boat.trips?.[id] || {});

const withDetails = (boat, id, d) => {
  if (id === DEFAULT_TRIP) return { ...boat, route_start: d.route_start || "", route_dest: d.route_dest || "", weather: d.weather || {} };
  const { [id]: _old, ...rest } = boat.trips || {}; // eslint-disable-line no-unused-vars
  return { ...boat, trips: Object.keys(d).length ? { ...rest, [id]: d } : rest };
};

export const archivePayload = (s, id) => {
  const list = s.registry.find((l) => l.id === id) || { name: "Trip Planning" };
  const w = tripBoat(s.boat, id).weather || {};
  // Named after the trip, with the Trip Planning list as a suffix: "December 27 Tawa Bay - Trip Planning".
  const ev = (w.event_name || "").trim();
  const name = (ev && ev !== list.name ? `${ev} - ${list.name}` : list.name).slice(0, 200);
  return { trip_id: id, name, description: list.description || "", items: s.data[id] || [], details: keptNotes(tripDetails(s.boat, id)),
    depart_at: w.depart_at || "", finish_at: w.finish_at || "", window: { start: iso(day(w.depart_at, "00:00")), end: iso(day(w.finish_at, "23:59")) } };
};

// Leg comments with Archive and log unticked stay out of the archive (and so out of the Ship's Log and Create Similar Trip).
const keptNotes = (d) => {
  const legs = d.weather?.legs;
  if (!legs?.some((l) => l.note_archive === false)) return d;
  return { ...d, weather: { ...d.weather, legs: legs.map(({ note, note_archive, ...l }) => (note_archive === false ? l : { ...l, note })) } }; // eslint-disable-line no-unused-vars
};

// Clean slate: every tick, date, route and weather note on the trip is cleared (crew are taken off on the server).
export const resetTrip = (s, id) => ({
  ...s, boat: { ...withDetails(s.boat, id, {}), ...(s.boat.trip_ended === id ? { trip_ended: "" } : {}), trip_meal_plan: "" },
  data: { ...s.data, [id]: (s.data[id] || []).map(({ checked_by: _c, ...i }) => ({ ...i, checked: false })) }, // eslint-disable-line no-unused-vars
});

const filled = (v) => (Array.isArray(v) ? v.length > 0 : v && typeof v === "object" ? Object.values(v).some(filled) : !!String(v ?? "").trim());
const blankTrip = (s, id) => !(s.data[id] || []).some((i) => i.checked) && !filled(tripDetails(s.boat, id));

// Back into the same list when it's gone or still a clean slate; otherwise into a new copy so the current voyage isn't overwritten.
export const restoreTarget = (s, a) => {
  const list = s.registry.find((l) => l.id === a.trip_id);
  if (!list) return { id: a.trip_id, name: a.name, add: true };
  if (blankTrip(s, a.trip_id)) return { id: a.trip_id, name: list.name };
  return { id: `custom_${Date.now()}`, name: `${a.name} (restored)`.slice(0, 200), add: true };
};

export const restoreTrip = (s, r, to) => ({
  ...s,
  registry: to.add ? [...s.registry, { id: to.id, name: to.name, isSystem: to.id === DEFAULT_TRIP, ...(to.id === DEFAULT_TRIP ? {} : { trip: true }), ...(r.description ? { description: r.description } : {}) }] : s.registry,
  deleted_lists: (s.deleted_lists || []).filter((x) => x !== to.id),
  list_hidden: (s.list_hidden || []).filter((x) => x !== to.id),
  data: { ...s.data, [to.id]: r.items || [] },
  boat: withDetails(s.boat, to.id, r.details || {}),
});

// Create Similar Trip goes back into the archive's own list, but only once that list's current plan is archived (null until then).
export const similarTarget = (s, a) => {
  const list = s.registry.find((l) => l.id === a.trip_id);
  if (!list) return { id: a.trip_id, name: a.name, add: true };
  return blankTrip(s, a.trip_id) ? { id: a.trip_id, name: list.name } : null;
};
const DATE_KEYS = new Set(["depart_at", "finish_at", "event_at"]);
const DROP_KEYS = new Set(["actual_finish_at", "actual_open", "advice", "advice_at"]); // the old Navigator advice names the old days
const shiftDay = (v, days) => {
  if (!/^\d{4}-\d{2}-\d{2}/.test(v)) return v;
  const d = new Date(`${v.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10) + v.slice(10);
};
const realign = (v, days) => (Array.isArray(v) ? v.map((x) => realign(x, days))
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k]) => !DROP_KEYS.has(k)).map(([k, x]) => [k, DATE_KEYS.has(k) && typeof x === "string" ? shiftDay(x, days) : realign(x, days)]))
  : v);
// Every planned date moves by the same number of days so the trip departs on the new date (times of day kept); the Actual Finish is cleared.
export const similarDetails = (details = {}, departDate, name) => {
  const was = (details.weather?.depart_at || "").slice(0, 10);
  const days = was ? Math.round((new Date(`${departDate}T00:00:00Z`) - new Date(`${was}T00:00:00Z`)) / 86400000) : 0;
  const out = realign(details, days);
  return { ...out, weather: { ...(out.weather || {}), event_name: name, ...(was ? {} : { depart_at: departDate }) } };
};
export const similarTrip = (s, r, to, departDate, name) => {
  const next = restoreTrip(s, { ...r, items: (r.items || []).map(({ checked_by: _c, ...i }) => ({ ...i, checked: false })), details: similarDetails(r.details, departDate, name) }, to); // eslint-disable-line no-unused-vars
  const { [to.id]: _sailed, ...legs } = next.boat.legs || {}; // eslint-disable-line no-unused-vars
  return { ...next, boat: { ...next.boat, legs } };
};

const snoozes = () => { try { return JSON.parse(localStorage.getItem(SNOOZE_KEY) || "{}"); } catch { return {}; } };
export const snoozeTrip = (boatKey, id) => localStorage.setItem(SNOOZE_KEY, JSON.stringify({ ...snoozes(), [`${boatKey}:${id}`]: today() }));

// The first trip whose estimated finish has passed and that wasn't put off today.
export const finishedTrip = (s, boatKey) => {
  const off = snoozes();
  return tripLists(s.registry).map((t) => ({ ...t, finish: tripBoat(s.boat, t.id).weather?.finish_at || "" }))
    .find((t) => iso(t.finish) && new Date(t.finish.length === 10 ? `${t.finish}T23:59` : t.finish) < new Date() && off[`${boatKey}:${t.id}`] !== today()) || null;
};

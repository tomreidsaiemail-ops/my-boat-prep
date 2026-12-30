import { stampTicks } from "@/components/boat/TickBadge";
import { stamp } from "@/components/boat/departure/LogCopy";
import { departureDecision } from "@/components/boat/navigator/DepartureLogDialog";
import { arriveType } from "@/components/boat/navigator/ArriveType";
import { arrivalSummary, arrivalUsage, batteriesOf, departureSummary, passagePlan } from "@/lib/telemetry";
import { DEFAULT_TRIP, tripBoat } from "@/lib/trips";
import { ARRIVE_KINDS, arrivalTicks, foldTrip, legBoat, tripHead } from "@/lib/tripFold";
import { LEG_KINDS, dmyt, headingItems, legIds, legTrip, levelsText, today, tripLine, tripTimes } from "@/lib/allDone";
import { backLog } from "@/lib/logTime";

// Quick Trip Log: a trip whose dates and times are all past is logged as if it had been sailed: DEPART, each stop or transit,
// New departure and the final ARRIVED, at the planned times, with the checklists ticked and the trip folded in the Ship's Log.
export const QUICK_NOTE = "*Quick Trip Log Estimate";
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const past = (v) => TIME.test(v || "") && new Date(v) < new Date();

// Leg 1 is the Route Plan itself, then its planned legs.
export const plannedLegs = (tb) => {
  const w = tb.weather || {};
  return [{ route_start: tb.route_start || "", route_dest: tb.route_dest || "", depart_at: w.depart_at, finish_at: w.finish_at, arrive_type: w.arrive_type }, ...(w.legs || [])];
};
export const allPast = (list) => list.every((l) => past(l.depart_at) && past(l.finish_at));
export const quickLogReady = (tb) => allPast(plannedLegs(tb));
// An unset arrival type: Returning to Dock at the end, Anchoring part way.
export const legType = (l, last) => l.arrive_type || (last ? "dock" : "anchor");

// Fuel, LPG, water and the house batteries all at one level (the engine battery always reads Full).
const levelsAt = (b, key) => ({ fuel: key, gas: key, water: key, ...Object.fromEntries(batteriesOf(b).filter((x) => x.role !== "engine").map((x) => [`bat_${x.id}`, key])) });
const listName = (s, id, fallback) => (s.registry || []).find((l) => l.id === id)?.name || fallback;
const tickAll = (list, by, skip = new Set()) => stampTicks(list, list.map((i) => ({ ...i, checked: !skip.has(i.id) })), by);

export const quickTripLog = (s, trip, by) => {
  const b = s.boat || {};
  const plan = plannedLegs(tripBoat(b, trip.id));
  const full = levelsAt(b, "full");
  const half = levelsAt(b, "half");
  const data = { ...s.data };
  const log = [...(data.shipsLog || [])];
  const legs = [];
  let id = Date.now();
  const nid = () => ++id;
  const at = (v) => new Date(v);
  const add = (entry) => { log.push(entry); return entry.id; };

  // DEPART from Leaving the Dock.
  const d = { ...(b.depart || {}), log_id: null, log_sig: "", levels: full };
  const when = at(trip.departAt);
  const head = tripHead(trip.start, trip.dest, trip.departAt);
  const sid = add({ id: nid(), checked: false, label: `${head} - ${departureSummary(b, d, passagePlan(b, d), stamp(when))} ${QUICK_NOTE}`, ...backLog(when) });
  const did = add({ ...departureDecision(tripBoat(b, trip.id)), id: nid(), checked: false, label: `${head} - Departed, all checks done - Route Plan: ${trip.name} - ${tripLine(trip)}. ${tripTimes(trip).join(", ")} - ${stamp(when)}`, ...backLog(when) });
  legs.push({ id: did, kind: "dock", start: trip.start, dest: trip.dest, depart_at: trip.departAt, finish_at: trip.finishAt, why: trip.why, at: when.toISOString(), logs: [sid, did], line: tripLine(trip) });
  data.leavingDock = tickAll(data.leavingDock || [], by);

  let final = null;
  plan.forEach((l, n) => {
    const last = n === plan.length - 1;
    const type = legType(l, last);
    const cur = legs[legs.length - 1];
    const fin = at(l.finish_at);
    const curHead = tripHead(cur.start, cur.dest, cur.depart_at, cur.at);
    const next = plan[n + 1];
    if (type === "transit" && next) {
      // Passing a transit point closes this leg and sets off on the next one (no checklists, no GPS fix).
      const pin = n + 2;
      const point = l.route_dest || `Point ${pin}`;
      const nextName = `${next.route_dest || "point not set"}, ${arriveType(next.arrive_type)?.label || "type not set"}`;
      const pid = add({ id: nid(), checked: false, label: `${curHead} - Passing transit ${pin} ${point} at ${dmyt(l.finish_at)} - Route Plan: ${trip.name} - next stop ${nextName} (Quick Trip Log, no GPS fix) - ${stamp(fin)}`, ...backLog(fin) });
      Object.assign(cur, { arrived_at: fin.toISOString(), actual_finish_at: l.finish_at, arrival: "transit", arrived_list: "Passed", logs: [...cur.logs, pid] });
      const go = at(next.depart_at);
      const start = next.route_start || point;
      const aid = add({ id: nid(), checked: false, label: `${tripHead(start, next.route_dest || "", next.depart_at)} - Auto departure from transit ${pin} ${point} - Route Plan: ${trip.name} - next stop ${nextName} - ${stamp(go)}`, ...backLog(go) });
      legs.push({ id: aid, kind: "transit", start, dest: next.route_dest || "", depart_at: next.depart_at, finish_at: next.finish_at || "", arrive_type: next.arrive_type || "", at: go.toISOString(), logs: [aid], line: `${start} to ${next.route_dest || ""}` });
      return;
    }
    // ARRIVED: a stop on Arriving at Destination, or Returning to Dock at the end. Levels Full, then 1/2 at the final arrival.
    const listId = type === "dock" || type === "transit" ? "returningDock" : "arrivingDest";
    const name = listName(s, listId, listId === "returningDock" ? "Returning to Dock" : "Arriving at Destination");
    const kind = listId === "arrivingDest" ? ARRIVE_KINDS.find((k) => k.key === type) : null;
    const a = { levels: last ? half : full };
    const lb = { ...b, route_start: cur.start, route_dest: cur.dest, depart: { levels: cur.levels || full } };
    const use = arrivalUsage(lb, lb.depart, a);
    const asid = add({ id: nid(), checked: false, label: `${curHead} - ${arrivalSummary(lb, lb.depart, a, use, stamp(fin), name)} ${QUICK_NOTE}`, ...backLog(fin) });
    const arid = add({ id: nid(), checked: false, label: `${curHead} - Arrived, all ${kind ? "arrival " : ""}checks done${kind ? `, ${kind.done}` : ""} (${name})${cur.line ? ` - ${cur.line}` : ""}. Actual arrival: ${dmyt(l.finish_at)} - ${stamp(fin)}`, ...backLog(fin) });
    Object.assign(cur, { arrived_at: fin.toISOString(), arrived_list: name, arrival: kind?.key || "dock", actual_finish_at: l.finish_at, logs: [...cur.logs, asid, arid] });
    const list = data[listId] || [];
    data[listId] = kind ? stampTicks(list, list.map((i) => ({ ...i, checked: arrivalTicks(list, kind.key).has(i.id) })), by)
      : tickAll(list, by, listId === "arrivingDest" ? legIds(list) : new Set());
    if (last) { final = { a, asid, name, cur }; return; }
    // New departure from the stop: the matching way of leaving (Weigh Anchor, Leave Berth, Leave Mooring).
    const k = LEG_KINDS.find((x) => x.key === type) || LEG_KINDS[0];
    const w = { depart_at: next.depart_at, finish_at: next.finish_at, arrive_type: next.arrive_type || "", event_name: next.event_name || "", why: next.why || "" };
    const lt = legTrip(trip, { route_start: next.route_start, route_dest: next.route_dest, weather: w });
    const go = at(next.depart_at);
    const ids = new Set(headingItems(data.arrivingDest || [], k.heading));
    const iid = add({ ...departureDecision({ ...b, route_start: lt.start, route_dest: lt.dest, weather: w }), id: nid(), checked: false,
      label: `${tripHead(lt.start, lt.dest, w.depart_at)} - Interim departure, ${k.label} - Route Plan: ${trip.name} - ${tripLine(lt)}. ${tripTimes(lt).join(", ")}. Levels: ${levelsText(b, full)} ${QUICK_NOTE}. - ${stamp(go)}`, ...backLog(go) });
    legs.push({ id: iid, kind: k.key, start: lt.start, dest: lt.dest, depart_at: w.depart_at || "", event_name: w.event_name, event_at: "", finish_at: w.finish_at || "", arrive_type: w.arrive_type,
      meetup: "", why: w.why, advice: "", photos: [], at: go.toISOString(), logs: [iid], levels: full, line: tripLine(lt) });
    data.arrivingDest = stampTicks(data.arrivingDest || [], (data.arrivingDest || []).map((i) => (ids.has(i.id) ? { ...i, checked: true } : i)), by);
  });

  // End of trip: folded into a trip folder with a folder per leg; archiving it is the next step.
  const kept = legs.map(({ line, ...l }) => l);
  data.shipsLog = foldTrip(log, kept, [trip.name || "Route Plan", trip.event].filter(Boolean).join(" - ")) || log;
  const lastPlan = plan[plan.length - 1];
  const markLogged = (w = {}) => ({ ...w, photos: (w.photos || []).map((p) => ({ ...p, logged: true })), actual_finish_at: lastPlan.finish_at });
  const weather = trip.id === DEFAULT_TRIP ? { weather: markLogged(b.weather) }
    : { trips: { ...(b.trips || {}), [trip.id]: { ...(b.trips?.[trip.id] || {}), weather: markLogged(b.trips?.[trip.id]?.weather) } } };
  const { cur } = final;
  const arrive = { ...final.a, log_id: final.asid, log_list: final.name, leg: { start: cur.start, dest: cur.dest, levels: cur.levels || full } };
  const boat = { ...b, ...weather, legs: { ...(b.legs || {}), [trip.id]: [] }, depart: {}, arrive, trip_ended: trip.id, underway: {}, last_levels: half, route_trip: trip.id, route_trip_day: today() };
  const fb = legBoat(boat);
  boat.arrive = { ...arrive, log_sig: arrivalSummary(fb, fb.depart || {}, arrive, arrivalUsage(fb, fb.depart || {}, arrive), "", final.name) };
  return { ...s, boat, data };
};

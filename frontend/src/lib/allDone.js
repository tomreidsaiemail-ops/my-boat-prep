import { batLevel, batLevelText, batteriesOf, batteryName, isLow, levelLabel } from "@/lib/telemetry";
import { DEFAULT_TRIP, tripBoat, tripLists } from "@/lib/trips";
import { nextStepName } from "@/components/boat/navigator/ArriveType";

const TANKS = [["fuel", "Fuel"], ["gas", "LPG"], ["water", "Water"]];
const dmy = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ""); return m ? `${+m[3]}/${+m[2]}/${m[1]}` : ""; };
export const dmyt = (v) => [dmy(v), (v || "").slice(11, 16)].filter(Boolean).join(" ");

export const missingLevels = (boat, levels = {}) => [...TANKS.filter(([k]) => !levels[k]).map(([, n]) => n),
  ...batteriesOf(boat).filter((b) => !batLevel(b, levels)).map(batteryName)];
export const levelsBlock = (boat, levels) => { const m = missingLevels(boat, levels); return m.length ? `Pick a level for ${m.join(", ")} first.` : ""; };
// "Fuel 3/4, LPG Full, Water 1/2, House bank Full"
export const levelsText = (boat, l = {}) => [...TANKS.map(([k, n]) => `${n} ${levelLabel(l[k])}`), ...batteriesOf(boat).map((b) => `${batteryName(b)} ${batLevelText(b, l)}`)].join(", ");

// "Adequate Fuel, LPG, Water." with any tank at 1/4 or empty called out as low.
export const tankSummary = (levels = {}) => {
  const low = TANKS.filter(([k]) => isLow(levels[k])).map(([, n]) => n);
  const ok = TANKS.filter(([k]) => levels[k] && !isLow(levels[k])).map(([, n]) => n);
  return [low.length && `Low ${low.join(", ")}.`, ok.length && `Adequate ${ok.join(", ")}.`].filter(Boolean).join(" ");
};

export const routeTrips = (registry, boat) => tripLists(registry).map((t) => {
  const b = tripBoat(boat, t.id);
  const w = b.weather || {};
  const startAt = w.depart_at || "";
  return { id: t.id, name: t.name, event: String(w.event_name || "").trim(), start: String(b.route_start || "").trim(), dest: String(b.route_dest || "").trim(),
    from: dmy(w.depart_at), to: dmy(w.finish_at), startDay: startAt.slice(0, 10), startOn: dmy(startAt), departAt: w.depart_at || "", finishAt: w.finish_at || "", why: String(w.why || "").trim(),
    arriveType: w.arrive_type || "" };
});

export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// Route Plans departing today, earliest Departure time first.
const todays = (trips) => trips.filter((t) => t.startDay === today()).sort((a, b) => (a.departAt || "~").localeCompare(b.departAt || "~"));

// The skipper's pick holds for the day it was made; otherwise today's earliest departure.
export const pickTrip = (trips, id, day) => (day === today() && trips.find((t) => t.id === id))
  || todays(trips)[0] || trips.find((t) => t.id === DEFAULT_TRIP) || trips[0] || null;

const daysFrom = (day) => Math.round((new Date(`${day}T12:00`) - new Date(`${today()}T12:00`)) / 864e5);
const startsWhen = (t) => {
  if (!t.startDay) return "has no Departure date";
  const n = daysFrom(t.startDay);
  if (n === -1) return `started yesterday (${t.startOn})`;
  if (n === 1) return `starts tomorrow (${t.startOn})`;
  return n < 0 ? `started ${-n} days ago (${t.startOn})` : `starts in ${n} days (${t.startOn})`;
};
// Not departing today is only a warning, so a past trip can be back captured: "The route plan started yesterday (12/12/2026)".
export const tripIssue = (trips, trip) => (!trip || trip.startDay === today() ? "" : `The route plan ${startsWhen(trip)}`);

// "Trip Name Mana-Picton, 1/1/2027 - 10/1/2027"
export const tripLine = (t) => {
  const head = [t.event || t.name, [t.start, t.dest].filter(Boolean).join("-")].filter(Boolean).join(" ");
  return [head, [t.from, t.to].filter(Boolean).join(" - ")].filter(Boolean).join(", ");
};

export const tripTimes = (t) => [`Departure: ${dmyt(t.departAt) || "not set"}`, `Estimated arrival: ${dmyt(t.finishAt) || "not set"}`];

// What the shore contact page shows after DEPART and each New departure, ending with where this leg arrives next.
export const shorePlan = (t) => [`Route Plan: ${t.name}`, tripLine(t), ...tripTimes(t), t.why && `Why we're going: ${t.why}`,
  `Next step: ${nextStepName(t.arriveType)}${t.dest ? ` at ${t.dest}` : ""}`].filter(Boolean).join("\n");

// Arriving at Destination holds interim departures under these headings; ARRIVED leaves them unticked.
export const LEG_KINDS = [
  { key: "berth", label: "Leave Berth", heading: "leaving berth" },
  { key: "anchor", label: "Weigh Anchor", heading: "weighing anchor" },
  { key: "mooring", label: "Leave Mooring", heading: "leaving mooring" },
];
const nested = (i) => i.indent || (i.level || 0) > 1;
// The heading item whose name matches, and every indented item under it.
export const headingItems = (list, phrase) => {
  const at = list.findIndex((i) => !nested(i) && String(i.label || "").toLowerCase().includes(phrase));
  if (at < 0) return [];
  const end = list.findIndex((i, n) => n > at && !nested(i));
  return list.slice(at, end < 0 ? list.length : end).map((i) => i.id);
};
export const legIds = (list) => new Set(LEG_KINDS.flatMap((k) => headingItems(list, k.heading)));

const pad = (n) => String(n).padStart(2, "0");
export const nowLocal = () => { const d = new Date(); return `${today()}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
// Today's leg shown like a Route Plan, under the plan it belongs to.
export const legTrip = (trip, leg) => {
  const w = leg.weather || {};
  // A leg with no name of its own carries the trip's Event or Trip name.
  return { id: trip.id, name: trip.name, event: String(w.event_name || "").trim() || trip.event || "", start: String(leg.route_start || "").trim(), dest: String(leg.route_dest || "").trim(),
    from: dmy(w.depart_at), to: dmy(w.finish_at), departAt: w.depart_at || "", finishAt: w.finish_at || "", why: String(w.why || "").trim(), arriveType: w.arrive_type || "" };
};

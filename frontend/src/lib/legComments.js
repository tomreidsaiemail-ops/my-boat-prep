// Leg comments on an archived trip, and their Ship's Log entries (filed in that leg's folder of the trip folder when found).
import { toLocalInput } from "@/lib/logTime";

const day = (v) => (v || "").slice(0, 10);
const norm = (s) => (s || "").trim().toLowerCase();
export const legName = (l = {}) => [l.route_start, l.route_dest].filter(Boolean).join(" to ") || "Route not set";
export const commentLine = (n, l, text) => `Comment, Leg ${n + 1} (${legName(l)}): ${text}`;

// The trip folder made when the trip ended (ARRIVED with End of trip, or Quick Trip Log): same START, last DESTINATION and departure day.
export const tripFolderOf = (log, legs) => {
  const first = legs[0] || {}, last = legs[legs.length - 1] || {};
  return log.filter((i) => i.trip && i.folder && norm(i.src) === norm(first.route_start) && norm(i.dst) === norm(last.route_dest)
    && (!first.depart_at || i.from === day(first.depart_at))).pop() || null;
};
export const legFolderOf = (log, trip, n) => (trip && log.find((i) => i.in === trip.id && i.folder && (i.label || "").startsWith(`Leg ${n + 1}:`))) || null;

const withLog = (s, shipsLog) => ({ ...s, data: { ...s.data, shipsLog } });
// Adds the comment's entry, or keeps an existing one matching the comment's text and time.
export const putCommentLog = (s, { id, legs, n, text, at }) => {
  const log = s.data.shipsLog || [];
  const label = commentLine(n, legs[n], text);
  const event_at = new Date(at).toISOString();
  if (log.some((i) => i.id === id)) return withLog(s, log.map((i) => (i.id === id ? { ...i, label, event_at, back: true } : i)));
  const trip = tripFolderOf(log, legs);
  const home = legFolderOf(log, trip, n) || trip;
  return withLog(s, [...log, { id, label, checked: false, logged_at: new Date().toISOString(), event_at, back: true, ...(home ? { in: home.id } : {}) }]);
};
export const dropCommentLog = (s, id) => withLog(s, (s.data.shipsLog || []).filter((i) => i.id !== id));

// An archive's planned legs from its details, Leg 1 (the Route Plan) first.
export const archiveLegs = (d = {}) => {
  const w = d.weather || {};
  const first = { id: "plan", route_start: d.route_start || "", route_dest: d.route_dest || "", depart_at: w.depart_at || "", finish_at: w.finish_at || "",
    arrive_type: w.arrive_type || "", start_pos: w.start_pos, dest_pos: w.dest_pos, path: w.path };
  return [first, ...(w.legs || [])].filter((l) => l.route_start || l.route_dest || l.depart_at);
};

// Archiving: each kept leg comment from Trip Planning is logged in its leg's folder at the leg's Departure, tagged with the
// archive so Undo (restore) takes it out again. legs: the archive's planned legs, Leg 1 first.
export const logLegNotes = (s, legs, archiveId) => legs.reduce((t, l, n) => {
  if (!(l.note || "").trim()) return t;
  const at = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(l.depart_at || "") ? l.depart_at.slice(0, 16) : toLocalInput(Date.now());
  const id = Date.now() + 100 + n;
  const next = putCommentLog(t, { id, legs, n, text: l.note.trim(), at });
  return withLog(next, next.data.shipsLog.map((i) => (i.id === id ? { ...i, archive_id: archiveId } : i)));
}, s);

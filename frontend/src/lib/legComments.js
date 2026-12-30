// Leg comments on an archived trip, and their Ship's Log entries (filed in that leg's folder of the trip folder when found).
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

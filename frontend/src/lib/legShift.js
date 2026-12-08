// Trip times are local "YYYY-MM-DDTHH:MM" strings (or just "YYYY-MM-DD" before a time is picked).
const p = (n, w = 2) => String(n).padStart(w, "0");
const fmt = (d) => `${p(d.getFullYear(), 4)}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
const full = (v) => typeof v === "string" && v.length >= 16;
const dayNo = (v) => { const [y, m, d] = v.slice(0, 10).split("-").map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
const clock = (v) => Number(v.slice(11, 13)) * 60 + Number(v.slice(14, 16));

// How far a time moved: whole calendar days plus minutes on the clock, so a day stays a day across daylight saving.
export const moved = (from, to) => {
  if (!full(from) || !full(to)) return null;
  const days = dayNo(to) - dayNo(from);
  const mins = clock(to) - clock(from);
  return Number.isFinite(days) && Number.isFinite(mins) && (days || mins) ? { days, mins } : null;
};

export const shift = (v, by) => {
  if (!by || typeof v !== "string") return v;
  if (v.length === 10) { const d = new Date(`${v}T12:00`); d.setDate(d.getDate() + by.days); return fmt(d).slice(0, 10); }
  if (!full(v)) return v;
  const d = new Date(v.slice(0, 16));
  if (Number.isNaN(d.getTime())) return v;
  d.setDate(d.getDate() + by.days);
  d.setMinutes(d.getMinutes() + by.mins);
  return fmt(d);
};

// The next leg sets off when prev arrives, but after a night at a mooring, anchorage or berth it's the next day, at prev's departure time (or 06:00).
const OVERNIGHT = new Set(["mooring", "anchor", "berth"]);
export const nextDepartAt = (prev) => {
  const f = prev?.finish_at || "";
  if (!OVERNIGHT.has(prev?.arrive_type) || f.length < 10) return f;
  return `${shift(f.slice(0, 10), { days: 1, mins: 0 })}T${full(prev.depart_at) ? prev.depart_at.slice(11, 16) : "06:00"}`;
};

// Later legs move by whole days only (their clock times stay).
export const shiftLeg = (l, days) => ({ ...l, depart_at: shift(l.depart_at, { days, mins: 0 }), finish_at: shift(l.finish_at, { days, mins: 0 }) });
export const legKey = (l, n) => String(l.id ?? `n${n}`);

// Trip Planning's Departure moved the later legs: their rows in "Legs of the trip" flash orange.
export const LEGS_FLASH = "mbp:legs-flash";
export const flashLegs = (keys) => window.dispatchEvent(new CustomEvent(LEGS_FLASH, { detail: keys }));
export const FLASH = "!border-orange-500 !bg-orange-200 ring-2 ring-orange-400";

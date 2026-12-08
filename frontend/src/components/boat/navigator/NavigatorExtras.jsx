import { useEffect, useRef, useState } from "react";
import useAdminLists from "@/hooks/useAdminLists";
import { AlertTriangle, BellRing, ChevronRight } from "lucide-react";
import { ArriveType } from "@/components/boat/navigator/ArriveType";
import { useAuth } from "@/context/AuthContext";
import { TideNote } from "@/components/boat/navigator/TideNote";
import { FLASH, flashLegs, legKey, moved, shift, shiftLeg } from "@/lib/legShift";

// Paragraphs come from the private admin list "Admin - Help Panel - MMN Routing Guidance" (cached for offline use).
const GUIDANCE = "admin - help panel - mmn routing guidance";

export const NavigatorIntro = ({ online }) => {
  const items = useAdminLists("Admin - Help Panel - ", online).find((l) => l.name.toLowerCase().replace(/\s+/g, " ").trim() === GUIDANCE)?.items || [];
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-1.5 text-sm leading-snug" data-testid="navigator-intro">
      {items.map((i, n) => <p key={i.id ?? n} data-testid={`navigator-intro-${n}`}>{i.label}</p>)}
    </div>
  );
};

export const NavigatorReminders = () => (
  <ul className="flex flex-col gap-1.5 rounded-md border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900" data-testid="navigator-reminders">
    <li className="flex gap-2"><BellRing className="mt-0.5 h-4 w-4 shrink-0" /> When the weather reports update, check your weather and routing products again and upload fresh screenshots here.</li>
    <li className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Where available, monitor the AI polars of your chosen weather and routing products, so the routing matches how your boat really sails.</li>
  </ul>
);

import { MEETUP_DEFAULT } from "@/lib/routeNotes";

// Date and time are separate boxes, so a date saves even before a time is picked (a single date-and-time box saves nothing until both are filled).
// onLeave: the date box lost focus (typing a date changes it a keystroke at a time). action: a button right of the label.
// nowHours: a "set now" button in the label that fills the date and time with now plus that many hours.
const localAt = (h, from = Date.now()) => { const d = new Date(from + h * 3600000); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

// Stepping "set now" button: each tap sets now plus the shown minutes, then offers one step more; 10 seconds without a tap goes back to the start.
export const SetNow = ({ id, base = 0, step = 60, onSet, label, className, testId }) => {
  const [n, setN] = useState(0);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const mins = base + n * step;
  const tap = () => {
    onSet(localAt(mins / 60));
    setN((v) => v + 1);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setN(0), 10000);
  };
  return <button type="button" onClick={tap} className={className} data-testid={testId || `${id}-set-now-btn`}>{label(mins)}</button>;
};
const hrLabel = (m) => (m ? `set now + ${m / 60}hr` : "set now");
export const When = ({ id, label, value, onChange, warn, onLeave, action = null, nowHours = null, flash = 0 }) => {
  const [date, time] = [(value || "").slice(0, 10), (value || "").slice(11, 16)];
  const join = (d, t) => onChange(d ? (t ? `${d}T${t}` : d) : "");
  // A "set now" tap lights the date and time it filled yellow for 2 seconds.
  const [glow, setGlow] = useState(false);
  const glowTimer = useRef(null);
  useEffect(() => () => clearTimeout(glowTimer.current), []);
  const setNow = (v) => { onChange(v); setGlow(true); clearTimeout(glowTimer.current); glowTimer.current = setTimeout(() => setGlow(false), 2000); };
  // flash: changes each time another date moved this one (e.g. Departure moved its Estimated Finish), lighting it orange for 5 seconds.
  const [orange, setOrange] = useState(false);
  useEffect(() => {
    if (!flash) return undefined;
    setOrange(true);
    const t = setTimeout(() => setOrange(false), 5000);
    return () => clearTimeout(t);
  }, [flash]);
  const box = `field-input w-full min-w-0 !text-sm ${warn ? "!border-[var(--red)] bg-red-50" : ""} ${glow ? "mbp-glow" : orange ? FLASH : ""}`;
  // The date box reads "" while a date is half-typed, so the time set is kept and goes back on once the date is whole again.
  const kept = useRef(time);
  useEffect(() => { if (time) kept.current = time; }, [time]);
  const shownTime = time || (date ? "" : kept.current);
  return (
    <div className="flex min-w-0 flex-col gap-1.5" data-testid={`${id}-field`}>
      <div className="flex items-center gap-2">
        <span className={`field-label flex flex-wrap items-center gap-x-1 gap-y-1 ${warn ? "!text-[var(--red)]" : ""}`}>
          <label htmlFor={id}>{label}</label>
          {nowHours !== null && <span className="whitespace-nowrap">(<SetNow id={id} base={nowHours * 60} onSet={setNow} label={hrLabel}
            className="mx-0.5 rounded-full border border-[var(--navy)] bg-white px-2 py-0.5 text-[11px] normal-case tracking-normal text-[var(--navy)] hover:bg-slate-50" />)</span>}
          {action}
        </span>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
        <input id={id} type="date" value={date} onChange={(e) => join(e.target.value, time || kept.current)} onBlur={onLeave} aria-invalid={!!warn} aria-label={`${label}: date`} className={box} data-glow={glow || undefined} data-flash={orange || undefined} data-testid={`${id}-input`} />
        <input type="time" value={shownTime} disabled={!date} onChange={(e) => { kept.current = e.target.value; join(date, e.target.value); }} aria-label={`${label}: time`} className={`${box} disabled:opacity-50`} data-testid={`${id}-time-input`} />
      </div>
    </div>
  );
};

// Departure and Start are normally the same day (racers leave the dock an hour or so before the start), so flag anything else.
const day = (v) => (v || "").slice(0, 10);
const timingAnomaly = (w) => {
  if (!w.event_at) return "";
  if (!w.depart_at) return "There's a Start date and time but no Departure date and time. Check this is right.";
  if (day(w.depart_at) !== day(w.event_at)) return "Departure and Start are on different days. Check this is right.";
  return "";
};

// Departure, optional race/event and where crew meet, kept with the passage plan. interim: the New departure window (today's leg).
export const TripTiming = ({ weather = {}, onChange, interim, note = null, start = "", dest = "", why = null }) => {
  const { user } = useAuth();
  const racing = !!user?.show_post_departure;
  const warn = racing ? timingAnomaly(weather) : "";
  // Start follows Departure until the skipper sets a different Start.
  // Moving Departure moves its Estimated Finish the same; a new day also moves every later leg by those days (all lit orange for 5 seconds).
  const [finishFlash, setFinishFlash] = useState(0);
  // The last whole Departure, so a half-typed date (briefly "") still moves the rest by the right amount once it's whole.
  const lastDepart = useRef(weather.depart_at);
  useEffect(() => { if (weather.depart_at) lastDepart.current = weather.depart_at; }, [weather.depart_at]);
  const depart = (v) => {
    const by = moved(weather.depart_at || lastDepart.current, v);
    const finish = shift(weather.finish_at, by);
    const legs = weather.legs || [];
    const later = by?.days && legs.length ? legs.map((l) => shiftLeg(l, by.days)) : null;
    onChange({ depart_at: v, ...(!weather.event_at || weather.event_at === weather.depart_at ? { event_at: v } : {}),
      ...(finish !== weather.finish_at ? { finish_at: finish } : {}), ...(later ? { legs: later } : {}) });
    if (finish !== weather.finish_at) setFinishFlash(Date.now());
    if (later) flashLegs(later.map(legKey));
  };
  // An empty Estimated Finish takes the Departure date, once the date box is left (not on each keystroke).
  const fillFinish = () => { if (!weather.finish_at && day(weather.depart_at)) onChange({ finish_at: day(weather.depart_at) }); };
  // Crew agree to the meet up explicitly once the skipper changes it from the default; the skipper can untick that.
  const meetup = weather.meetup ?? MEETUP_DEFAULT;
  const changed = (m) => !!m.trim() && m.trim() !== MEETUP_DEFAULT;
  const agree = changed(meetup) && weather.meetup_agree !== false;
  const setMeetup = (v) => onChange({ meetup: v, ...(changed(v) && !changed(meetup) ? { meetup_agree: true } : {}) });
  const noDepart = !interim && (weather.depart_at || "").length < 16;
  const departField = <>
    <When id="navigator-depart-at" label="Departure date and time" value={weather.depart_at} onChange={depart} warn={warn || noDepart} onLeave={fillFinish} nowHours={0} />
    <TideNote place={start} pos={weather.start_pos} date={day(weather.depart_at)} testId="depart-tides" />
  </>;
  // Start is only for racing: folded away until opened once, then it stays open.
  const startOpen = weather.event_open || (weather.event_at && weather.event_at !== weather.depart_at);
  const noFinish = (weather.finish_at || "").length < 16;
  // Actual arrival is folded away behind the Actual button, which fills it from the Estimated Finish.
  const actualOpen = weather.actual_open || !!weather.actual_finish_at;
  const noName = !interim && !String(weather.event_name || "").trim();
  return (
  <div className="flex flex-col gap-3" data-testid="trip-timing">
    {!interim && <label htmlFor="navigator-event-name" className="flex flex-col gap-1.5">
      <span className={`field-label ${noName ? "!text-[var(--red)]" : ""}`}>Event or Trip name{interim ? " (optional)" : ""}</span>
      <input id="navigator-event-name" value={weather.event_name || ""} maxLength={100} placeholder="e.g. The Yacht Club's Winter Series Race 3" onChange={(e) => onChange({ event_name: e.target.value })}
        className={`field-input text-base normal-case tracking-normal ${noName ? "!border-[var(--red)]" : ""}`} data-testid="navigator-event-name-input" />
    </label>}
    {departField}
    {!racing ? null : startOpen ? <When id="navigator-event-at" label="Start date and time (optional)" value={weather.event_at} onChange={(v) => onChange({ event_at: v })} warn={warn} />
      : <button type="button" onClick={() => onChange({ event_open: true })} className="flex items-center gap-2 rounded-md border-[1.5px] border-dashed border-[var(--line)] px-3 py-2 text-left text-sm" data-testid="navigator-event-at-expand-btn">
        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--navy)]" />
        <span><b className="text-[var(--navy)]">Start date and time (optional)</b><span className="block text-xs text-[var(--muted)]">Same as DEPARTURE DATE AND TIME. Only for racing, tap to set a different Start.</span></span>
      </button>}
    {warn && <p role="alert" className="-mt-1 rounded-md bg-red-50 px-3 py-2 text-sm font-bold text-[var(--red)]" data-testid="trip-timing-anomaly">{warn}</p>}
    <When id="navigator-finish-at" label="Estimated Finish date and time" value={weather.finish_at} onChange={(v) => onChange({ finish_at: v })} warn={!interim && noFinish} nowHours={2} flash={finishFlash}
      action={!actualOpen && (
        <button type="button" onClick={() => onChange({ actual_open: true, actual_finish_at: weather.finish_at || "" })}
          className="ml-1 inline-flex h-7 shrink-0 items-center rounded-full border-[1.5px] border-[var(--navy)] bg-white px-3 text-[11px] font-bold normal-case tracking-normal text-[var(--navy)] hover:bg-slate-50" data-testid="navigator-actual-btn">Actual</button>
      )} />
    {actualOpen && <When id="navigator-actual-finish-at" label="(Actual arrival date and time)" value={weather.actual_finish_at} onChange={(v) => onChange({ actual_finish_at: v })} />}
    {note}
    <TideNote place={dest} pos={weather.dest_pos} near={weather.start_pos} date={day(weather.finish_at)} testId="finish-tides" noWarning />
    <ArriveType id="navigator-arrive-type" value={weather.arrive_type || ""} onChange={(v) => onChange({ arrive_type: v })} end={!(weather.legs || []).length} />
    {/* Why we're going and Meet up are leaving-the-dock details, so a New departure from Arriving leaves them out. */}
    {!interim && why}
    {!interim && (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <label htmlFor="navigator-meetup" className="field-label">Meet up details</label>
        <label className={`flex items-center gap-1.5 text-xs font-bold text-[var(--navy)] ${changed(meetup) ? "" : "opacity-50"}`} data-testid="navigator-meetup-agree">
          <input type="checkbox" checked={agree} disabled={!changed(meetup)} onChange={(e) => onChange({ meetup_agree: e.target.checked })} className="h-4 w-4 accent-[var(--navy)]" data-testid="navigator-meetup-agree-checkbox" />
          Crew member to agree to this explicitly
        </label>
      </div>
      <textarea id="navigator-meetup" value={meetup} maxLength={1000} rows={3} onChange={(e) => setMeetup(e.target.value)}
        className="field-input min-h-[80px] resize-y py-2 text-base normal-case leading-snug tracking-normal" data-testid="navigator-meetup-input" />
    </div>
    )}
  </div>
  );
};

export const WhyGoing = ({ value, onChange, hint = "Logged in Ship's Log" }) => (
  <label className="flex flex-col gap-1.5">
    <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <span className="field-label">Why we're going</span>
      <span className="text-xs text-[var(--muted)]" data-testid="navigator-why-hint">{hint}</span>
    </span>
    <textarea value={value} onChange={(e) => onChange(e.target.value)} maxLength={1000} rows={3}
      placeholder="e.g. Window Tue 0600-1800: SW 15-20 kn easing, 1.5 m swell. Leave before the next front on Wed."
      className="field-input min-h-[80px] resize-y py-2 text-base normal-case leading-snug tracking-normal" data-testid="navigator-why-input" />
  </label>
);

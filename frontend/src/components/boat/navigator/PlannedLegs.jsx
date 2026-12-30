import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Moon, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dmyt } from "@/lib/allDone";
import { When } from "@/components/boat/navigator/NavigatorExtras";
import { ArriveQuickPick, ArriveType, arriveType, END_TRANSIT } from "@/components/boat/navigator/ArriveType";
import { TripConfirm } from "@/components/boat/navigator/TripConfirm";
import { firstLeg } from "@/components/boat/navigator/PlannedRouteView";
import { AddLegPosition } from "@/components/boat/navigator/AddLegPosition";
import { TideNote } from "@/components/boat/navigator/TideNote";
import { LEGS_FLASH, legKey, moved, nextDepartAt, shift, shiftLeg } from "@/lib/legShift";
import { allPast } from "@/lib/quickTripLog";

const Field = ({ id, label, value, onChange, placeholder }) => (
  <div className="flex min-w-0 flex-1 flex-col gap-1">
    <label htmlFor={id} className="field-label">{label}</label>
    <input id={id} value={value} onChange={(e) => onChange(e.target.value)} maxLength={80} placeholder={placeholder} className="field-input text-base normal-case tracking-normal" data-testid={`${id}-input`} />
  </div>
);

const pad = (n) => String(n).padStart(2, "0");
const nowPlus = (min) => { const d = new Date(Date.now() + min * 60000); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
// The skipper usually tweaks the time next, so the time box gets focus.
const focusTime = (id) => setTimeout(() => document.querySelector(`[data-testid="${id}-time-input"]`)?.focus(), 0);

const NowButton = ({ label, testId, onClick }) => (
  <button type="button" className="btn-ghost -mt-1 h-9 min-h-0 self-end px-3 text-xs" onClick={onClick} data-testid={testId}>{label}</button>
);

// The skipper's comment on a leg (e.g. poor holding and the contingency); Archive and log (on by default) keeps it with the
// archived trip, logs it in the Ship's Log on archiving and brings it back on Create Similar Trip.
const LegNote = ({ note, keep, onNote, onKeep }) => (
  <div className="flex flex-col gap-1">
    <label htmlFor="leg-note" className="field-label">Leg comment</label>
    <textarea id="leg-note" value={note} onChange={(e) => onNote(e.target.value)} maxLength={1000} rows={3} className="field-input min-h-[72px] text-base normal-case tracking-normal"
      placeholder="e.g. Holding is poor here. If the anchor drags, move to the next bay" data-testid="leg-note-input" />
    <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
      <input type="checkbox" className="h-5 w-5" checked={keep} onChange={(e) => onKeep(e.target.checked)} data-testid="leg-note-archive" />
      Archive and log
    </label>
  </div>
);

const problem = (l, end) => {
  if (!l.route_start.trim()) return "Add the START for this leg.";
  if (!l.route_dest.trim()) return "Add the DESTINATION for this leg.";
  if ((l.finish_at || "").length < 16) return "Enter the Estimated Finish date and time.";
  if (l.depart_at && l.finish_at < l.depart_at) return "The Estimated Finish is before the Departure. Check the times.";
  if (!l.arrive_type) return "Pick the Arriving at Destination Type.";
  if (end && l.arrive_type === "transit") return `${END_TRANSIT} (Arriving at Destination Type)`;
  return "";
};

// end: the trip's last leg, so it can't end in a transit.
// Moving Departure moves this leg's Estimated Finish the same (lit orange 5 seconds); a new day also moves the later legs on Save.
// Stay Extra Night: Departure and Estimated Finish a day later (and the later legs on Save).
const LegForm = ({ leg, n, end, later = 0, onSave, onDelete, onDirty }) => {
  const [l, setL] = useState(leg);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState({ depart: 0, finish: 0 });
  const lastDepart = useRef(leg.depart_at);
  const set = (patch) => { const next = { ...l, ...patch }; setL(next); onDirty(JSON.stringify(next) !== JSON.stringify(leg)); setError(""); };
  const depart = (v) => {
    if (l.depart_at) lastDepart.current = l.depart_at;
    const finish = shift(l.finish_at, moved(l.depart_at || lastDepart.current, v));
    set({ depart_at: v, ...(finish !== l.finish_at ? { finish_at: finish } : {}) });
    if (finish !== l.finish_at) setFlash((f) => ({ ...f, finish: Date.now() }));
  };
  const extraNight = () => {
    set({ depart_at: shift(l.depart_at, { days: 1, mins: 0 }), finish_at: shift(l.finish_at, { days: 1, mins: 0 }) });
    setFlash({ depart: Date.now(), finish: Date.now() });
  };
  const days = moved(leg.depart_at, l.depart_at)?.days || 0;
  const save = () => { const why = problem(l, end); setError(why); if (!why) onSave({ ...l, route_start: l.route_start.trim(), route_dest: l.route_dest.trim(), ...(l.note !== undefined ? { note: l.note.trim() } : {}) }); };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Field id="leg-start" label="START" value={l.route_start} onChange={(v) => set({ route_start: v })} placeholder="e.g. Picton" />
        <Field id="leg-dest" label="DESTINATION" value={l.route_dest} onChange={(v) => set({ route_dest: v, ...(v.trim() ? {} : { dest_pos: null, path: null }) })} placeholder="e.g. Ship Cove" />
      </div>
      <When id="leg-depart-at" label="Departure date and time" value={l.depart_at} onChange={depart} flash={flash.depart} />
      <TideNote place={l.route_start} date={(l.depart_at || "").slice(0, 10)} testId="leg-depart-tides" />
      <div className="-mt-1 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-ghost h-9 min-h-0 gap-1.5 px-3 text-xs" disabled={(l.depart_at || "").length < 10} onClick={extraNight} data-testid="leg-extra-night-btn"><Moon className="h-4 w-4" /> Stay Extra Night</button>
        <button type="button" className="btn-ghost h-9 min-h-0 px-3 text-xs" onClick={() => { depart(nowPlus(-15)); focusTime("leg-depart-at"); }} data-testid="leg-depart-now-btn">Set Now - 15 Minutes</button>
      </div>
      {days !== 0 && later > 0 && <p className="-mt-1 rounded-md bg-orange-100 px-3 py-1.5 text-xs font-bold text-orange-900" data-testid="leg-later-note">
        The {later === 1 ? "later leg moves" : `${later} later legs move`} {Math.abs(days)} {Math.abs(days) === 1 ? "day" : "days"} {days > 0 ? "later" : "earlier"} too when you save.</p>}
      <When id="leg-finish-at" label="Estimated Finish date and time" value={l.finish_at} onChange={(v) => set({ finish_at: v })} warn={error.includes("Finish") ? error : ""} flash={flash.finish} />
      <TideNote place={l.route_dest} pos={l.dest_pos} date={(l.finish_at || "").slice(0, 10)} testId="leg-finish-tides" noWarning />
      <NowButton label="Set Now + 2 hours" testId="leg-finish-now-btn" onClick={() => { set({ finish_at: nowPlus(120) }); focusTime("leg-finish-at"); }} />
      <ArriveType id="leg-arrive-type" value={l.arrive_type} onChange={(v) => set({ arrive_type: v })} warn={error.includes("Type")} end={end} />
      <LegNote note={l.note || ""} keep={l.note_archive !== false} onNote={(v) => set({ note: v })} onKeep={(v) => set({ note_archive: v })} />
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm font-bold text-[var(--red)]" data-testid="leg-error">{error}</p>}
      <button type="button" className="btn-solid h-12 justify-center" onClick={save} data-testid="leg-save-btn">Save Leg {n + 1}</button>
      {onDelete && (
        <button type="button" className="btn-ghost h-11 justify-center gap-1.5 !border-[var(--red)] !text-[var(--red)]" onClick={onDelete} data-testid="leg-delete-btn">
          <Trash2 className="h-4 w-4" /> Delete Leg {n + 1}
        </button>
      )}
    </div>
  );
};

// Before a Transit point: how its passing is logged; "Arriving at Destination" opens that list.
const openArriving = () => window.dispatchEvent(new CustomEvent("mbp:open-list", { detail: "arrivingDest" }));
const TransitHint = ({ leg, next }) => (
  <li className="list-none rounded-md bg-yellow-200 px-3 py-2 text-xs font-bold text-[var(--navy)]" data-testid={`transit-hint-leg-${leg}`}>
    After Leg {leg} depart, log transit passing on &quot;<button type="button" onClick={openArriving} className="font-extrabold underline underline-offset-2" data-testid={`transit-hint-leg-${leg}-link`}>Arriving at Destination</button>&quot;, an auto depart to Leg {leg + 1} ({next?.route_start || `Point ${leg + 1}`} to {next?.route_dest || `Point ${leg + 2}`}) will be created.
  </li>
);

const LegRow = ({ leg, n, end, onEdit, onType, flash }) => (
  <li className={`flex items-center gap-2 rounded-md border-l-4 border-[var(--navy)] py-2 pl-3 pr-1 text-sm [transition:background-color_.3s] ${flash ? "bg-orange-200 ring-2 ring-orange-400" : "bg-[var(--panel)]"}`} data-testid={`planned-leg-${n}`} data-flash={flash || undefined}>
    <div className="min-w-0 flex-1">
      <p className="break-words font-bold">Leg {n + 2}: {[leg.route_start, leg.route_dest].filter(Boolean).join(" to ")}</p>
      <p className="text-xs text-[var(--muted)]">{dmyt(leg.depart_at) || "Departure not set"} - {dmyt(leg.finish_at)} · {arriveType(leg.arrive_type)?.label}</p>
      {leg.note && <p className="mt-0.5 whitespace-pre-line break-words text-xs italic" data-testid={`planned-leg-note-${n}`}><NotebookPen className="mr-1 inline h-3 w-3 align-[-1px]" />{leg.note}</p>}
    </div>
    <ArriveQuickPick value={leg.arrive_type} onChange={onType} legLabel={`Leg ${n + 2}`} testId={`planned-leg-type-${n}`} end={end} />
    <button type="button" className="icon-btn" aria-label={`Edit leg ${n + 2}`} onClick={onEdit} data-testid={`planned-leg-edit-${n}`}><Pencil className="h-[18px] w-[18px]" /></button>
  </li>
);

// Route Planning: the Route Plan is Leg 1; further planned legs follow it in order.
// onDraft(point, add): a Draft Plan exists, so deleting a leg opens its map at that point, and adding one opens it ready to drop the new stop.
// onLegs(all): replaces every leg, Leg 1 (the Route Plan) included.
export const PlannedLegs = ({ start, dest, weather = {}, name, onChange, onDraft, onLegs, onQuickLog }) => {
  const legs = weather.legs || [];
  const [edit, setEdit] = useState(null);
  const [legDirty, setLegDirty] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [placing, setPlacing] = useState(false);
  // Legs whose dates were just moved (here, or by Trip Planning's Departure): orange for 5 seconds.
  const [flashKeys, setFlashKeys] = useState([]);
  useEffect(() => {
    const on = (e) => setFlashKeys(e.detail || []);
    window.addEventListener(LEGS_FLASH, on);
    return () => window.removeEventListener(LEGS_FLASH, on);
  }, []);
  useEffect(() => {
    if (!flashKeys.length) return undefined;
    const t = setTimeout(() => setFlashKeys([]), 5000);
    return () => clearTimeout(t);
  }, [flashKeys]);
  const first = firstLeg(start, dest, weather);
  const all = [first, ...legs];
  const points = [start, dest, ...legs.map((l) => l.route_dest)];
  // The new stop goes after point `at` (-1: a new START): a leg from that point, typed in by hand when there's no Draft Plan.
  const pick = (at) => {
    setPlacing(false);
    if (onDraft) { onDraft(null, at); return; }
    const leg = at < 0 ? { id: Date.now(), route_start: "", route_dest: start, depart_at: first.depart_at || "", finish_at: "", arrive_type: "" }
      : { id: Date.now(), route_start: points[at] || "", route_dest: "", depart_at: (at === 0 ? first.depart_at : nextDepartAt(all[at - 1])) || "", finish_at: "", arrive_type: "" };
    setEdit({ insert: at, leg });
  };
  // Slotted in at point `at`: the leg that left that point now leaves the new stop, once this leg finishes (next day after a mooring).
  const insert = (leg, at) => {
    if (at < 0) return [{ ...leg, id: "plan", start_pos: null, dest_pos: first.start_pos || null, path: null }, { ...first, id: Date.now() + 1, depart_at: nextDepartAt(leg) }, ...legs];
    const next = all[at];
    const moved = next && { ...next, id: at === 0 ? Date.now() + 1 : next.id, route_start: leg.route_dest, depart_at: nextDepartAt(leg), start_pos: null, path: null };
    const added = at === 0 ? { ...leg, id: "plan", start_pos: first.start_pos || null, dest_pos: null, path: null } : { ...leg, dest_pos: null, path: null };
    return [...all.slice(0, at), added, ...(moved ? [moved] : []), ...all.slice(at + 1)];
  };
  // An edited leg's DESTINATION and finish carry on to the next leg's START and departure, where they still matched.
  // Its Departure on a new day moves every later leg by those days too; the moved rows flash orange for 5 seconds.
  const save = (leg) => {
    if (edit.insert !== undefined) {
      onLegs(insert(leg, edit.insert));
      setEdit(null);
      setLegDirty(false);
      if (leg.arrive_type === "dock") setConfirm(true);
      return;
    }
    const old = legs[edit.at];
    const days = (old && moved(old.depart_at, leg.depart_at)?.days) || 0;
    const follow = (x) => (!old ? x : { ...x, ...(x.route_start === old.route_dest ? { route_start: leg.route_dest } : {}), ...(x.depart_at === old.finish_at ? { depart_at: leg.finish_at } : {}) });
    const D = { days, mins: 0 };
    const next = (x) => { const f = follow(x); return !days ? f : { ...f, depart_at: f.depart_at !== x.depart_at ? f.depart_at : shift(x.depart_at, D), finish_at: shift(x.finish_at, D) }; };
    const nextLegs = old ? legs.map((x, n) => (n === edit.at ? leg : n === edit.at + 1 ? next(x) : n > edit.at && days ? shiftLeg(x, days) : x)) : [...legs, leg];
    onChange({ legs: nextLegs });
    if (days) setFlashKeys(nextLegs.map(legKey).filter((_, n) => n > edit.at));
    setEdit(null);
    setLegDirty(false);
    if (leg.arrive_type === "dock") setConfirm(true);
  };
  const setType = (n, t) => {
    onChange({ legs: legs.map((l, k) => (k === n ? { ...l, arrive_type: t } : l)) });
    if (t === "dock") setConfirm(true);
  };
  // The legs close up: the next leg takes the deleted leg's START and Departure (its length kept), and a new day moves the later legs too.
  const remove = (n) => {
    const gone = legs[n];
    // Deleting a return trip's Leg 2 unticks Return trip.
    const back = legs.length === 1 && (legs[0].route_dest || "").trim().toLowerCase() === start.toLowerCase();
    const rest = legs.filter((_, k) => k !== n);
    const by = rest[n] ? moved(rest[n].depart_at, gone.depart_at) : null;
    const next = rest.map((l, k) => (k === n ? { ...l, route_start: gone.route_start, path: null, ...(by ? { depart_at: gone.depart_at, finish_at: shift(l.finish_at, by) } : {}) }
      : k > n && by?.days ? shiftLeg(l, by.days) : l));
    // The trip can't end on a transit.
    const end = next[next.length - 1];
    if (end?.arrive_type === "transit") next[next.length - 1] = { ...end, arrive_type: "mooring" };
    onChange({ legs: next, ...(back ? { return_trip: false } : {}) });
    if (by) setFlashKeys(next.map(legKey).filter((_, k) => k >= n));
    toast(`Leg ${n + 2} deleted${rest[n] ? `. Leg ${n + 3} is now Leg ${n + 2}, from ${gone.route_start || "its START"}` : ""}`, { duration: 6000, action: { label: "Undo", onClick: () => onChange({ legs }) } });
  };
  return (
    <div className="flex flex-col gap-2" data-testid="planned-legs">
      <span className="field-label">Legs of the trip</span>
      <p className="text-xs text-[var(--muted)]">Leg 1 is the START and DESTINATION above. Add each further leg in order, ending with one Returning to Dock.</p>
      {onDraft && <p className="text-xs font-semibold text-amber-800" data-testid="planned-legs-draft-hint">Adding a leg opens the Draft Plan map.</p>}
      {legs.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {first.arrive_type === "transit" && <TransitHint leg={1} next={legs[0]} />}
          {legs.map((l, n) => [
            <LegRow key={l.id ?? n} leg={l} n={n} end={n === legs.length - 1} onEdit={() => setEdit({ at: n, leg: l })} onType={(t) => setType(n, t)} flash={flashKeys.includes(legKey(l, n))} />,
            l.arrive_type === "transit" && n < legs.length - 1 && <TransitHint key={`hint-${l.id ?? n}`} leg={n + 2} next={legs[n + 1]} />,
          ])}
        </ul>
      )}
      <button type="button" className="btn-ghost h-11 justify-center gap-1.5" onClick={() => setPlacing(true)} data-testid="add-leg-btn"><Plus className="h-4 w-4" /> Add Leg...</button>
      {/* Every date and time is past: the trip can be logged as if it had been sailed. */}
      {onQuickLog && allPast([weather, ...legs]) && (
        <>
          <button type="button" className="btn-ghost h-11 justify-center gap-1.5" onClick={onQuickLog} data-testid="quick-trip-log-btn"><NotebookPen className="h-4 w-4" /> Quick Trip Log...</button>
          <p className="-mt-1 text-xs text-[var(--muted)]" data-testid="quick-trip-log-hint">All the dates and times are in the past, so this trip can be logged in the Ship&apos;s Log as if you had sailed it.</p>
        </>
      )}
      <AddLegPosition open={placing} points={points} onPick={pick} onClose={() => setPlacing(false)} />
      <Dialog open={!!edit} onOpenChange={(o) => { if (!o) { setEdit(null); setLegDirty(false); } }}>
        <DialogContent className="max-h-[92vh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-lg" data-testid="leg-dialog" onOpenAutoFocus={(e) => e.preventDefault()} dirty={legDirty}>
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-extrabold">{edit?.insert !== undefined ? `Add Leg ${Math.max(edit.insert, 0) + 1}` : `Edit Leg ${(edit?.at ?? 0) + 2}`}</DialogTitle>
            <DialogDescription>Plan this leg of the trip. Pick Returning to Dock for the last leg.</DialogDescription>
          </DialogHeader>
          {edit && <LegForm onDirty={setLegDirty} leg={edit.leg} n={edit.insert !== undefined ? Math.max(edit.insert, 0) : edit.at + 1} onSave={save}
            later={edit.insert === undefined ? legs.length - 1 - edit.at : 0}
            end={edit.insert !== undefined ? edit.insert === points.length - 1 : edit.at === legs.length - 1}
            onDelete={edit.insert === undefined ? () => { const n = edit.at; setEdit(null); setLegDirty(false); remove(n); } : null} />}
        </DialogContent>
      </Dialog>
      <TripConfirm open={confirm} legs={[first, ...legs]} name={name} onClose={() => setConfirm(false)} />
    </div>
  );
};

import { useEffect, useState } from "react";
import { Anchor, Archive, Check, ChevronDown, Loader2, RotateCcw, Square, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDelete } from "@/components/boat/ConfirmDelete";
import { ShoreMap } from "@/components/boat/shore/ShoreMap";
import { StopsMap } from "@/components/boat/navigator/StopsMap";
import { firstLeg } from "@/components/boat/navigator/PlannedRouteView";
import { arriveType } from "@/components/boat/navigator/ArriveType";
import { when } from "@/lib/routeNotes";
import { statLine } from "@/lib/tripArchive";
import { LegComments } from "@/components/boat/trips/LegComments";

const Section = ({ title, children, testId }) => (
  <section className="flex flex-col gap-1.5" data-testid={testId}>
    <h3 className="text-xs font-extrabold uppercase tracking-wide text-[var(--muted)]">{title}</h3>
    {children}
  </section>
);

// Leg 1 is the Route Plan START and DESTINATION, then each planned leg.
const planLegs = (a) => {
  const d = a.details || {};
  const w = d.weather || {};
  return [firstLeg(d.route_start || "", d.route_dest || "", w), ...(w.legs || [])].filter((l) => l.route_start || l.route_dest || l.depart_at);
};
const tripLines = (a) => {
  const w = a.details?.weather || {};
  return [["Event", w.event_name], ["Why we're going", w.why]].filter(([, v]) => String(v || "").trim());
};

const LegCard = ({ l, n, comments }) => (
  <div className="rounded-md border border-[var(--line)] px-3 py-2 text-sm" data-testid={`archived-trip-leg-${n + 1}`}>
    <p className="font-bold">Leg {n + 1}: {[l.route_start, l.route_dest].filter(Boolean).join(" to ") || "Route not set"}</p>
    {l.depart_at && <p><b>Departure:</b> {when(l.depart_at)}</p>}
    {l.finish_at && <p><b>Estimated finish:</b> {when(l.finish_at)}</p>}
    {l.actual_finish_at && <p><b>Actual finish:</b> {when(l.actual_finish_at)}</p>}
    {arriveType(l.arrive_type) && <p><b>Arriving:</b> {arriveType(l.arrive_type).label}</p>}
    {comments && <LegComments n={n} leg={l} list={comments.list.filter((c) => c.leg === n)} save={comments.save} remove={comments.remove} />}
  </div>
);

// The Trip Planning checks start folded: a tap shows the ticked and unticked items.
const Checks = ({ items }) => {
  const [open, setOpen] = useState(false);
  return (
    <section className="flex flex-col gap-1.5" data-testid="archived-trip-items">
      <button type="button" className="flex min-h-11 items-center justify-between gap-2 rounded-md border-[1.5px] border-[var(--line)] px-3 text-left" aria-expanded={open} onClick={() => setOpen((o) => !o)} data-testid="archived-trip-items-toggle">
        <span className="text-xs font-extrabold uppercase tracking-wide text-[var(--muted)]">Trip Planning checks ({items.length}) · {items.filter((i) => i.checked).length} ticked</span>
        <ChevronDown className={`h-4 w-4 shrink-0 [transition:transform_.2s] ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul className="divide-y divide-[var(--line)] rounded-md border-[1.5px] border-[var(--line)]" data-testid="archived-trip-items-list">
          {items.map((i) => (
            <li key={i.id} className="flex items-start gap-2 px-2 py-1.5 text-sm">
              {i.checked ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Square className="mt-0.5 h-4 w-4 shrink-0 text-[var(--muted)]" />}
              <span className={i.checked ? "" : "text-[var(--muted)]"}>{i.label}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

const stops = (a) => a.path.filter((p) => p.kind === "stop");

const Body = ({ a, comments }) => {
  const legs = planLegs(a);
  return (
    <div className="flex flex-col gap-4">
      <Section title={`Route (${legs.length} ${legs.length === 1 ? "leg" : "legs"})`} testId="archived-trip-route">
        {tripLines(a).map(([k, v]) => <p key={k} className="text-sm"><b>{k}:</b> {v}</p>)}
        {legs.length ? legs.map((l, n) => <LegCard key={l.id ?? n} l={l} n={n} comments={comments} />) : <p className="text-sm text-[var(--muted)]">No route details were saved.</p>}
        {a.notes && <p className="whitespace-pre-line rounded-md bg-slate-50 p-2 text-sm">{a.notes}</p>}
      </Section>
      {legs.some((l) => l.start_pos || l.dest_pos) && (
        <Section title="Route map" testId="archived-trip-map">
          <p className="text-xs text-[var(--muted)]">Tap a pin or a stop to see its arrival and departure.</p>
          <StopsMap legs={legs} />
        </Section>
      )}
      <Section title="Stats" testId="archived-trip-stats"><p className="text-sm">{statLine(a.stats)}</p></Section>
      <Section title="GPS path" testId="archived-trip-path">
        {a.path.length ? <ShoreMap points={a.path} endLabel="End" className="h-[40vh] min-h-[240px]" /> : <p className="text-sm text-[var(--muted)]">No positions were shared on this trip.</p>}
      </Section>
      {stops(a).length > 0 && (
        <Section title={`Stops (${stops(a).length})`} testId="archived-trip-stops">
          {stops(a).map((p, n) => <p key={n} className="flex items-center gap-1.5 text-sm" data-testid={`archived-trip-stop-${n}`}><Anchor className="h-4 w-4 shrink-0 text-[var(--navy)]" /> Stopped {when(p.at)}</p>)}
        </Section>
      )}
      <Section title={`Crew (${a.crew.length})`} testId="archived-trip-crew">
        {a.crew.length + a.invites.length === 0 && <p className="text-sm text-[var(--muted)]">No crew on this trip.</p>}
        {a.crew.map((c, n) => <p key={n} className="text-sm"><b>{c.name}</b>{c.roles?.length ? ` · ${c.roles.join(", ")}` : ""}{c.rsvp ? ` · replied ${c.rsvp}` : ""}</p>)}
        {a.invites.map((i, n) => <p key={`i${n}`} className="text-sm text-[var(--muted)]">{i.name || i.email} (invited)</p>)}
      </Section>
      <Checks items={a.items} />
    </div>
  );
};

// Read-only look back at an archived trip, with Restore and Delete.
export const ArchivedTripDialog = ({ summary, load, onRestore, onDelete, onClose, onComment }) => {
  const [a, setA] = useState(null);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { load(summary.archive_id).then(setA).catch(() => setError("Couldn't open this archived trip. Check your signal and try again.")); }, [summary.archive_id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Leg comments are saved on the archive; the list here follows each save and delete.
  const comments = a && onComment ? {
    list: a.comments || [],
    save: async (c, old) => {
      const d = await onComment.save(a, planLegs(a), c, old);
      if (d) setA((x) => ({ ...x, comments: old ? (x.comments || []).map((y) => (y.id === old.id ? d : y)) : [...(x.comments || []), d] }));
      return d;
    },
    remove: async (c) => { if (await onComment.remove(a, c)) setA((x) => ({ ...x, comments: (x.comments || []).filter((y) => y.id !== c.id) })); },
  } : null;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[92vh] max-w-lg flex-col overflow-y-auto rounded-lg border-2 border-[var(--navy)]" data-testid="archived-trip-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-left font-display text-xl font-extrabold"><Archive className="h-5 w-5 shrink-0" /> {summary.name}</DialogTitle>
          <DialogDescription className="text-left text-sm">Archived {new Date(summary.archived_at).toLocaleString("en-NZ", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}. Read only, except for comments on each leg.</DialogDescription>
        </DialogHeader>
        {error && <p role="alert" className="text-sm font-bold text-[var(--red)]" data-testid="archived-trip-error">{error}</p>}
        {!a && !error && <Loader2 className="h-6 w-6 animate-spin" />}
        {a && <Body a={a} comments={comments} />}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost gap-1.5 px-4 text-[var(--red)]" onClick={() => setConfirm(true)} data-testid="archived-trip-delete-btn"><Trash2 className="h-4 w-4" /> Delete</button>
          <button type="button" className="btn-solid gap-1.5 px-5" disabled={busy} data-testid="archived-trip-dialog-restore-btn"
            onClick={async () => { setBusy(true); if (await onRestore(summary)) onClose(); else setBusy(false); }}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Restore
          </button>
        </div>
        <ConfirmDelete item={confirm ? { name: summary.name } : null} testId="archived-trip-delete" note="This archived trip, its checklist and GPS path are deleted for good."
          onConfirm={async () => { await onDelete(summary); onClose(); }} onClose={() => setConfirm(false)} />
      </DialogContent>
    </Dialog>
  );
};

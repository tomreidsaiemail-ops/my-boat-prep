import { NotebookPen } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dmyt } from "@/lib/allDone";
import { arriveType } from "@/components/boat/navigator/ArriveType";
import { QUICK_NOTE, legType } from "@/lib/quickTripLog";

const Leg = ({ l, n, last }) => (
  <li className="rounded-md border border-[var(--line)] px-3 py-2 text-sm" data-testid={`quick-trip-log-leg-${n + 1}`}>
    <b>Leg {n + 1}: {[l.route_start, l.route_dest].filter(Boolean).join(" to ") || "Route not set"}</b>
    <span className="block text-xs text-[var(--muted)]">{dmyt(l.depart_at)} to {dmyt(l.finish_at)} · {arriveType(legType(l, last))?.label}</span>
  </li>
);

// Confirms Quick Trip Log: what gets logged and ticked for a trip whose dates and times are all in the past.
export const QuickTripLogDialog = ({ trip, legs, onConfirm, onClose }) => (
  <Dialog open onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="max-h-[92vh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-lg border-2 border-[var(--navy)]" data-testid="quick-trip-log-dialog" onOpenAutoFocus={(e) => e.preventDefault()}>
      <DialogHeader>
        <DialogTitle className="font-display text-lg font-extrabold">Quick Trip Log</DialogTitle>
        <DialogDescription>Log {trip.name} in the Ship&apos;s Log as if you had departed and arrived at each leg, at the planned times.</DialogDescription>
      </DialogHeader>
      <ul className="flex flex-col gap-1.5" data-testid="quick-trip-log-legs">
        {legs.map((l, n) => <Leg key={l.id ?? n} l={l} n={n} last={n === legs.length - 1} />)}
      </ul>
      <ul className="list-disc space-y-1 pl-5 text-sm" data-testid="quick-trip-log-points">
        <li>Leaving the Dock, Arriving at Destination and Returning to Dock items are ticked, like a real trip.</li>
        <li>Fuel, LPG, water and batteries: Full at each departure and stop, 1/2 at the final arrival ({QUICK_NOTE}).</li>
        <li>Nothing is sent to shore contacts.</li>
        <li>The trip is grouped in a trip folder, with a folder per leg. Then you can archive and reset the Trip Plan.</li>
      </ul>
      <div className="flex gap-2">
        <button type="button" className="btn-solid h-11 flex-1 justify-center gap-1.5" onClick={onConfirm} data-testid="quick-trip-log-confirm-btn"><NotebookPen className="h-4 w-4" /> Log this trip</button>
        <button type="button" className="btn-ghost h-11 flex-1 justify-center" onClick={onClose} data-testid="quick-trip-log-cancel-btn">Cancel</button>
      </div>
    </DialogContent>
  </Dialog>
);

import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const WE = ["not tying crew and provisions to Meal Plans and Trip Planning", "copying Provisions List to Quick Provisions List",
  "allow the Quick Provisions List to be the master shopping list", "allowing crew members to be allocated to Quick Provisions List items",
  "assumed skipper has everything on the Quick Provisions List for trip duration"];
const WHY = ["a skipper may want some of the early crew onboarding features", "a skipper may have another trip planning tool, or have it written down",
  "somebody other than the skipper is doing the provisioning"];

const Bullets = ({ items, testId }) => <ul className="list-disc pl-5" data-testid={testId}>{items.map((t) => <li key={t}>{t}</li>)}</ul>;

// Turning on Quick Trips and Provisioning: what it means, the Quick Trip Name, and a fresh copy of Provisions (or keep the existing list).
export const QuickTripsDialog = ({ open, name = "", hasList, tripAssigned = 0, onConfirm, onClose }) => {
  const [typed, setTyped] = useState(name);
  const [fresh, setFresh] = useState(true);
  useEffect(() => { if (open) { setTyped(name); setFresh(true); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-lg border-2 border-[var(--navy)]" data-testid="quick-trips-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-xl font-extrabold"><Zap className="h-5 w-5" /> Quick Trips and Provisioning</DialogTitle>
          <DialogDescription className="sr-only">What Quick Trips and Provisioning changes</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 text-sm" data-testid="quick-trips-message">
          <p className="font-bold">When Quick Trips and Provisioning is checked we are</p>
          <Bullets items={WE} testId="quick-trips-we" />
          <p className="font-bold">Why do Quick Trips and Provisioning?</p>
          <ul className="list-disc pl-5" data-testid="quick-trips-why">
            {WHY.map((t) => <li key={t}>{t}</li>)}
            <li>a skipper likes the idea<Bullets items={["of dividing up a master provisions list", "of creating meals on the fly with no particular trip meal plan"]} /></li>
          </ul>
        </div>
        {tripAssigned > 0 && (
          <p className="rounded-md border-[1.5px] border-[var(--red)] bg-red-50 p-2 text-sm font-bold text-[var(--red)]" data-testid="quick-trips-clear-warning">
            The shoppers given {tripAssigned} Trip Shopping List {tripAssigned === 1 ? "aisle" : "aisles"} will be cleared. Quick Trips and Provisioning shopping takes over.
          </p>
        )}
        <label htmlFor="quick-trip-name" className="flex flex-col gap-1">
          <span className="field-label">Quick trip name</span>
          <input id="quick-trip-name" value={typed} maxLength={80} placeholder="e.g. Saturday at Tawa Bay" onChange={(e) => setTyped(e.target.value)} className="field-input" data-testid="quick-trip-name-input" />
          <span className="text-xs text-[var(--muted)]">Shown instead of the Event or trip name at the top of the crew window.</span>
        </label>
        {hasList && (
          <fieldset className="flex flex-col gap-1.5 text-sm" data-testid="quick-trips-copy-choice">
            <legend className="field-label mb-1">You already have a Quick Provisions List</legend>
            <label className="flex items-start gap-2"><input type="radio" name="quick-copy" checked={fresh} onChange={() => setFresh(true)} className="mt-0.5 h-5 w-5 accent-[var(--navy)]" data-testid="quick-trips-fresh-radio" /> Make a fresh copy of Provisions (replaces it, and its shoppers)</label>
            <label className="flex items-start gap-2"><input type="radio" name="quick-copy" checked={!fresh} onChange={() => setFresh(false)} className="mt-0.5 h-5 w-5 accent-[var(--navy)]" data-testid="quick-trips-keep-radio" /> Keep the existing Quick Provisions List</label>
          </fieldset>
        )}
        <div className="flex gap-2">
          <button type="button" className="btn-ghost h-12 flex-1 justify-center" onClick={onClose} data-testid="quick-trips-cancel-btn">Cancel</button>
          <button type="button" className="btn-solid h-12 flex-1 justify-center" onClick={() => onConfirm({ name: typed.trim(), fresh: !hasList || fresh })} data-testid="quick-trips-confirm-btn">OK, use Quick Trips</button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

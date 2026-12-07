import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ShoppingBasket } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { QuickTripsDialog } from "@/components/boat/crew/QuickTripsDialog";
import { glow } from "@/lib/glow";

// quick: { on, name, hasList, tripAssigned }; onQuick(on, { name, fresh }); onName(name).
// auto: opened from Welcome's Show me; the box glows and, if Quick Trips is off, ticks itself (its message opens).
export const QuickTripsBox = ({ quick, onQuick, onName, auto = false }) => {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!auto) return undefined;
    const t = setTimeout(() => { glow("quick-trips-box", 1500).then(() => { if (!quick.on) setAsking(true); }); }, 400);
    return () => clearTimeout(t);
  }, [auto]); // eslint-disable-line react-hooks/exhaustive-deps
  const [name, setName] = useState(quick.name || "");
  useEffect(() => setName(quick.name || ""), [quick.name]);
  const tick = (v) => {
    if (v) { setAsking(true); return; }
    onQuick(false);
    toast.success("Quick Trips and Provisioning is off. Crew are back on Trip Planning, Meal Plans and Provisioning.");
  };
  const confirm = (opts) => {
    onQuick(true, opts);
    setAsking(false);
    toast.success(opts.fresh ? "Provisions copied to the Quick Provisions List" : "Quick Trips and Provisioning is on");
  };
  return (
    <div className={`flex flex-col gap-2 rounded-md border-[1.5px] px-3 py-2 ${quick.on ? "border-[var(--red)] bg-red-50" : "border-[var(--line)]"}`} data-autosave data-no-dirty data-testid="quick-trips-box">
      <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm font-bold">
        <Checkbox checked={quick.on} onCheckedChange={(v) => tick(!!v)} className="h-5 w-5" data-testid="quick-trips-checkbox" />
        Quick Trips and Provisioning
      </label>
      {quick.on && (
        <>
          <label htmlFor="quick-trip-name-box" className="flex flex-col gap-1">
            <span className="field-label">Quick trip name</span>
            <input id="quick-trip-name-box" value={name} maxLength={80} placeholder="e.g. Saturday at Tawa Bay" onChange={(e) => setName(e.target.value)}
              onBlur={() => name.trim() !== (quick.name || "") && onName(name.trim())} className="field-input bg-white" data-testid="quick-trip-name-box-input" />
          </label>
          <button type="button" className="btn-ghost h-11 justify-center gap-2 bg-white" onClick={() => window.dispatchEvent(new Event("mbp:quick-shoppers"))} data-testid="crew-quick-shoppers-btn">
            <ShoppingBasket className="h-4 w-4" /> Quick Assign Shoppers
          </button>
        </>
      )}
      <QuickTripsDialog open={asking} name={quick.name} hasList={quick.hasList} tripAssigned={quick.tripAssigned} onConfirm={confirm} onClose={() => setAsking(false)} />
    </div>
  );
};

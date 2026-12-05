import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DetailsSection } from "@/components/boat/telemetry/DetailsSection";
import { TelemetrySection } from "@/components/boat/telemetry/TelemetrySection";
import { PetsSection } from "@/components/boat/PetsSection";
import { ColourField } from "@/components/boat/telemetry/ColourField";
import { HullSpeedHint } from "@/components/boat/telemetry/HullSpeedHint";
import { WeightPanel } from "@/components/boat/weights/WeightPanel";
import { switchWeights } from "@/lib/weights";
import { useCrewDiet } from "@/lib/crewDiet";
import { PLANNED } from "@/components/boat/departure/NextStep";
import useBoatTypes from "@/hooks/useBoatTypes";

const OTHER = "__other";
const IDENTITY_NEEDED = "Please fill in Make, Model and Year of manufacture first";
const identityReady = (b) => !!(b.make?.trim() && b.model?.trim() && /^\d{4}$/.test(b.year_built || ""));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const crewSplit = (boat) => {
  const pob = boat.pob || 1;
  const children = Math.min(boat.children || 0, pob);
  return { pob, children, adults: pob - children };
};
export const pobText = (boat) => {
  const { pob, children, adults } = crewSplit(boat);
  return children ? `${pob} POB (${plural(adults, "adult", "adults")}, ${plural(children, "child", "children")})` : `${pob} POB`;
};

export const BoatTypeField = ({ value, onChange }) => {
  const types = useBoatTypes();
  const [other, setOther] = useState(!!value && !types.includes(value));
  useEffect(() => { if (value) setOther(!types.includes(value)); }, [value, types]);
  const pick = (v) => { setOther(v === OTHER); onChange(v === OTHER ? "" : v); };
  return (
    <label htmlFor="boat-type" className="flex min-w-0 flex-col gap-1">
      <span className="field-label">Boat type</span>
      <select id="boat-type" value={other ? OTHER : value || ""} onChange={(e) => pick(e.target.value)} className="field-input" data-testid="boat-type-select">
        <option value="">Choose...</option>
        {types.map((t) => <option key={t} value={t}>{t}</option>)}
        <option value={OTHER}>Other...</option>
      </select>
      {other && <input value={value} maxLength={60} placeholder="e.g. Gaff Cutter" onChange={(e) => onChange(e.target.value)} className="field-input" aria-label="Your boat type" data-testid="boat-type-other-input" />}
    </label>
  );
};

// Whole-number box that only saves valid values and snaps back on blur.
const IntField = ({ id, label, value, min, max, onChange, placeholder }) => {
  const [text, setText] = useState(value === "" || value == null ? "" : String(value));
  useEffect(() => setText(value === "" || value == null ? "" : String(value)), [value]);
  const set = (raw) => {
    setText(raw);
    if (raw === "" && min === 0) { onChange(0); return; }
    const n = Math.floor(Number(raw));
    if (raw !== "" && n >= min && n <= max) onChange(n);
  };
  return (
    <label htmlFor={id} className="flex min-w-0 flex-col gap-1">
      <span className="field-label">{label}</span>
      <input id={id} type="number" inputMode="numeric" min={min} max={max} step="1" value={text} placeholder={placeholder} data-testid={`${id}-input`} className="field-input"
        onChange={(e) => set(e.target.value)} onBlur={() => setText(value === "" || value == null || (min === 0 && !value) ? "" : String(value))} />
    </label>
  );
};

export const TextField = ({ id, label, value, placeholder, onChange }) => (
  <label htmlFor={id} className="flex min-w-0 flex-col gap-1">
    <span className="field-label">{label}</span>
    <input id={id} type="text" value={value || ""} maxLength={60} placeholder={placeholder} data-testid={`${id}-input`} className="field-input" onChange={(e) => onChange(e.target.value)} />
  </label>
);

const DIM_RE = /^\d{0,4}([.,]\d{0,2})?$/;
const DimField = ({ id, label, value, unit, onChange }) => (
  <label htmlFor={id} className="flex min-w-0 flex-col gap-1">
    <span className="field-label">{label}</span>
    <span className="relative">
      <input id={id} type="text" inputMode="decimal" value={value || ""} placeholder="Optional" data-testid={`${id}-input`} className="field-input w-full pr-9"
        onChange={(e) => DIM_RE.test(e.target.value) && onChange(e.target.value.replace(",", "."))} />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[var(--muted)]">{unit}</span>
    </span>
  </label>
);

const UnitToggle = ({ value, onChange }) => (
  <div className="flex items-center justify-between gap-2" role="radiogroup" aria-label="Measurement units">
    <span className="field-label">Measurements in</span>
    <div className="flex overflow-hidden rounded-md border-[1.5px] border-[var(--line)]">
      {[["m", "Metres"], ["ft", "Feet"]].map(([u, text]) => (
        <button key={u} type="button" role="radio" aria-checked={value === u} onClick={() => onChange(u)} data-testid={`boat-units-${u}`}
          className={`h-9 px-3 text-sm font-bold [transition:background-color_.15s] ${value === u ? "bg-[var(--navy)] text-white" : "bg-white"}`}>{text}</button>
      ))}
    </div>
  </div>
);

// setup: Boat Inventory Set Up ({ status: start | continue | done, onOpen }), yellow until it's complete.
// photo: the boat photo picker, shown after the pets.
export const AdditionalDetailsDialog = ({ open, boat, onChange, onClose, returnFocus, onMakeKit, onMaintSetup, maintDone, setup, photo = null }) => {
  const { pob, children, adults } = crewSplit(boat);
  const unit = boat.units === "ft" ? "ft" : "m";
  const setPob = (n) => { onChange("pob", n); if ((boat.children || 0) >= n) onChange("children", n - 1); };
  // Persons on board follows the crew who replied "I'm in" plus the skipper, until the skipper types their own number.
  const inCount = useCrewDiet()?.in_count || 0;
  const crewPob = inCount ? inCount + 1 : 0;
  useEffect(() => { if (open) window.dispatchEvent(new Event("mbp:register-changed")); }, [open]);
  useEffect(() => { if (open && crewPob && !boat.pob_manual && pob !== crewPob) setPob(crewPob); }, [open, crewPob]); // eslint-disable-line react-hooks/exhaustive-deps
  const typePob = (n) => { setPob(n); if (crewPob) onChange("pob_manual", true); };
  const useCrew = () => { setPob(crewPob); onChange("pob_manual", false); };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent guard={false} className="max-h-[90vh] max-w-md overflow-y-auto" data-testid="additional-details-dialog" onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => { if (returnFocus?.current) { e.preventDefault(); returnFocus.current.focus(); } }}>
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-extrabold">Boat details - Additional details</DialogTitle>
          <DialogDescription className="text-left text-sm">All optional. Boat type and people on board fill in your Mayday and Pan-Pan calls. Make, model and year help the Magic Mariner with your Boat Budget.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="col-span-2 grid grid-cols-3 items-start gap-2.5" data-testid="boat-identity-row">
            <BoatTypeField value={boat.boat_type || ""} onChange={(v) => onChange("boat_type", v)} />
            <TextField id="boat-make" label="Make" value={boat.make} placeholder="e.g. Beneteau" onChange={(v) => onChange("make", v)} />
            <TextField id="boat-model" label="Model" value={boat.model} placeholder="e.g. Oceanis 38" onChange={(v) => onChange("model", v)} />
            <label htmlFor="boat-year" className="flex min-w-0 flex-col gap-1" data-testid="boat-year-row">
              <span className="field-label">Year of manufacture</span>
              <input id="boat-year" inputMode="numeric" value={boat.year_built || ""} placeholder="e.g. 2012"
                onChange={(e) => onChange("year_built", e.target.value.replace(/\D/g, "").slice(0, 4))}
                className="field-input" data-testid="boat-year-input" />
            </label>
            {onMaintSetup && <p className="col-span-2 self-end pb-2 text-xs text-[var(--muted)]" data-testid="boat-year-hint">Make, model and year of manufacture are needed for Boat Maintenance lists.</p>}
            {/* All the maintenance lists are on the boat; deleting any brings the Create button back. */}
            {onMaintSetup && maintDone && (
              <label className="col-span-3 flex min-h-10 cursor-not-allowed items-center gap-2 rounded-md border-[1.5px] border-[var(--green)] bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-900"
                onClick={() => toast.message("All the Boat Maintenance lists are on your boat. Delete one to create it again.")} data-testid="maint-setup-done">
                <input type="checkbox" checked readOnly disabled className="h-5 w-5 accent-[var(--green)]" data-testid="maint-setup-done-checkbox" /> Boat Maintenance lists Done
              </label>
            )}
            {onMaintSetup && !maintDone && (
              <button type="button" onClick={() => (identityReady(boat) ? onMaintSetup() : toast.error(IDENTITY_NEEDED))}
                className="btn-ghost col-span-3 h-10 min-h-0 justify-start gap-1.5 px-3 text-sm" data-testid="maint-setup-open-btn">
                <Sparkles className="h-4 w-4 shrink-0" /> Create Boat Maintenance lists...
              </button>
            )}
            {setup?.status === "done" && (
              <label className="col-span-3 flex min-h-10 cursor-not-allowed items-center gap-2 rounded-md border-[1.5px] border-[var(--green)] bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-900"
                onClick={() => toast.message("in Boat Inventory, remove all coloured zones on current zone schematic to enable a different schematic to be chosen.")}
                title="in Boat Inventory, remove all coloured zones on current zone schematic to enable a different schematic to be chosen." data-testid="inventory-setup-done">
                <input type="checkbox" checked readOnly disabled className="h-5 w-5 accent-[var(--green)]" data-testid="inventory-setup-done-checkbox" /> Boat Inventory Set Up complete
              </label>
            )}
            {setup && setup.status !== "done" && (
              <button type="button" onClick={setup.onOpen}
                className={`btn-ghost col-span-3 h-auto min-h-10 justify-start gap-1.5 px-3 py-2 text-left text-sm ${PLANNED}`} data-testid="inventory-setup-open-btn">
                <Sparkles className="h-4 w-4 shrink-0" /> {setup.status === "continue" ? "Continue to Set Up Boat Inventory..." : "Set up Boat Inventory..."}
              </button>
            )}
          </div>
          <div className="col-span-2 grid grid-cols-2 items-start gap-2.5" data-testid="boat-colour-row">
            <ColourField id="hull-colour" label="Hull colour" value={boat.hull_colour} onChange={(v) => onChange("hull_colour", v)} />
            <ColourField id="deck-colour" label="Deck colour" value={boat.deck_colour} onChange={(v) => onChange("deck_colour", v)} />
          </div>
          <div className="col-span-2 grid grid-cols-3 items-end gap-2.5" data-testid="pob-row">
            <IntField id="pob" label="Persons on board" value={pob} min={1} max={999} onChange={typePob} />
            <IntField id="children" label="Children" value={children || ""} min={0} max={Math.max(0, pob - 1)} placeholder="None" onChange={(n) => onChange("children", n)} />
            <div className="flex min-w-0 flex-col justify-end gap-1 pb-2" data-testid="pob-split">
              <span className="text-sm"><b data-testid="pob-adults">{adults}</b> {adults === 1 ? "adult" : "adults"}</span>
              <span className="text-sm text-[var(--muted)]"><b data-testid="pob-children">{children}</b> {children === 1 ? "child" : "children"}</span>
            </div>
          </div>
          {crewPob > 0 && (
            <div className="col-span-2 -mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]" data-testid="pob-crew-hint">
              {boat.pob_manual || pob !== crewPob
                ? <><span>{inCount} crew replied "I'm in" + you = {crewPob}.</span>
                    <button type="button" className="font-bold text-[var(--navy)] underline underline-offset-2" onClick={useCrew} data-testid="pob-use-crew-btn">Use crew count ({crewPob})</button></>
                : <span>Worked out from {inCount} crew who replied "I'm in" + you. Type a number to change it.</span>}
            </div>
          )}
          <label htmlFor="mmsi" className="col-span-2 flex min-w-0 flex-col gap-1">
            <span className="field-label">MMSI number</span>
            <input id="mmsi" type="text" inputMode="numeric" maxLength={9} value={boat.mmsi || ""} placeholder="9 digits, optional" data-testid="mmsi-input" className="field-input font-mono"
              onChange={(e) => onChange("mmsi", e.target.value.replace(/\D/g, "").slice(0, 9))} />
            {boat.mmsi && boat.mmsi.length !== 9 && <span className="text-xs font-bold text-[var(--red)]" data-testid="mmsi-warning">An MMSI number has 9 digits</span>}
          </label>
          <label className="col-span-2 -mt-1 flex cursor-pointer items-center gap-2 text-sm font-bold" data-testid="no-mmsi">
            <input type="checkbox" checked={!!boat.no_mmsi} onChange={(e) => onChange("no_mmsi", e.target.checked)} className="h-5 w-5 accent-[var(--navy)]" data-testid="no-mmsi-checkbox" /> No MMSI
          </label>
          <TextField id="shore-name" label="Shore contact name" value={boat.shore_name || ""} placeholder="Their name" onChange={(v) => onChange("shore_name", v.slice(0, 60))} />
          <label className="flex cursor-pointer items-end gap-2 pb-3 text-sm font-bold" data-testid="no-shore">
            <input type="checkbox" checked={!!boat.no_shore} onChange={(e) => onChange("no_shore", e.target.checked)} className="h-5 w-5 accent-[var(--navy)]" data-testid="no-shore-checkbox" /> No shore contact
          </label>
          {!boat.no_shore && <div className="col-span-2"><TextField id="shore-phone" label="Shore contact phone (texted a confirmed MAYDAY or PAN-PAN)" value={boat.shore_phone || ""} placeholder="Mobile, e.g. +64 21 555 1234" onChange={(v) => onChange("shore_phone", v.slice(0, 30))} /></div>}
          <DetailsSection title="Vessel Telemetry / Vessel Dimensions" testId="dimensions-section"
            summary={[["LOA", boat.loa], ["LWL", boat.lwl], ["Beam", boat.beam], ["Draft", boat.draft], ["Mast", boat.mast_height]].filter(([, v]) => v).map(([k, v]) => `${k} ${v} ${unit}`).join(" · ") || "LOA, LWL, beam, draft and mast height"}>
            <div className="col-span-2"><UnitToggle value={unit} onChange={(u) => { if (u !== unit) switchWeights(boat, u, onChange); onChange("units", u); }} /></div>
            <DimField id="loa" label="LOA (length overall)" value={boat.loa} unit={unit} onChange={(v) => onChange("loa", v)} />
            <DimField id="lwl" label="LWL (waterline length)" value={boat.lwl} unit={unit} onChange={(v) => onChange("lwl", v)} />
            <HullSpeedHint boat={boat} onUse={(v) => onChange("cruise_kn", v)} testId="dimensions-hull-speed" />
            <DimField id="beam" label="Beam" value={boat.beam} unit={unit} onChange={(v) => onChange("beam", v)} />
            <DimField id="draft" label="Draft" value={boat.draft} unit={unit} onChange={(v) => onChange("draft", v)} />
            <DimField id="mast-height" label="Mast height" value={boat.mast_height} unit={unit} onChange={(v) => onChange("mast_height", v)} />
          </DetailsSection>
          <TelemetrySection boat={boat} onChange={onChange} />
          <WeightPanel boat={boat} onChange={onChange} />
          <IntField id="trip-days" label="Trip duration (days)" value={boat.trip_days || ""} min={0} max={365} placeholder="Optional" onChange={(n) => onChange("trip_days", n)} />
          <PetsSection pets={boat.pets || []} units={unit} onChange={(p) => onChange("pets", p)} onMakeKit={onMakeKit && (async () => { if (await onMakeKit()) onClose(); })} />
          {photo && (
            <div className="col-span-2 flex flex-col gap-1" data-testid="additional-details-photo">
              <span className="field-label">Boat photo</span>
              {photo}
            </div>
          )}
        </div>
        <button type="button" className="btn-solid h-11 justify-center" onClick={onClose} data-testid="additional-details-done-btn">Done</button>
      </DialogContent>
    </Dialog>
  );
};

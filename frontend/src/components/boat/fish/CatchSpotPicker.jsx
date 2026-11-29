import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPosition } from "@/hooks/useGps";

const PIN = L.divIcon({ className: "", html: '<span class="boat-dot"></span>', iconSize: [18, 18], iconAnchor: [9, 9] });

// Map Pick: tap where the fish was caught (or drag the earlier pick), then Confirm.
// start: the earlier pick; near: the GPS fix, to centre the map on.
export const CatchSpotPicker = ({ start, near, onConfirm, onClose }) => {
  const box = useRef(null);
  const [pt, setPt] = useState(start || null);
  useEffect(() => {
    let m;
    const t = setTimeout(() => {
      if (!box.current) return;
      const at = start || near;
      m = L.map(box.current, { doubleClickZoom: false }).setView(at ? [at.lat, at.lon] : [-36.84, 174.76], at ? 13 : 8);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "&copy; OpenStreetMap" }).addTo(m);
      L.tileLayer("https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "&copy; OpenSeaMap" }).addTo(m);
      let pin = null;
      const place = (ll) => {
        if (!pin) {
          pin = L.marker(ll, { icon: PIN, draggable: true, title: "Where the fish was caught" }).addTo(m);
          pin.on("dragend", () => { const p = pin.getLatLng(); setPt({ lat: p.lat, lon: p.lng }); });
        } else pin.setLatLng(ll);
        setPt({ lat: ll.lat, lon: ll.lng });
      };
      if (start) place(L.latLng(start.lat, start.lon));
      m.on("click", (e) => place(e.latlng));
      setTimeout(() => m.invalidateSize(), 250);
    }, 60);
    return () => { clearTimeout(t); m?.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const confirm = () => onConfirm({ lat: +pt.lat.toFixed(5), lon: +pt.lon.toFixed(5), text: formatPosition(pt.lat, pt.lon) });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-lg gap-3 rounded-lg border-2 border-[var(--navy)] p-3" data-testid="fish-map-pick-dialog">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-extrabold uppercase tracking-tight">Map Pick</DialogTitle>
          <DialogDescription className="text-sm font-semibold text-[var(--ink)]" data-testid="fish-map-pick-advice">
            {start ? "Drag the point (or tap the map) to where the fish was caught, then Confirm." : "Tap the map where the fish was caught, then Confirm. You can drag the point to fine-tune it."}
          </DialogDescription>
        </DialogHeader>
        <div ref={box} className="h-[55dvh] w-full rounded-md border-[1.5px] border-[var(--line)]" data-testid="fish-map-pick-map" data-no-dirty />
        <p className="text-xs font-bold text-[var(--muted)]" data-testid="fish-map-pick-point">{pt ? `MAP Point: ${formatPosition(pt.lat, pt.lon)}` : "No point picked yet"}</p>
        <div className="flex gap-2">
          <button type="button" className="btn-solid h-11 flex-1 justify-center disabled:opacity-40" disabled={!pt} onClick={confirm} data-testid="fish-map-pick-confirm-btn">Confirm</button>
          <button type="button" className="btn-ghost h-11 flex-1 justify-center" onClick={onClose} data-testid="fish-map-pick-cancel-btn">Cancel</button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

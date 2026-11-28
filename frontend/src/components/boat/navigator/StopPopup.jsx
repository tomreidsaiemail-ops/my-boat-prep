import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StopStatus } from "@/components/boat/navigator/StopDetails";
import { PointPosition } from "@/components/boat/navigator/PointPosition";

// Route Map: a tapped pin or stop pops up its place name, status and latitude and longitude (each copyable).
export const StopPopup = ({ i, stop, legs, sailed, onClose }) => (
  <Dialog open onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="w-[calc(100%-1.5rem)] max-w-sm gap-2 rounded-lg border-2 border-[var(--navy)] p-4" data-testid="stops-map-point-popup" onOpenAutoFocus={(e) => e.preventDefault()}>
      <DialogHeader className="text-left">
        <DialogTitle className="break-words pr-6 text-base font-extrabold text-[var(--navy)]" data-testid="stops-map-point-popup-name">{i + 1}) {stop.name || `Point ${i + 1}`}</DialogTitle>
        <DialogDescription className="sr-only">Status and position of this stop</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1" data-testid="stops-map-point-popup-status">
        <StopStatus i={i} legs={legs} sailed={sailed} testId="stops-map-point-popup" />
      </div>
      <PointPosition pos={stop.pos} testId="stops-map-point-position" />
    </DialogContent>
  </Dialog>
);

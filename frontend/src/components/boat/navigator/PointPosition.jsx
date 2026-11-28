import { Copy } from "lucide-react";
import { toast } from "sonner";

// 41°06.012′S, rounded to the thousandth of a minute.
const ddm = (v, pos, neg) => {
  const m = Math.round(Math.abs(v) * 60000) / 1000;
  const d = Math.floor(m / 60);
  return `${d}°${(m - d * 60).toFixed(3).padStart(6, "0")}′${v < 0 ? neg : pos}`;
};
export const latLonDDM = ({ lat, lon }) => `${ddm(lat, "N", "S")} ${ddm(lon, "E", "W")}`;
export const latLonDec = ({ lat, lon }) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

const copy = (text) => {
  const fail = () => toast.error("Couldn't copy here. Press and hold the position to select it instead.");
  if (!navigator.clipboard) { fail(); return; }
  navigator.clipboard.writeText(text).then(() => toast.success(`Copied ${text}`), fail);
};

const Row = ({ text, label, testId }) => (
  <div className="flex items-center gap-1.5">
    <span className="min-w-0 flex-1 select-all break-words font-mono text-xs font-semibold text-[var(--navy)]" data-testid={`${testId}-text`}>{text}</span>
    <button type="button" onClick={() => copy(text)} aria-label={`Copy ${label}`} title={`Copy ${label}`}
      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border-[1.5px] border-[var(--navy)] bg-white px-2 text-[11px] font-bold text-[var(--navy)] [transition:background-color_.15s] hover:bg-slate-100" data-testid={`${testId}-copy-btn`}>
      <Copy className="h-3.5 w-3.5" /> Copy
    </button>
  </div>
);

// A point's latitude and longitude, in degrees and minutes and in decimal degrees, each with its own Copy.
export const PointPosition = ({ pos, testId = "point-position" }) => (
  <div className="flex flex-col gap-1 rounded-md border border-[var(--line)] bg-slate-50 px-2 py-1.5" data-testid={testId}>
    <p className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--muted)]">Latitude and longitude</p>
    {pos ? (
      <>
        <Row text={latLonDDM(pos)} label="degrees and minutes" testId={`${testId}-ddm`} />
        <Row text={latLonDec(pos)} label="decimal degrees" testId={`${testId}-dec`} />
      </>
    ) : <p className="text-xs font-semibold italic text-[var(--muted)]" data-testid={`${testId}-none`}>No pin on the map yet.</p>}
  </div>
);

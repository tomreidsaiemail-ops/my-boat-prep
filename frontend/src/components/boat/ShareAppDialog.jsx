import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Download, Fish, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FISH_LAUNCH_URL, FISH_SHARE_URL } from "@/lib/launch";

const APP_URL = "https://myboatprep.com";
const APP_TEXT = "Boat checklists, Ship's Log and Mayday scripts for skippers. Works offline at sea.";
const FISH_TEXT = "Photo your catch and the Magic Fish Whisperer names the species, with local rules and recipes.";
const PRINT_PX = 2048;

const share = async (url, text) => {
  if (navigator.share) {
    try { await navigator.share({ title: "My Boat Prep", text, url }); }
    catch (e) { if (e.name !== "AbortError") toast.error("Couldn't open sharing on this phone"); }
    return;
  }
  try { await navigator.clipboard.writeText(url); toast.success("Link copied, paste it anywhere to share"); }
  catch { toast.error("Couldn't share on this device"); }
};

// One QR code: on screen, a 2048 px copy for printing, its address, Share link and Download QR for printing.
// shareUrl: the link shared, when it differs from the QR (the Fish Whisperer's, with its own preview picture).
const QrPanel = ({ url, shareUrl = url, label, text, file, testId }) => {
  const printRef = useRef(null);
  const download = () => {
    const svg = printRef.current?.querySelector("svg");
    if (!svg) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = PRINT_PX;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, PRINT_PX, PRINT_PX);
      ctx.drawImage(img, 0, 0, PRINT_PX, PRINT_PX);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = file;
      a.click();
      toast.success("QR code saved. It's 2048 pixels, sharp enough for flyers and stickers.");
    };
    img.onerror = () => toast.error("Couldn't make the QR picture on this device");
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  };
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="rounded-lg border-2 border-[var(--navy)] bg-white p-4" data-testid={`${testId}-qr`}>
        <QRCodeSVG value={url} size={220} level="M" marginSize={1} fgColor="#0f172a" bgColor="#ffffff" title={`QR code for ${label}`} />
      </div>
      <div ref={printRef} className="hidden" data-testid={`${testId}-qr-print`}>
        <QRCodeSVG value={url} size={PRINT_PX} level="H" marginSize={4} fgColor="#000000" bgColor="#ffffff" />
      </div>
      <p className="break-all text-center font-mono text-base font-bold" data-testid={`${testId}-url`}>{label}</p>
      <button type="button" className="btn-solid h-12 w-full justify-center gap-2" onClick={() => share(shareUrl, text)} data-testid={`${testId}-btn`}>
        <Share2 className="h-4 w-4" /> Share link
      </button>
      <button type="button" className="btn-ghost h-12 w-full justify-center gap-2" onClick={download} data-testid={`${testId}-download-btn`}>
        <Download className="h-4 w-4" /> Download QR for printing
      </button>
    </div>
  );
};

const Tab = ({ on, onClick, testId, children }) => (
  <button type="button" onClick={onClick} aria-pressed={on} data-testid={testId}
    className={`h-10 flex-1 rounded-md text-sm font-bold [transition:background-color_.15s] ${on ? "bg-[var(--navy)] text-white" : "bg-white text-[var(--navy)] hover:bg-slate-50"}`}>{children}</button>
);

export const ShareAppDialog = ({ open, onClose }) => {
  const [tab, setTab] = useState("app");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[94vh] max-w-sm overflow-y-auto rounded-lg border-2 border-[var(--navy)]" data-testid="share-app-dialog">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-extrabold uppercase tracking-tight">Share the app</DialogTitle>
          <DialogDescription>Crew and friends scan this with their phone camera to open My Boat Prep.</DialogDescription>
        </DialogHeader>
        <div className="flex gap-1 rounded-lg bg-[var(--panel)] p-1">
          <Tab on={tab === "app"} onClick={() => setTab("app")} testId="share-tab-app">My Boat Prep</Tab>
          <Tab on={tab === "launch"} onClick={() => setTab("launch")} testId="share-tab-launches">Specific Launches</Tab>
        </div>
        {tab === "app" ? (
          <QrPanel url={APP_URL} label="myboatprep.com" text={APP_TEXT} file="myboatprep-qr-code.png" testId="share-app" />
        ) : (
          <div className="flex flex-col gap-3" data-testid="share-launches">
            <div className="flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--navy)] px-3 py-1.5 text-xs font-bold text-white" aria-current="true" data-testid="share-launch-fish-tab">
                <Fish className="h-3.5 w-3.5" /> Magic Fish Whisperer
              </span>
            </div>
            <h3 className="font-display text-lg font-extrabold leading-tight" data-testid="share-launch-fish-title">Magic Fish Whisperer Direct Launch</h3>
            <p className="text-sm text-[var(--muted)]">Scanning it opens My Boat Prep with the Magic Fish Whisperer as home, straight to photographing a catch.</p>
            <QrPanel url={FISH_LAUNCH_URL} shareUrl={FISH_SHARE_URL} label="myboatprep.com/?launch=fish" text={FISH_TEXT} file="magic-fish-whisperer-qr-code.png" testId="share-fish" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

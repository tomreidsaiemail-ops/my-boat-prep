import { MapPin } from "lucide-react";
import { useDistressHighlight } from "@/lib/glow";
import { NetworkToggle } from "@/components/boat/NetworkToggle";
import { AccountMenu } from "@/components/boat/AccountMenu";
import { AppMenu } from "@/components/boat/AppMenu";
import { BroadcastBubble } from "@/components/boat/BroadcastBubble";

export const BrandMark = () => (
  <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" role="img" aria-label="My Boat Prep" data-testid="brand-mark">
    <circle cx="24" cy="24" r="22.5" fill="#fff" stroke="var(--navy)" strokeWidth="2.5" />
    <path d="M23 8v21" stroke="var(--navy)" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M24.2 9.5 34 28h-9.8z" fill="var(--navy)" />
    <path d="M21.8 13 14 28h7.8z" fill="var(--blue)" />
    <path d="M10 30.5h28l-3.6 5.2a2 2 0 0 1-1.6.8H15.2a2 2 0 0 1-1.6-.8z" fill="var(--navy)" />
    <text x="24" y="43.5" textAnchor="middle" fontSize="7" fontWeight="800" fontFamily="Public Sans, sans-serif" fill="var(--navy)">MBP</text>
    <circle cx="37.5" cy="11" r="5" fill="var(--green)" stroke="#fff" strokeWidth="1.4" />
    <path d="m35.2 11.1 1.6 1.6 3-3.2" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const PILL = "h-6 whitespace-nowrap rounded-md px-1.5 text-[10px] font-extrabold uppercase shadow-sm [transition:transform_.1s] active:scale-95 sm:px-2.5 sm:text-[11px] sm:tracking-wide";
// Light grey until MAYDAY set up has everything the scripts need; they still open the call.
const GREY = "border border-slate-300 bg-slate-200 text-slate-600";

export const Header = ({ gps, online, pending, onGoOffline, onGoOnline, broadcast, broadcastSent, tripDate, onDateChange, onOpenFaq, onBartender, onFish, onShopScan, onSyncStores, onBuilder, onImport, onMayday, onPanPan, distressReady = true, onDistressSetup, helpPanels, onModelWalkthrough, wizards, onTransfer, onRequestTransfer, welcome, listTools }) => {
  const held = useDistressHighlight() ? "mbp-glow" : "";
  return (
  <header className="flex flex-col gap-3 border-b-2 border-[var(--navy)] pb-4" data-testid="app-header">
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <BrandMark />
        <h1 className={`min-w-0 truncate whitespace-nowrap font-display font-extrabold tracking-tight sm:text-3xl ${broadcast ? "text-sm min-[400px]:text-xl" : "text-xl"}`} data-testid="app-title">My Boat Prep</h1>
      </div>
      <div className="flex items-start gap-1">
        <BroadcastBubble mode={broadcast} sent={broadcastSent} gps={gps} />
        <NetworkToggle online={online} pending={pending} onGoOffline={onGoOffline} onGoOnline={onGoOnline} />
      </div>
    </div>
    <div className="flex items-center justify-between gap-2">
      <label className="flex flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:gap-2" htmlFor="trip-date">
        <span className="field-label">Date</span>
        <input id="trip-date" type="date" value={tripDate} onChange={(e) => e.target.value && onDateChange(e.target.value)}
          className="h-11 rounded-md bg-[var(--navy)] px-1.5 font-mono text-xs font-bold sm:px-2.5 sm:text-sm text-white [color-scheme:dark] focus:outline-none focus:ring-4 focus:ring-[var(--blue)]/30" data-testid="date-input" />
      </label>
      <div className="ml-auto flex min-w-0 flex-col items-end gap-1">
        <div className={`flex min-w-0 items-start gap-1 break-words rounded text-right font-mono text-[11px] font-semibold leading-tight ${held} ${broadcast && broadcast !== "b300" ? "text-[#1d4ed8]" : gps.status === "ok" ? "text-[var(--navy)]" : "text-[var(--muted)]"}`} data-testid="gps-position" data-relayed={!!broadcast && broadcast !== "b300"}>
          <MapPin className="mt-px h-3 w-3 shrink-0" />
          <span className="flex flex-col items-end" data-testid="gps-position-text">{gps.text.split(" / ").map((line) => <span key={line} className="whitespace-nowrap">{line}</span>)}</span>
        </div>
        {onMayday && (
          <div className="flex items-center gap-1 max-sm:flex-col max-sm:items-end" data-testid="distress-buttons" data-ready={distressReady}>
            {!distressReady && onDistressSetup && <button type="button" onClick={onDistressSetup} className={`${PILL} bg-[var(--red)] text-white`} data-testid="distress-setup-btn">Set up</button>}
            <div className="flex gap-1 rounded-md" data-testid="distress-call-buttons">
              <button type="button" onClick={onMayday} className={`${PILL} ${distressReady ? "bg-[var(--red)] text-white" : GREY} ${held}`} data-testid="mayday-btn">Mayday</button>
              <button type="button" onClick={onPanPan} className={`${PILL} ${distressReady ? "bg-orange-500 text-white" : GREY} ${held}`} data-testid="panpan-btn">Pan-Pan</button>
            </div>
          </div>
        )}
      </div>
      <AppMenu onOpenFaq={onOpenFaq} onBartender={onBartender} onFish={onFish} onShopScan={onShopScan} onSyncStores={onSyncStores} onBuilder={onBuilder} onImport={onImport} helpPanels={helpPanels} onModelWalkthrough={onModelWalkthrough} wizards={wizards} onTransfer={onTransfer} onRequestTransfer={onRequestTransfer} welcome={welcome} listTools={listTools} />
      <AccountMenu />
    </div>
  </header>
  );
};

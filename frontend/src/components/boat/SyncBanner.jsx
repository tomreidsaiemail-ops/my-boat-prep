import { CloudOff } from "lucide-react";

// No signal: this phone's copy keeps everything working, Magic features wait, and changes queue in the outbox.
export const SyncBanner = ({ online, pending }) =>
  online ? null : (
    <div role="status" data-testid="offline-banner" className="mbp-pop flex items-start gap-2.5 rounded-md bg-[var(--amber)] px-3 py-2.5 text-white">
      <CloudOff className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <b className="text-sm font-extrabold" data-testid="offline-banner-title">Offline — local copy active</b>
        <span className="text-xs font-semibold" data-testid="offline-banner-text">Checklists, Boat Inventory and the Ship&apos;s Log keep working on this phone. Magic Scan and Magic Bartender need a signal; Fish Whisperer saves catch photos to identify later.</span>
        {pending > 0 && <span className="text-xs font-bold" data-testid="outbox-banner">Outbox: <span data-testid="outbox-count">{pending}</span> unsynced changes queued, sent when signal returns.</span>}
      </div>
    </div>
  );

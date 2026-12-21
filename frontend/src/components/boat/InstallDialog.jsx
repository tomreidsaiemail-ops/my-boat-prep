import { CheckCircle2, Smartphone } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { INSTALL_DISMISS_KEY, isStandalone, resetInstallCard } from "@/lib/install";
import { InstallSteps } from "@/components/boat/InstallSteps";
import { useInstallState } from "@/components/boat/InstallPrompt";

// My Boat Prep menu > Install App: install any time, even before the third visit or after the card was dismissed.
export const InstallDialog = ({ open, onClose }) => {
  const refresh = useInstallState();
  const installed = isStandalone();
  const dismissed = !!localStorage.getItem(INSTALL_DISMISS_KEY);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[calc(100%-1.5rem)] max-w-md rounded-lg border-2 border-[var(--navy)]" data-testid="install-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-xl font-extrabold text-[var(--navy)]"><Smartphone className="h-5 w-5" /> Install My Boat Prep</DialogTitle>
          <DialogDescription className="text-sm">It opens full screen like an app, and works at sea with no signal.</DialogDescription>
        </DialogHeader>
        {installed ? (
          <p className="flex items-start gap-2 rounded-md bg-emerald-50 p-3 text-sm font-semibold text-emerald-800" data-testid="install-dialog-installed">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> You&apos;re using the installed My Boat Prep app on this device.
          </p>
        ) : <InstallSteps testId="install-dialog" onDone={(ok) => (ok ? onClose() : refresh())} />}
        {!installed && dismissed && (
          <button type="button" className="self-start text-xs font-bold text-[var(--muted)] underline underline-offset-2" onClick={() => { resetInstallCard(); onClose(); }} data-testid="install-dialog-reset-btn">
            Show the install reminder card again
          </button>
        )}
      </DialogContent>
    </Dialog>
  );
};

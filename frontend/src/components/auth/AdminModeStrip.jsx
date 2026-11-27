import { useEffect } from "react";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

// The account that keeps the master Model Vessel every skipper's copy comes from.
const MODEL_SKIPPER = "modelskipper@myboatprep.com";

// Signed in as admin: a red page and a strip on every screen, so admin edits are never made by accident.
// Signed in as the Model Skipper: a deep purple page and strip, as changes reach every skipper's Model Vessel.
export const AdminModeStrip = () => {
  const { user } = useAuth();
  const on = !!user?.is_admin;
  const master = (user?.email || "").trim().toLowerCase() === MODEL_SKIPPER;
  useEffect(() => {
    document.body.classList.toggle("admin-mode", on);
    document.body.classList.toggle("master-mode", master);
    return () => document.body.classList.remove("admin-mode", "master-mode");
  }, [on, master]);
  if (!on && !master) return null;
  return (
    <div className={`sticky top-0 z-[60] flex items-center justify-center gap-2 px-3 py-1.5 text-center text-xs font-extrabold uppercase tracking-wide text-white print:hidden ${master ? "bg-[#2e1065]" : "bg-[var(--red)]"}`}
      role="status" data-testid={master ? "model-skipper-strip" : "admin-mode-strip"}>
      <ShieldAlert className="h-4 w-4 shrink-0" /> {master ? "Model Skipper: changes reach every skipper's Model Vessel" : "Admin mode: changes affect every skipper"}
    </div>
  );
};

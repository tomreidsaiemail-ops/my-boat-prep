import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, apiError } from "@/lib/api";

const HINT = "e.g. Curry, Salad, Soup, Indian, Indonesian, Thai, Japanese, Kiwi.   With lentils or rice or noodles.  Fishcakes etc";

// Suggest Something Else...: Magic suggests another meal for this catch from the skipper's phrase; it replaces the meal shown.
export const SuggestMeal = ({ catchId, fish, onMeal }) => {
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post(`/ai/fish/${catchId}/meal`, { phrase: phrase.trim() });
      onMeal(data.meal);
      setOpen(false);
      setPhrase("");
      toast.success(`New meal for your ${fish}: ${data.meal.name}`);
    } catch (err) { if (err?.response?.status !== 429) toast.error(apiError(err, "Couldn't suggest another meal right now")); }
    finally { setBusy(false); }
  };
  return (
    <>
      <button type="button" className="btn-ghost h-11 w-full justify-center gap-2" onClick={() => setOpen(true)} data-testid="fish-suggest-meal-btn">
        <Sparkles className="h-4 w-4" /> Suggest Something Else...
      </button>
      <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
        <DialogContent className="max-w-md" data-testid="fish-suggest-dialog">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-extrabold">Suggest Something Else</DialogTitle>
            <DialogDescription>Magic suggests another meal for your {fish}. It replaces the meal shown.</DialogDescription>
          </DialogHeader>
          <form onSubmit={ask} className="flex flex-col gap-3">
            <label htmlFor="fish-suggest-phrase" className="field-label">Suggestion phrase:</label>
            <textarea id="fish-suggest-phrase" rows={3} className="field-input !h-auto py-2" value={phrase} onChange={(e) => setPhrase(e.target.value)} maxLength={200}
              placeholder={HINT} autoFocus data-testid="fish-suggest-phrase-input" />
            <div className="flex gap-2">
              <button type="submit" className="btn-solid h-11 flex-1 justify-center gap-2" disabled={busy} data-testid="fish-suggest-submit-btn">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {busy ? "Thinking..." : "Suggest"}
              </button>
              <button type="button" className="btn-ghost h-11 flex-1 justify-center" disabled={busy} onClick={() => setOpen(false)} data-testid="fish-suggest-cancel-btn">Cancel</button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};

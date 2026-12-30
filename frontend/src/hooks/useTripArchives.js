import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, apiError } from "@/lib/api";
import { openList } from "@/lib/trips";
import { addLogEntry, archivePayload, finishedTrip, removeLogEntry, resetTrip, restoreTarget, restoreTrip, similarTarget, similarTrip, snoozeTrip } from "@/lib/tripArchive";
import { archiveLegs, dropCommentLog, logLegNotes, putCommentLog } from "@/lib/legComments";

// Archived trips for the skipper's boat: the finished-trip prompt, archive + Undo, restore and delete.
export default function useTripArchives({ boat, state, mutate, online, enabled }) {
  const [archives, setArchives] = useState(null);
  const [ask, setAsk] = useState(null);
  const [busy, setBusy] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const asked = useRef("");
  const base = `/boats/${boat.boat_id}/trip-archives`;
  // A trip still Underway can't be archived: log the arrival first.
  const underwayOn = (id) => {
    if (stateRef.current.boat?.underway?.trip_id !== id) return false;
    toast.error("The boat is Underway on this trip. Log your arrival first, then archive it.");
    return true;
  };

  useEffect(() => {
    setArchives(null);
    if (enabled && online) api.get(base).then(({ data }) => setArchives(data.archives)).catch(() => setArchives([]));
  }, [base, enabled, online]);

  useEffect(() => {
    if (!enabled || !online || asked.current === boat.key) return;
    asked.current = boat.key;
    const t = finishedTrip(stateRef.current, boat.key);
    if (t && stateRef.current.boat?.underway?.trip_id !== t.id) setAsk({ id: t.id, name: t.name, finish: t.finish });
  }, [enabled, online, boat.key]);

  const restore = async (a) => {
    const to = restoreTarget(stateRef.current, a);
    try {
      const { data } = await api.post(`${base}/${a.archive_id}/restore`, { to_trip_id: to.id });
      mutate((s) => removeLogEntry(restoreTrip(s, data, to), a.archive_id));
      setArchives((l) => (l || []).filter((x) => x.archive_id !== a.archive_id));
      toast.dismiss(a.archive_id);
      toast.success(to.add && to.id !== a.trip_id ? `Restored as ${to.name}, so your current trip isn't touched` : `${to.name} is back as an active trip`);
      openList(to.id);
      return true;
    } catch (e) {
      toast.error(apiError(e, "Couldn't restore that trip, please try again"));
      return false;
    }
  };

  // Create Similar Trip: null (with a warning) while that list still holds a current plan.
  const similarCheck = (a) => {
    const to = similarTarget(stateRef.current, a);
    if (!to) toast.error(`Archive the current ${stateRef.current.registry.find((l) => l.id === a.trip_id)?.name || "trip"} plan first, then Create Similar Trip`);
    return to;
  };
  const similar = async (a, depart, name) => {
    const to = similarCheck(a);
    if (!to) return false;
    try {
      const { data } = await api.post(`${base}/${a.archive_id}/similar`, { to_trip_id: to.id });
      mutate((s) => similarTrip(s, data, to, depart, name));
      toast.dismiss(a.archive_id);
      toast.success(`${name} is planned in ${to.name}, departing ${new Date(`${depart}T00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`);
      openList(to.id);
      return true;
    } catch (e) {
      toast.error(apiError(e, "Couldn't create the similar trip, please try again"));
      return false;
    }
  };

  const archive = async (id, mail = {}) => {
    if (!online) { toast.error("Archiving a trip needs a signal"); return false; }
    if (underwayOn(id)) return false;
    setBusy(true);
    try {
      const payload = archivePayload(stateRef.current, id);
      const { data } = await api.post(base, { ...payload, email_shore: mail.shore !== false, email_crew: mail.crew !== false });
      // A trip already grouped in its trip folder (ARRIVED with End of trip, or Quick Trip Log) gets no extra archive line.
      // Kept leg comments go into the Ship's Log too.
      const legs = archiveLegs(payload.details);
      mutate((s) => logLegNotes(s.boat.trip_ended === id ? resetTrip(s, id) : addLogEntry(resetTrip(s, id), data), legs, data.archive_id));
      setArchives((l) => [data, ...(l || [])]);
      toast.success(`${data.name} archived. The wrap-up email goes out in 3 minutes unless you Undo`, { id: data.archive_id, duration: 10000, action: { label: "Undo", onClick: () => restore(data) } });
      return data;
    } catch (e) {
      toast.error(apiError(e, "Couldn't archive the trip, please try again"));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const remove = async (a) => {
    try {
      await api.delete(`${base}/${a.archive_id}`);
      setArchives((l) => (l || []).filter((x) => x.archive_id !== a.archive_id));
      toast.dismiss(a.archive_id);
      toast.success(`${a.name} archive deleted`);
    } catch (e) {
      toast.error(apiError(e, "Couldn't delete that archive"));
    }
  };

  const askArchive = (id, name) => { if (!underwayOn(id)) setAsk({ id, name, manual: true }); };
  const setMail = (k, v) => setAsk((a) => (a ? { ...a, mail: { shore: true, crew: true, ...(a.mail || {}), [k]: v } } : a));
  const closeAsk = () => { if (ask && !ask.manual) snoozeTrip(boat.key, ask.id); setAsk(null); };
  const confirmAsk = () => { const { id, mail } = ask; setAsk(null); return archive(id, mail); };

  // Leg comments on an archived trip (legs: its planned legs); a logged comment keeps a matching Ship's Log entry.
  const comments = {
    save: async (a, legs, c, old = null) => {
      const log_id = c.log ? old?.log_id || Date.now() : null;
      const url = `${base}/${a.archive_id}/comments`;
      try {
        const { data } = old ? await api.put(`${url}/${old.id}`, { ...c, log_id }) : await api.post(url, { ...c, log_id });
        mutate((s) => {
          const t = old?.log_id && !log_id ? dropCommentLog(s, old.log_id) : s;
          return log_id ? putCommentLog(t, { id: log_id, legs, n: data.leg, text: data.text, at: data.at }) : t;
        });
        return data;
      } catch (e) {
        toast.error(apiError(e, "Couldn't save the comment. Check your signal and try again"));
        return null;
      }
    },
    remove: async (a, c) => {
      try {
        await api.delete(`${base}/${a.archive_id}/comments/${c.id}`);
        if (c.log_id) mutate((s) => dropCommentLog(s, c.log_id));
        return true;
      } catch (e) {
        toast.error(apiError(e, "Couldn't delete the comment. Check your signal and try again"));
        return false;
      }
    },
  };

  return { archives, ask, busy, askArchive, closeAsk, confirmAsk, setMail, restore, similar, similarCheck, remove, comments, load: (id) => api.get(`${base}/${id}`).then(({ data }) => data) };
}

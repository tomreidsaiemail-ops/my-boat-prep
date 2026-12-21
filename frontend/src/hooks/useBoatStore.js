import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { applyTemplates, freshState, migrateState, stamp } from "@/lib/defaults";
import { autoTypeData } from "@/lib/mpa";
import { reportSync } from "@/lib/appUpdate";
import { idbClearPrefix, idbJson, idbSet } from "@/lib/localDb";

const STATE_KEY = "mbp_state_v3";
const OUTBOX_KEY = "mbp_outbox_v3";
const OWNER_KEY = "mbp_owner";
// The first boat keeps the original keys so existing phones carry straight on.
export const stateKey = (boatId) => (boatId === "main" ? STATE_KEY : `${STATE_KEY}_${boatId}`);
export const outboxKey = (boatId) => (boatId === "main" ? OUTBOX_KEY : `${OUTBOX_KEY}_${boatId}`);
const MANUAL_OFFLINE_KEY = "mbp_manual_offline";

// Local data belongs to one account: a different sign-in on this phone starts from its own cloud copy.
const claimLocal = (userId) => {
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner && owner !== userId) {
    Object.keys(localStorage).filter((k) => k.startsWith(STATE_KEY) || k.startsWith(OUTBOX_KEY) || k.startsWith("mbp_boat")).forEach((k) => localStorage.removeItem(k));
    idbClearPrefix([STATE_KEY]);
  }
  localStorage.setItem(OWNER_KEY, userId);
  return userId;
};

export const claimDevice = claimLocal;

const loadLocal = (boatId) => {
  try { return migrateState(JSON.parse(localStorage.getItem(stateKey(boatId)))); } catch { return null; }
};

// Each change is kept twice on this phone: IndexedDB (room for big inventories) and localStorage (read instantly on open).
// A full localStorage drops its copy, so the IndexedDB one is used next time.
export const saveLocal = (boatId, state) => {
  const json = JSON.stringify(state);
  idbSet(stateKey(boatId), json);
  try { localStorage.setItem(stateKey(boatId), json); } catch { localStorage.removeItem(stateKey(boatId)); }
};

export const serverToState = (data) => {
  const m = migrateState(data);
  return { boat: data.boat, registry: m.registry, data: m.data, updated_at: data.updated_at, log_sent: data.log_sent || null, engine_log: data.engine_log || [], electrical_log: data.electrical_log || [], rigging_log: data.rigging_log || [],
    deleted_lists: m.deleted_lists, emergency_checked: data.emergency_checked || {}, template_versions: data.template_versions || {},
    sec_ts: data.sec_ts || {}, list_ts: data.list_ts || {}, boat_ts: data.boat_ts || {}, areas: data.areas || [], list_hidden: data.list_hidden || [] };
};

const POLL_MS = 20000;

export const boatParams = (b) => (b.owner_id ? { boat_id: b.boat_id, owner: b.owner_id } : { boat_id: b.boat_id });

export default function useBoatStore(userId, boatEntry) {
  const boatId = boatEntry.key;
  const params = boatParams(boatEntry);
  const ownerId = useRef(null);
  if (ownerId.current === null) ownerId.current = claimLocal(userId);
  const hadLocal = useRef(!!loadLocal(boatId));
  const [state, setState] = useState(() => loadLocal(boatId) || freshState());
  const [role, setRole] = useState(boatEntry.crew ? "crew" : "owner");
  // A boat out on charter is frozen: nothing can be changed until the owner ends the charter.
  const lockRef = useRef(null);
  lockRef.current = boatEntry.charter_lock ? `On charter to ${boatEntry.charter_lock.name} – read only until the charter ends`
    : boatEntry.charter?.returned_at ? "This charter has ended – the charter copy is read only" : null;
  // Auto-added template lists wait for the cloud copy so they never overwrite another phone's changes.
  const [loaded, setLoaded] = useState(() => hadLocal.current && (!navigator.onLine || localStorage.getItem(MANUAL_OFFLINE_KEY) === "1" || Number(localStorage.getItem(outboxKey(boatId)) || 0) > 0));
  const [pending, setPending] = useState(() => Number(localStorage.getItem(outboxKey(boatId)) || 0));
  const [browserOnline, setBrowserOnline] = useState(navigator.onLine);
  const [reachable, setReachable] = useState(true);
  const [manualOffline, setManualOffline] = useState(() => localStorage.getItem(MANUAL_OFFLINE_KEY) === "1");
  const newBoatKey = `mbp_boat_new_${boatId}`;
  const queuedOffline = useRef(pending > 0 && !localStorage.getItem(newBoatKey));
  const stateRef = useRef(state);
  const pendingRef = useRef(pending);
  // Bumped on every edit (even uncounted typing) so a slow sync reply never overwrites newer keystrokes.
  const editsRef = useRef(0);
  stateRef.current = state;
  pendingRef.current = pending;
  const online = browserOnline && reachable && !manualOffline;
  const onlineRef = useRef(online);
  onlineRef.current = online;
  // Without a localStorage copy, nothing is saved until the IndexedDB copy has been checked (so it isn't overwritten).
  const ready = useRef(hadLocal.current);

  useEffect(() => { if (ready.current) saveLocal(boatId, state); }, [state, boatId]);
  useEffect(() => { localStorage.setItem(outboxKey(boatId), String(pending)); }, [pending, boatId]);
  useEffect(() => { localStorage.setItem(MANUAL_OFFLINE_KEY, manualOffline ? "1" : "0"); }, [manualOffline]);
  useEffect(() => { reportSync(pending, online); }, [pending, online]);
  useEffect(() => () => reportSync(0, true), []);

  useEffect(() => {
    const up = () => { setBrowserOnline(true); setReachable(true); };
    const down = () => setBrowserOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);

  useEffect(() => {
    let alive = true;
    const start = async () => {
      if (!hadLocal.current) {
        // No room left in localStorage last time: carry on from the IndexedDB copy.
        let saved = null;
        try { saved = migrateState(await idbJson(stateKey(boatId))); } catch { saved = null; }
        if (!alive) return;
        if (saved && editsRef.current === 0) {
          hadLocal.current = true;
          stateRef.current = saved;
          setState(saved);
          if (!navigator.onLine || localStorage.getItem(MANUAL_OFFLINE_KEY) === "1" || pendingRef.current > 0) setLoaded(true);
        }
        ready.current = true;
        saveLocal(boatId, stateRef.current);
      }
      fetchCloud();
    };
    const fetchCloud = () => {
      if (!navigator.onLine || manualOffline || pendingRef.current > 0) return;
      api.get("/me/boat", { params }).then(({ data }) => {
        setRole(data.role || "owner");
        setLoaded(true);
        if (pendingRef.current > 0) return;
        if (!hadLocal.current || data.updated_at > stateRef.current.updated_at) setState(serverToState(data));
      }).catch((e) => {
        if (e.response?.status !== 404) { setLoaded(hadLocal.current); if (!e.response) setReachable(false); return; }
        setPending((p) => Math.max(p, 1));
        setLoaded(true);
        // Brand-new skipper: start the built-in lists from the admin's master templates.
        if (!hadLocal.current && boatId === "main") api.get("/templates").then(({ data }) => mutate((s) => applyTemplates(s, data.templates))).catch(() => {});
      });
    };
    start();
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (pending === 0 || !online) return undefined;
    const timer = setTimeout(async () => {
      const sent = pendingRef.current;
      const edits = editsRef.current;
      try {
        const { data } = await api.put("/me/boat", stateRef.current, { timeout: 10000, params });
        // Take the cloud's merged copy (it may include other phones' changes) unless more edits were made meanwhile.
        if (editsRef.current === edits) setState(serverToState(data));
        setPending((p) => (editsRef.current === edits ? Math.max(0, p - sent) : Math.max(1, p - sent)));
        localStorage.removeItem(newBoatKey);
        if (queuedOffline.current) {
          queuedOffline.current = false;
          toast.success("Changes successfully synchronized to cloud database");
        }
      } catch (e) {
        if (e.response?.status !== 401) setReachable(false);
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [pending, online, state, boatId, newBoatKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Shared boats: pick up the crew's or skipper's ticks from other phones.
  useEffect(() => {
    if (!online || !boatEntry.shared) return undefined;
    const poll = setInterval(() => {
      if (document.visibilityState !== "visible" || pendingRef.current > 0) return;
      api.get("/me/boat", { params, timeout: 10000 }).then(({ data }) => {
        if (pendingRef.current === 0 && data.updated_at > stateRef.current.updated_at) setState(serverToState(data));
      }).catch(() => {});
    }, POLL_MS);
    return () => clearInterval(poll);
  }, [online, boatEntry.shared]); // eslint-disable-line react-hooks/exhaustive-deps

  // A Refresh button on the crew pages pulls the latest copy, e.g. role briefings edited on another phone.
  useEffect(() => {
    if (!online) return undefined;
    const pull = () => {
      if (pendingRef.current > 0) return;
      api.get("/me/boat", { params, timeout: 10000 }).then(({ data }) => {
        if (pendingRef.current === 0 && data.updated_at > stateRef.current.updated_at) setState(serverToState(data));
      }).catch(() => {});
    };
    window.addEventListener("mbp:refresh-boat", pull);
    return () => window.removeEventListener("mbp:refresh-boat", pull);
  }, [online, boatId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (reachable || !browserOnline) return undefined;
    const retry = setInterval(() => setReachable(true), 15000);
    return () => clearInterval(retry);
  }, [reachable, browserOnline]);

  const mutate = useCallback((fn, { count = true } = {}) => {
    if (lockRef.current) { toast.error(lockRef.current, { id: "charter-lock" }); return; }
    editsRef.current += 1;
    setState((prev) => {
      const now = new Date().toISOString();
      const raw = fn(prev);
      const data = raw?.data && autoTypeData(raw.data, prev?.data);
      return { ...stamp(prev, data && data !== raw.data ? { ...raw, data } : raw, now), updated_at: now };
    });
    setPending((p) => (count ? p + 1 : Math.max(p, 1)));
    if (!onlineRef.current) queuedOffline.current = true;
  }, []);

  const goOffline = useCallback(() => setManualOffline(true), []);
  const goOnline = useCallback(() => {
    if (!navigator.onLine) return false;
    setManualOffline(false);
    setReachable(true);
    return true;
  }, []);

  const emailLog = useCallback(async ({ localDate, listIds, position, email }) => {
    const sent = pendingRef.current;
    const cur = stateRef.current;
    await api.put("/me/boat", { ...cur, boat: { ...cur.boat, log_email: email } }, { timeout: 10000, params });
    setPending((p) => Math.max(0, p - sent));
    const { data } = await api.post("/me/email-log", { local_date: localDate, list_ids: listIds, position, boat_id: boatId }, { timeout: 40000 });
    if (listIds.length === 1 && listIds[0] === "shipsLog") mutate((s) => ({ ...s, log_sent: data.log_sent }), { count: false });
    return data.log_sent;
  }, [mutate, boatId]); // eslint-disable-line react-hooks/exhaustive-deps

  return { state, mutate, pending, online, goOffline, goOnline, emailLog, crew: role === "crew", loaded };
}

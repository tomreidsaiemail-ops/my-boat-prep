// This phone's copy of each boat in IndexedDB: room for big inventories and logs, kept alongside localStorage.
const DB = "mbp_local";
const STORE = "kv";
let dbp = null;

const open = () => dbp || (dbp = new Promise((resolve, reject) => {
  const req = indexedDB.open(DB, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE);
  req.onsuccess = () => { req.result.onversionchange = () => { req.result.close(); dbp = null; }; resolve(req.result); };
  req.onerror = () => reject(req.error);
}));

const run = (mode, fn) => open().then((db) => new Promise((resolve, reject) => {
  const tx = db.transaction(STORE, mode);
  const req = fn(tx.objectStore(STORE));
  tx.oncomplete = () => resolve(req?.result);
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error);
})).catch((e) => { dbp = null; throw e; });

export const idbGet = (key) => run("readonly", (s) => s.get(key)).catch(() => undefined);
export const idbSet = (key, value) => run("readwrite", (s) => s.put(value, key)).catch(() => {});
export const idbDel = (key) => run("readwrite", (s) => s.delete(key)).catch(() => {});
export const idbClearPrefix = (prefixes) => run("readwrite", (s) => {
  const keys = s.getAllKeys();
  keys.onsuccess = () => keys.result.filter((k) => prefixes.some((p) => String(k).startsWith(p))).forEach((k) => s.delete(k));
}).catch(() => {});

// A saved boat (stored as its JSON text), or null.
export const idbJson = async (key) => {
  const v = await idbGet(key);
  try { return v ? JSON.parse(v) : null; } catch { return null; }
};

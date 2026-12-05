import { itemText } from "@/lib/shoppers";

export const QUICK_LIST_ID = "quickProvisions";
export const QUICK_LIST_NAME = "Quick Provisions List";

// A fresh copy of Provisions: every item unticked, with no shopper yet.
export const copyProvisions = (items = []) => items.map(({ shopper: _s, checked: _c, ...i }) => ({ ...i, checked: false })); // eslint-disable-line no-unused-vars

// Quick Provisions items in the Trip Shopping List shape (shopper aisle headings + rows), so the crew shopping tools read them unchanged.
export const quickShopRows = (items = []) => {
  const groups = new Map();
  let head = QUICK_LIST_NAME;
  items.forEach((it, k) => {
    if (!it.indent) {
      head = items[k + 1]?.indent ? itemText(it) || QUICK_LIST_NAME : QUICK_LIST_NAME;
      if (items[k + 1]?.indent) return;
    }
    const who = String(it.shopper || "").trim();
    if (!who) return;
    const key = `${who.toLowerCase()}|${head}`;
    if (!groups.has(key)) groups.set(key, { head: { id: `quick-${groups.size}`, label: head, shopper: who }, rows: [] });
    groups.get(key).rows.push({ ...it, indent: true });
  });
  return [...groups.values()].flatMap((g) => [g.head, ...g.rows]);
};

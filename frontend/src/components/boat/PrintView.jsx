import { mpaPrintText } from "@/lib/mpa";
import { arrangeLog } from "@/lib/logFolders";
import { itemText, shopperGroups } from "@/lib/shoppers";
import { ArrowLeft, CheckCircle2, Flag, Loader2, Lock, Mail, Printer, ShoppingBasket } from "lucide-react";

const Meta = ({ boat, verboseDate }) => (
  <div className="print-meta">
    <div>VESSEL: <b data-testid="print-vessel">{boat.vessel}</b></div>
    <div>SKIPPER: <b data-testid="print-skipper">{boat.skipper}</b></div>
    <div>CALLSIGN: <b data-testid="print-callsign">{boat.callsign}</b></div>
    <div>DATE: <b data-testid="print-date">{verboseDate}</b></div>
    <div>BOAT TYPE: <b data-testid="print-boat-type">{boat.boat_type || "-"}</b></div>
    <div>POB: <b data-testid="print-pob">{boat.pob || 1}</b></div>
  </div>
);

const ListPage = ({ list, items: raw, labelFor, boat, verboseDate, index }) => {
  const folders = list.id === "shipsLog" || raw.some((i) => i.folder);
  const rows = folders ? arrangeLog(raw).rows : raw.map((item, n) => ({ item, depth: item.indent && n > 0 ? Number(item.level) || 1 : 0 }));
  return (
  <section className={`print-page ${index > 0 ? "page-break" : ""}`} data-testid={`print-list-${list.id}`}>
    <div className="print-head">
      <h2 className="print-title">{list.name}</h2>
      <span className="print-brand">My Boat Prep</span>
    </div>
    <Meta boat={boat} verboseDate={verboseDate} />
    {rows.map(({ item, depth: d }, n) => {
      const depth = d || (item.indent && n > 0 ? 1 : 0);
      return (
      <div key={item.id} className="print-row" style={depth ? { marginLeft: `${2 * Math.min(depth, 4)}rem` } : undefined} data-indented={depth ? "true" : "false"} data-testid={item.folder ? `print-folder-${item.id}` : undefined}>
        {item.folder ? <span className="w-6 shrink-0" /> : list.isShared || (list.kind && list.kind !== "mpa") ? <span className="w-6 shrink-0 font-mono font-bold">{n + 1}.</span> : <span className={`print-box ${item.checked ? "checked" : ""}`} />}
        <span className={`[overflow-wrap:anywhere] ${item.folder ? "font-extrabold" : item.flagged ? "flex items-start gap-1.5 font-bold text-red-700" : item.checked ? "line-through text-neutral-500" : ""}`}>
          {item.flagged && <Flag className="mt-1 h-4 w-4 shrink-0 fill-current" />}{mpaPrintText(item, labelFor(item))}
          {String(item.shopper || "").trim() && <b className="ml-1 whitespace-nowrap text-amber-800" data-testid={`print-shopper-${item.id}`}>· <ShoppingBasket className="inline h-3.5 w-3.5" /> {item.shopper}</b>}
        </span>
      </div>
      );
    })}
    {list.id === "provisions" && <ShopperSummary items={raw} />}
  </section>
  );
};

const ShopperSummary = ({ items }) => {
  const groups = shopperGroups(items);
  if (!groups.length) return null;
  return (
    <div className="mt-6 border-t-2 border-black pt-3" data-testid="print-shopper-summary">
      <h3 className="mb-2 text-lg font-extrabold uppercase">Who's buying what</h3>
      {groups.map((g) => (
        <div key={g.name} className="mb-3" data-testid={`print-shopper-group-${g.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
          <p className="font-bold"><ShoppingBasket className="inline h-4 w-4" /> {g.name} ({g.items.length})</p>
          <ul className="ml-6 list-disc">{g.items.map((i) => <li key={i.id} className={i.checked ? "line-through text-neutral-500" : ""}>{itemText(i)}</li>)}</ul>
        </div>
      ))}
    </div>
  );
};

export const PrintView = ({ lists, data, labelFor, boat, verboseDate, title, onBack, onEmail, online, sending, emailed, locked }) => (
  <div className="mx-auto max-w-3xl p-4 sm:p-8" data-testid="print-view">
    <div className="no-print mb-6 grid grid-cols-3 gap-2 rounded-lg border-[1.5px] border-amber-300 bg-amber-50 p-3">
      <button type="button" className="btn-solid" onClick={() => window.print()} data-testid="print-save-pdf-btn"><Printer className="h-4 w-4" /> Save PDF</button>
      <button type="button" className="btn-solid disabled:cursor-not-allowed disabled:opacity-50" onClick={onEmail} disabled={!online || sending}
        title={online ? "Email this PDF" : "Go online to email"} data-testid="print-email-pdf-btn">
        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : emailed ? <CheckCircle2 className="h-4 w-4 text-green-400" /> : locked ? <Lock className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
        {sending ? "Sending..." : emailed ? "Emailed" : "Email PDF"}
      </button>
      <button type="button" className="btn-ghost" onClick={onBack} data-testid="print-back-btn"><ArrowLeft className="h-4 w-4" /> Back to Edit App</button>
      <span className="col-span-3 text-right text-xs font-bold text-amber-900" data-testid="print-view-title">{title} · lamination layout</span>
    </div>
    {lists.map((list, i) => (
      <ListPage key={list.id} list={list} index={i} items={data[list.id] || []} labelFor={labelFor} boat={boat} verboseDate={verboseDate} />
    ))}
  </div>
);

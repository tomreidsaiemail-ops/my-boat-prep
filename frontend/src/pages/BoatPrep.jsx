import { useEffect, useMemo, useRef, useState } from "react";
import useBoatStore, { boatParams } from "@/hooks/useBoatStore";
import useShoreTracking from "@/hooks/useShoreTracking";
import useTripArchives from "@/hooks/useTripArchives";
import useShoreAlert from "@/hooks/useShoreAlert";
import { ShoreAlertBar } from "@/components/boat/shore/ShoreAlertBar";
import { AshorePrompt } from "@/components/boat/shore/AshorePrompt";
import { offerShoreRemoval } from "@/components/boat/shore/ShoreContacts";
import { ShoppingAheadBar } from "@/components/boat/ShoppingAheadBar";
import { itemText, provShoppers, sameShopper, shopGroups, shoppingFor, withProvShoppers } from "@/lib/shoppers";
import { setPendingPhone } from "@/lib/pendingAgreement";
import { ArchivedTrips } from "@/components/boat/trips/ArchivedTrips";
import { TripFinishPrompt } from "@/components/boat/trips/TripFinishPrompt";
import { QuickTripLogDialog } from "@/components/boat/navigator/QuickTripLogDialog";
import { plannedLegs, quickTripLog } from "@/lib/quickTripLog";
import useGps, { distressPosition } from "@/hooks/useGps";
import useEmailSender from "@/hooks/useEmailSender";
import useTips, { TIPS_ID, TIPS_LIST } from "@/hooks/useTips";
import { TipsList } from "@/components/boat/TipsList";
import useMedia, { MEDIA_LISTS, mediaLabel } from "@/hooks/useMedia";
import { MediaList } from "@/components/boat/MediaList";
import { ownMediaStore, toOwnMedia } from "@/hooks/useOwnMedia";
import useFaq, { FAQ_ID, FAQ_LIST, faqLabel } from "@/hooks/useFaq";
import { FaqList } from "@/components/boat/FaqList";
import { useAuth } from "@/context/AuthContext";
import { useUpgrade } from "@/context/UpgradeContext";
import { AdBanner } from "@/components/boat/AdBanner";
import { toast } from "sonner";
import { useTankGuess } from "@/hooks/useTankGuess";
import { planCommand, runPlan } from "@/lib/voiceCommand";
import { SpeakButton } from "@/components/boat/voice/SpeakButton";
import { CharterBanner, CharterTermsDialog } from "@/components/boat/charter/CharterTermsDialog";
import { api, apiError } from "@/lib/api";
import { DEFAULT_DATA, addTemplateLists, displayLabel, isOutdated, keepMine, resetLists, resetOptions, templateIds, templateItems } from "@/lib/defaults";
import { MergeDialog } from "@/components/boat/merge/MergeDialog";
import { DepartureCheck } from "@/components/boat/departure/DepartureCheck";
import { DepartRoute } from "@/components/boat/departure/RoutePlanCard";
import { ArrivedCard, nextDepartureLine } from "@/components/boat/departure/ArrivedCard";
import { AllDoneDialog } from "@/components/boat/departure/AllDoneDialog";
import { TransitDialog } from "@/components/boat/departure/TransitDialog";
import { DepartLegTypes } from "@/components/boat/departure/DepartLegTypes";
import { LevelsConfirmDialog } from "@/components/boat/departure/LevelsConfirmDialog";
import { InterimDepartureDialog } from "@/components/boat/departure/InterimDepartureDialog";
import { UnderwayBubble } from "@/components/boat/departure/UnderwayBubble";
import useAllDone from "@/hooks/useAllDone";
import { TRIP_GUIDE, between, guideAfter, guideRestart, reached, useTripGuide } from "@/lib/tripGuide";
import { TripListGuide } from "@/components/boat/guide/TripListGuide";
import { DistressConfirm } from "@/components/boat/shore/DistressConfirm";
import { NextHint, NextStep } from "@/components/boat/departure/NextStep";
import { arriveType, nextStepName } from "@/components/boat/navigator/ArriveType";
import { SHORT } from "@/components/boat/navigator/QuickPlanPanels";
import { DepartGuide, EndTripGuide, LastLegGuide } from "@/components/boat/guide/DialogGuides";
import { ArchiveHint } from "@/components/boat/guide/TripPlanGuide";
import { legBoat, liveLog, nextLeg, withTripLog } from "@/lib/tripFold";
import { routeTrips, pickTrip, today } from "@/lib/allDone";
import { ITEM_PHOTO_LISTS } from "@/components/boat/ItemPhoto";
import { SLOTS } from "@/components/boat/PhotoSlots";

const servicePhotos = (items) => items.flatMap((i) => SLOTS.filter((s) => i[s.id]).map((s) => ({ item: i.label, slot: s.label, photo_id: i[s.id], note: i[s.note] || "" }))).slice(0, 60);
import { ArrivalCheck } from "@/components/boat/departure/ArrivalCheck";
import { BoatSwitcher } from "@/components/boat/BoatSwitcher";
import { TemplateUpdateNote } from "@/components/boat/TemplateUpdateNote";
import { CrewBanner } from "@/components/boat/CrewBanner";
import { CrewAgreement } from "@/components/boat/agreement/CrewAgreement";
import { RoleBriefingField } from "@/components/boat/agreement/RoleBriefingField";
import { fillDetails } from "@/lib/briefingFill";
import { CrewPrepCloneDialog } from "@/components/boat/CrewPrepCloneDialog";
import { CrewPrepProgress, crewPrepName, prepCounts } from "@/components/boat/CrewPrepProgress";
import { WelcomeScreen } from "@/components/boat/welcome/WelcomeScreen";
import { InventorySetupWizard } from "@/components/boat/welcome/InventorySetupWizard";
import { MaydaySetupDialog, maydayReady } from "@/components/boat/distress/MaydaySetupDialog";
import { ZoneTipDialog } from "@/components/boat/welcome/ZoneTipDialog";
import { GoListDialog } from "@/components/boat/welcome/GoListDialog";
import { FirstDetailsDialog } from "@/components/boat/welcome/FirstDetailsDialog";
import { glow } from "@/lib/glow";
import { identityFull } from "@/components/boat/zone/CreateOverviewButton";
import { InventorySearchDialog } from "@/components/boat/InventorySearchDialog";
import { findWords, GUIDE_BOX, ownCutleryPhoto, startGalleyTour, useFindGuide } from "@/lib/findGuide";
import { areaPhotos, withPhotos } from "@/components/boat/inventory/CupboardPhoto";
import { TransferStartDialog } from "@/components/boat/transfer/TransferStartDialog";
import { TransferWizard } from "@/components/boat/transfer/TransferWizard";
import { TransferPanel } from "@/components/boat/transfer/TransferPanel";
import { RequestTransferDialog } from "@/components/boat/transfer/RequestTransferDialog";
import { NoticeDialog } from "@/components/boat/transfer/NoticeDialog";
import { TRANSFER_LIST_ID, TRANSFER_LIST_NAME } from "@/lib/transfer";
import { HullSpeedHint } from "@/components/boat/telemetry/HullSpeedHint";
import { WeatherPhotos, weatherUrl } from "@/components/boat/navigator/WeatherPhotos";
import { DepartureLogDialog, departureDecision } from "@/components/boat/navigator/DepartureLogDialog";
import { VoyageCard } from "@/components/boat/VoyageCard";
import { GoDecisionCard } from "@/components/boat/GoDecisionCard";
import { InventoryList } from "@/components/boat/InventoryList";
import { InventoryLocked } from "@/components/boat/InventoryLocked";
import { AreaFilter, AreaPicker, NO_AREA } from "@/components/boat/AreaFilter";
import { ListSearch, searchableList } from "@/components/boat/ListSearch";
import { FISH_KIND, FISH_NAME, FishWhisperer, FishWhispererDialog } from "@/components/boat/fish/FishWhispererDialog";
import { MealAddForm } from "@/components/boat/meals/MealAddForm";
import { areaZones, boatZones } from "@/lib/zoneColours";
import { withZoneDefaults } from "@/lib/zoneDefaults";
import { pendingQr, qrBoatKey } from "@/lib/qrScan";
import { clearLaunch, pendingLaunch } from "@/lib/launch";
import { matches } from "@/components/boat/Highlight";
import { BoatWatermark } from "@/components/boat/BoatWatermark";
import useInventoryShared from "@/hooks/useInventoryShared";
import useListOrdering, { useListSetting } from "@/hooks/useListOrdering";
import useFolds from "@/hooks/useFolds";
import { applyMove, newAreaItemId } from "@/lib/inventoryMove";

const INVENTORY_LIST = { id: "boatInventory", name: "Boat Inventory", isInventory: true };
import useTemplates from "@/hooks/useTemplates";
import { PublishTemplateBar } from "@/components/boat/PublishTemplateBar";
import { Header } from "@/components/boat/Header";
import { boatTone } from "@/components/boat/BoatPhoto";
import { BoatDetails } from "@/components/boat/BoatDetails";
import { ActionBar, ValidationBar } from "@/components/boat/ActionBar";
import { SyncBanner } from "@/components/boat/SyncBanner";
import { InstallPrompt } from "@/components/boat/InstallPrompt";
import { ListSelector } from "@/components/boat/ListSelector";
import { CrewOrganiseButton, OrganiseDialog } from "@/components/boat/OrganiseDialog";
import useListCategories from "@/hooks/useListCategories";
import useAdminLists from "@/hooks/useAdminLists";
import { RADIO_TEMPLATES, radioItems, sameScript } from "@/lib/radioScript";
import useCrewHidden from "@/hooks/useCrewHidden";
import { dropdownSections, organiseLists } from "@/lib/listCategories";
import { CREW_ROLES, crewRolesList, hasRole, INVITE_DRAFT, roleBriefings, roleGroups, setRoleBriefing } from "@/lib/crewRoles";
import { BackToInviteBar } from "@/components/boat/BackToInviteBar";
import { INTROS, ListIntro } from "@/components/boat/ListIntro";
import { DistressEmailBar } from "@/components/boat/distress/DistressEmailBar";
import useDistressEmail from "@/components/boat/distress/useDistressEmail";
import useDistressSms from "@/hooks/useDistressSms";
import { Checklist } from "@/components/boat/Checklist";
import { stampTicks } from "@/components/boat/TickBadge";
import { AddItemForm } from "@/components/boat/AddItemForm";
import { TextDialog } from "@/components/boat/TextDialog";
import { CreateListDialog } from "@/components/boat/CreateListDialog";
import { RenameListDialog } from "@/components/boat/RenameListDialog";
import { TopUpButton, TopUpDialog } from "@/components/boat/TopUpDialog";
import { MpaDialog } from "@/components/boat/MpaDialog";
import { DoctorAsk } from "@/components/boat/DoctorAsk";
import { MagicPanel } from "@/components/boat/MagicPanel";
import { MagicDoctorIcon } from "@/components/boat/MagicDoctorIcon";
import { NavigatorAsk } from "@/components/boat/NavigatorAsk";
import { MPA_KIND, MPA_NAME, OLD_MPA_NAME, isMealHead, mealPlanLists, planListIds, tripShopList } from "@/lib/mpa";
import { AlertTriangle, CheckCircle2, Navigation2, ClipboardCheck, Fish, Flag, Home, Route, ShoppingBasket, ShoppingCart, Sparkles, Trash2, User, UtensilsCrossed } from "lucide-react";
import { HopBubble } from "@/components/boat/navigator/HopBubble";
import { RouteBubble, firstLeg } from "@/components/boat/navigator/PlannedRouteView";
import { AisleShoppersDialog } from "@/components/boat/AisleShoppersDialog";
import { QuickShoppersDialog } from "@/components/boat/QuickShoppersDialog";
import { QUICK_LIST_ID, QUICK_LIST_NAME, copyProvisions, quickShopRows } from "@/lib/quickTrips";
import { TripMealBubbles } from "@/components/boat/meals/TripMealBubbles";
import { TripMealPlanDialog } from "@/components/boat/meals/TripMealPlanDialog";
import { MealPlanExtras } from "@/components/boat/meals/MealPlanExtras";
import { WeightsContext } from "@/components/boat/weights/WeightsContext";
import { CrewDietContext, dietText, useOnBoardCrew } from "@/lib/crewDiet";
import { DietBanner } from "@/components/boat/register/DietBanner";
import { routeNotes } from "@/lib/routeNotes";
import { DEFAULT_TRIP, isTripList, tripBoat, tripsWithPlans, tripWindows } from "@/lib/trips";
import { shoreRoute } from "@/lib/tripStops";
import { weighUp } from "@/lib/weights";
import useLogFolders from "@/components/boat/shipslog/useLogFolders";
import { ShipsLogPanel } from "@/components/boat/shipslog/ShipsLogPanel";
import { isModelSkipper, NOT_FOR_MODEL_SKIPPER } from "@/lib/modelSkipper";
import { LogEventTime } from "@/components/boat/shipslog/LogEventTime";
import { eventAt, eventError, loggedAt, logWhen, stampLog, toLocalInput } from "@/lib/logTime";
import { ExpandAllButton } from "@/components/boat/shipslog/ClampText";
import { PrintView } from "@/components/boat/PrintView";
import { ServiceLogPanel } from "@/components/boat/ServiceLogPanel";
import { ConfirmDelete } from "@/components/boat/ConfirmDelete";
import { DeleteGroupDialog } from "@/components/boat/DeleteGroupDialog";
import { MealTypePicker } from "@/components/boat/MealTypePicker";
import { DESCRIPTION_MAX } from "@/components/boat/ListDraftTools";
import { FoldAllButton } from "@/components/boat/FoldAllButton";
import { First5000Banner } from "@/components/boat/First5000Banner";
import { ITEM_MAX, departureTicked, flagOutline, insertSuggestions, levelShifts, linesToItems, moveOutline, moveToPath, normalizeLevels, outlineInfo, placeOutline, removeOutline, restoreLevels, setIndent, tickDeparture } from "@/lib/outline";
import { DeleteListDialog } from "@/components/boat/DeleteListDialog";
import { ResetListsDialog } from "@/components/boat/ResetListsDialog";
import { BudgetList } from "@/components/boat/budget/BudgetList";
import { MaintList } from "@/components/boat/maint/MaintList";
import { ExcelExportDialog } from "@/components/boat/ExcelExportDialog";
import { areaPhotoUrl } from "@/components/boat/inventory/CupboardPhoto";
import { boatMapUrl } from "@/components/boat/ZoneMap";
import { ShopScanDialog } from "@/components/boat/stores/ShopScanDialog";
import { CreateListOptions } from "@/components/boat/CreateListOptions";
import { CommonMealsDialog } from "@/components/boat/meals/CommonMealsDialog";
import { MagicMealPlanDialog } from "@/components/boat/meals/MagicMealPlanDialog";
import { addToMeal, cookOf, magicMealName, mealItems, mealNameOf, planItems, uniqueName, withCook } from "@/lib/mealPlans";
import { CooksRota } from "@/components/boat/meals/CooksRota";
import { CookPicker } from "@/components/boat/meals/CookPicker";
import { bulkMove, canTakeItems } from "@/lib/bulkMove";
import { SyncStoresDialog } from "@/components/boat/stores/SyncStoresDialog";
import { applyConsumed, applyShopping, applyTargets, shopLog, usedLog } from "@/lib/stores";
import { boatRows, crewRows, inventoryRows, listRows, serviceRows, zoneRows } from "@/lib/excelExport";
import { MaintSetupDialog } from "@/components/boat/maint/MaintSetupDialog";
import { ImportDialog } from "@/components/boat/import/ImportDialog";
import { MoveItemDialog } from "@/components/boat/import/MoveItemDialog";
import { moveInto, movedRow } from "@/lib/sheetImport";
import { CustomListBuilder } from "@/components/boat/maint/CustomListBuilder";
import { CUSTOM, DUE_KEY, MAINT_CATEGORY, MAINT_KIND, MAINT_LISTS, MAINT_PREFIX, attrsForList, maintItems, masterDefs, offerKey, withInheritedDue, withService } from "@/lib/maint";
import { BUDGET_ID, BUDGET_KIND, BUDGET_PREFIX, budgetCurrency, hasBudget, withBudget } from "@/lib/budget";
import { BartenderDialog } from "@/components/boat/bartender/BartenderDialog";
import { CocktailList } from "@/components/boat/bartender/CocktailList";
import { SundownerCard } from "@/components/boat/bartender/SundownerCard";
import { ChecklistPeek } from "@/components/boat/departure/ChecklistPeek";
import { TrainingMode, restartWalkthrough } from "@/components/boat/TrainingMode";
import { ModelWalkthroughConfirm } from "@/components/boat/ModelWalkthroughConfirm";
import { WIZARD_PREFIX, wizardsFrom } from "@/lib/wizard";
import useWizardsDone, { useTrainingProgress } from "@/hooks/useWizardsDone";
import { boatKey } from "@/hooks/useBoats";
import { PhotoPicker } from "@/components/boat/PhotoPicker";
import { BARTENDER_KIND, BARTENDER_NAME, cocktailItems } from "@/lib/bartender";
import { useFeature } from "@/lib/features";
import { queuedCatches } from "@/lib/fishQueue";

const SERVICE_LOGS = { engineService: "engine_log", electricalService: "electrical_log", riggingChecks: "rigging_log" };
const SERVICE_META = {
  engine_log: { kind: "engine", list: "engineService", title: "Engine", who: (e) => `${e.hours} hrs${e.engine_type ? ` (${e.engine_type})` : ""}` },
  electrical_log: { kind: "electrical", list: "electricalService", title: "Electrical", who: (e) => `by ${e.electrician}` },
  rigging_log: { kind: "rigging", list: "riggingChecks", title: "Rigging", who: (e) => `by ${e.rigger}` },
};
// Every logged service also goes in the Ship's Log.
const serviceLogLine = (key, e, items) => {
  const m = SERVICE_META[key];
  return `${m.title} service logged: ${m.who(e)} on ${e.date.split("-").reverse().join("/")}${items.length ? ` - ${items.join(", ")}` : ""}${e.notes ? ` - Notes: ${e.notes}` : ""}`.slice(0, 2000);
};
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const verbose = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-NZ", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); };
const EMERGENCY = { mayDay: "red", panPan: "orange" };
const MEDIA_KINDS = ["youtube", "movies"];
const NO_TOPUP = ["shipsLog", "myTodo"];
const FREE_TODO_LIMIT = 5;

const useWarn = () => {
  const [warn, setWarn] = useState(null);
  const t = useRef();
  const show = (zone) => { setWarn(zone); clearTimeout(t.current); t.current = setTimeout(() => setWarn(null), 4000); };
  return [warn, show];
};

// One-tap hops between the trip lists ("trip" = the Trip Planning in use).
const HOPS = { leavingDock: ["trip", "arrivingDest"], arrivingDest: ["trip", "returningDock"], returningDock: ["trip"], crewPrep: ["trip"], crewRoles: ["trip"], crewPrepClone: ["trip", "crewPrep"], provisions: ["trip"], mealHop: ["provisions"] };
const HOP_ICON = { arrivingDest: Flag, returningDock: Home, crewPrep: ClipboardCheck, provisions: ShoppingBasket };
const HOP_TONE = { crewPrep: "crew" };
const TONIGHT_RE = /^\s*tonight'?s meal plan\s*$/i;
const HOP_LABEL = { arrivingDest: "Arrive", returningDock: "Return" };
const CREW_HOPS = ["crewPrep", "crewRoles", "crewPrepClone", "provisions", "mealHop"];

// Help > Boat Inventory Tour picked on the Model Vessel: the boat it switched to, so the tour starts once that boat loads.
const TOUR_SWITCH = "mbp:inventory-tour-switch";
// Lists every trip uses: no Delete list.
const NO_DELETE = ["routeHazards", "arrivingDest", "leavingDock", "returningDock"];

export default function BoatPrep({ boatId, boats }) {
  const { user } = useAuth();
  const { askUpgrade } = useUpgrade();
  const premium = !!user.premium;
  const needPro = (reason) => { if (premium) return true; askUpgrade(reason); return false; };
  const { state, mutate, pending, online, goOffline, goOnline, emailLog, crew, loaded } = useBoatStore(user.user_id, boats.current);
  // No signal: Magic buttons marked data-needs-signal grey out (App.css).
  useEffect(() => { document.body.classList.toggle("mbp-offline", !online); return () => document.body.classList.remove("mbp-offline"); }, [online]);
  const crewPro = crew && !!boats.current.owner_pro;
  const syncOn = useFeature("sync_stores");
  const onBoard = useOnBoardCrew(boats.current.boat_id, online, !crew);
  const diet = useMemo(() => (onBoard ? { ...onBoard, text: dietText(onBoard.people) } : null), [onBoard]);
  const gps = useGps();
  const shoreTrack = useShoreTracking(boats.current, gps, online);
  // The route map's little boat: where shore contacts see this boat.
  const sharedBoat = { owner_id: boats.current.owner_id || user.user_id, boat_id: boats.current.boat_id };
  const tr = shoreTrack.tracking;
  const broadcast = !tr?.on ? null : user.ignore_300 ? "land" : tr.ashore_since || !tr.relayed ? "b300" : "b300x";
  const shoreAlert = useShoreAlert(boats.current, crew, online, gps);
  // A skipper's own boat starts with their account name and sign-in email, so they don't have to type them again.
  useEffect(() => {
    if (!loaded || !online || pending || crew || boats.current.charter_lock) return;  // only against the cloud's latest copy
    const b = state.boat || {};
    const fill = { ...(!(b.skipper || "").trim() && user.name ? { skipper: user.name } : {}), ...(!(b.log_email || "").trim() && user.email ? { log_email: user.email } : {}) };
    if (Object.keys(fill).length) mutate((st) => ({ ...st, boat: { ...st.boat, ...fill } }), { count: false });
    if (!(b.skipper_phone || "").trim()) {
      api.get("/crew-register/my-phone").then(({ data }) => {
        if (data.phone) mutate((st) => (st.boat?.skipper_phone ? st : { ...st, boat: { ...st.boat, skipper_phone: data.phone } }), { count: false });
      }).catch(() => {});
    }
  }, [loaded, online, !pending, crew, boats.current.key]); // eslint-disable-line react-hooks/exhaustive-deps
  // At sign-in (and whenever the admin edits them) the skipper's MAYDAY and PAN-PAN lists follow ADMIN - MAYDAY / PAN-PAN TEMPLATE, filled in from the boat when shown.
  const radioTpl = { mayDay: useAdminLists(RADIO_TEMPLATES.mayDay, online), panPan: useAdminLists(RADIO_TEMPLATES.panPan, online) };
  useEffect(() => {
    if (!loaded || !online || pending || crew || boats.current.charter_lock || boats.current.model) return;
    const next = Object.fromEntries(Object.keys(RADIO_TEMPLATES).map((k) => [k, radioItems(k, radioTpl[k].find((l) => l.name.toLowerCase() === RADIO_TEMPLATES[k].toLowerCase())?.items.map((i) => i.label))])
      .filter(([k, items]) => !sameScript(state.data[k], items)));
    if (Object.keys(next).length) mutate((st) => ({ ...st, data: { ...st.data, ...next } }), { count: false });
  }, [loaded, online, !pending, crew, boats.current.key, radioTpl.mayDay, radioTpl.panPan]); // eslint-disable-line react-hooks/exhaustive-deps
  // Signing out asks for the Skipper's Phone while it's blank, so a shore contact can call in an emergency.
  const phoneMissing = loaded && !crew && !boats.current.charter_lock && !(state.boat?.skipper_phone || "").trim().replace(/^todo$/i, "");
  useEffect(() => {
    setPendingPhone(phoneMissing ? (phone) => mutate((st) => ({ ...st, boat: { ...st.boat, skipper_phone: phone } })) : null);
    return () => setPendingPhone(null);
  }, [phoneMissing]); // eslint-disable-line react-hooks/exhaustive-deps
  const trips = useTripArchives({ boat: boats.current, state, mutate, online, enabled: loaded && !crew && !boats.current.charter_lock && !boats.current.charter?.returned_at });
  const [activeId, setActiveId] = useState(premium ? "boatInventory" : "leavingDock");
  const [batchRequest, setBatchRequest] = useState(false);
  const [charterTerms, setCharterTerms] = useState(0);
  // Mayday / Pan-Pan: the list opens for the call straight away; the shore contact is only alerted once the skipper confirms
  // on the line at its top. Answered kinds stay answered until MAYDAY / PAN-PAN is tapped again.
  const [distressDone, setDistressDone] = useState({});
  // "Archive Trip" next step: the archive button on Trip Planning shows yellow, then the trip just archived in Archived Trips.
  const [archiveGo, setArchiveGo] = useState(false);
  const [archivedId, setArchivedId] = useState("");
  const openDistress = (id) => {
    const name = id === "mayDay" ? "Mayday" : "Pan-Pan";
    setDistressDone((d) => ({ ...d, [id]: false }));
    if (!allLists.some((l) => l.id === id)) {
      if (crew) { toast.error(`The ${name} list isn't on this boat`); return; }
      mutate((s) => resetLists(s, [id], templates));
      toast.success(`${name} list added back to this boat`);
    }
    setActiveId(id);
    setTimeout(() => document.querySelector('[data-testid="list-selector"]')?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const startBatchScan = (zone) => {
    if (!needPro("Boat inventory") || !guard()) return;
    if (!online) { toast.error("Batch Magic Scan needs a signal"); return; }
    setActiveId("boatInventory");
    setBatchRequest(zone?.label ? { zone } : true);
  };
  // Speak: "remove milk from fridge", "put cheese into fridge", "batch magic scan the galley". Crew only reach Food & Drink cupboards.
  const speakPlan = (text) => {
    const list = state.areas || [];
    const fd = new Set(list.filter((a) => !a.parent_id && (a.food || a.drinks)).map((a) => a.id));
    return planCommand(text, crew ? list.filter((a) => fd.has(a.id)) : list, crew ? [] : boatZones(boats.current), crew);
  };
  const speakDo = (p) => {
    if (p.batch) { startBatchScan(p.batch); return; }
    mutate((s) => ({ ...s, areas: runPlan(p, s.areas || []) }));
    toast.success(`Done: ${p.message.replace(/\?$/, "")}`);
  };
  const [warn, showWarn] = useWarn();
  const [dialog, setDialog] = useState(null);
  // A Search Boat Inventory result being looked at in its zone window: { areaId, itemId, query, at }.
  const [invFocus, setInvFocus] = useState(null);
  const [interim, setInterim] = useState(false);
  // Quick Trip Log: the Route Plan (from routeTrips) whose past trip is being logged as if sailed.
  const [quickLog, setQuickLog] = useState(null);
  const [printMode, setPrintMode] = useState(null);
  const [tripDate, setTripDate] = useState(todayISO);
  const VERBOSE_DATE = verbose(tripDate);
  const { tips, save: saveTips } = useTips(online);
  const media = useMedia(online);
  const { faq, save: saveFaq } = useFaq(online);
  const { templates, publish } = useTemplates(online);
  const inventoryShared = useInventoryShared(online);
  const [areaFilter, setAreaFilter] = useState("");
  const [editArea, setEditArea] = useState("");
  const [editMeal, setEditMeal] = useState(null);
  // A meal tapped (+) in a Meal Plan list, filled into its Add: { list, name, recipe, type }.
  const [mealPick, setMealPick] = useState(null);
  const [editCook, setEditCook] = useState(null);
  const [editBriefing, setEditBriefing] = useState("");
  const [editEventAt, setEditEventAt] = useState("");
  const { boat, registry } = state;
  const missingTemplates = loaded && !crew && !!addTemplateLists(state, templates);
  useEffect(() => { if (missingTemplates) mutate((s) => addTemplateLists(s, templates) || s); }, [missingTemplates, templates, mutate]);
  const budgetTpl = useAdminLists(BUDGET_PREFIX, online)[0];
  const needBudget = loaded && !crew && !!budgetTpl && !hasBudget(state) && !(state.deleted_lists || []).includes(BUDGET_ID);
  useEffect(() => {
    if (needBudget) mutate((s) => withBudget(s, budgetTpl.items), { count: false });
  }, [needBudget]); // eslint-disable-line react-hooks/exhaustive-deps
  const maintDefs = masterDefs(useAdminLists(MAINT_PREFIX, online));
  const haveMaint = MAINT_LISTS.filter((m) => registry.some((l) => l.kind === MAINT_KIND && l.maint === m.key)).map((m) => m.key);
  const OFFERS = "mbp_maint_offers";
  const offered = () => { try { return JSON.parse(localStorage.getItem(OFFERS)) || []; } catch { return []; } };
  const dismissMaint = () => { localStorage.setItem(OFFERS, JSON.stringify([...offered(), offerKey(boatId, boat)].slice(-50))); setDialog(null); };
  const importLists = (built) => {
    const now = Date.now();
    const add = built.map((b, n) => ({ id: `maint_${CUSTOM}_${now + n}`, name: b.name, isSystem: false, kind: MAINT_KIND, maint: CUSTOM, imported: true, attrs: b.defs, columns: b.defs.slice(0, 2).map((d) => d.key) }));
    mutate((s) => ({ ...s, registry: [...s.registry, ...add], data: { ...s.data, ...Object.fromEntries(add.map((l, n) => [l.id, built[n].items])) } }));
    setDialog(null);
    pickList(add[0].id);
    toast.success(`${add.length} ${add.length === 1 ? "list" : "lists"} imported: ${add.map((l) => l.name).join(", ")}`.slice(0, 300));
  };
  const moveImported = (item, toId) => {
    const target = registry.find((l) => l.id === toId);
    const from = active.id;
    const before = { [from]: data[from] || [], [toId]: data[toId] || [] };
    const id = Math.max(Date.now(), ...before[toId].map((i) => Number(i.id) || 0)) + 1;
    const row = movedRow(item, attrsForList(maintDefs, active), target, id, target.kind === MAINT_KIND ? attrsForList(maintDefs, target) : []);
    mutate((s) => ({ ...s, data: { ...s.data, [from]: (s.data[from] || []).filter((i) => i.id !== item.id), [toId]: moveInto(s.data[toId] || [], row, target) } }));
    setDialog(null);
    toast(`Moved "${item.label}" to ${target.name}`, { duration: 6000, action: { label: "Undo", onClick: () => mutate((s) => ({ ...s, data: { ...s.data, ...before } })) } });
  };
  const bulkMoveItems = ({ to, ids }) => {
    const target = registry.find((l) => l.id === to);
    const from = active.id;
    const before = { [from]: data[from] || [], [to]: data[to] || [] };
    // Built from the latest state so an area move in the same Save is kept.
    mutate((s) => {
      const moved = bulkMove({ source: active, sourceItems: s.data[from] || [], target, targetItems: s.data[to] || [], ids, labelFor,
        defs: active.kind === MAINT_KIND ? attrsForList(maintDefs, active) : [], targetDefs: target.kind === MAINT_KIND ? attrsForList(maintDefs, target) : [] });
      return { ...s, data: { ...s.data, [from]: moved.source, [to]: moved.target } };
    });
    toast(`${ids.length} ${ids.length === 1 ? "item" : "items"} moved to ${target.name}`, { duration: 6000, action: { label: "Undo", onClick: () => mutate((s) => ({ ...s, data: { ...s.data, ...before } })) } });
  };
  const createCustom = ({ name, attrs, columns }) => {
    const id = `maint_${CUSTOM}_${Date.now()}`;
    mutate((s) => ({ ...s, registry: [...s.registry, { id, name, isSystem: false, kind: MAINT_KIND, maint: CUSTOM, attrs, columns }],
      data: { ...s.data, [id]: [{ id: Date.now(), label: "Items", checked: false, maint: true, attrs: {} }] } }));
    setDialog(null);
    pickList(id);
    toast.success(`${name} created. Add your items under Items, or add your own categories.`);
  };
  const createMaint = (made, due) => {
    const now = Date.now();
    const taken = new Set(registry.map((l) => l.name.toLowerCase()));
    const add = made.map((m, n) => ({ id: `maint_${m.key}_${now + n}`, name: taken.has(m.name.toLowerCase()) ? `My ${m.name}` : m.name, isSystem: false, kind: MAINT_KIND, maint: m.key, category: MAINT_CATEGORY }));
    mutate((s) => ({ ...s, registry: [...s.registry, ...add], data: { ...s.data, ...Object.fromEntries(add.map((l, n) => [l.id, maintItems(made[n].groups, due, now + n * 1000)])) } }));
    setDialog(null);
    pickList(add[0].id);
    toast.success(`${add.length} Boat Maintenance ${add.length === 1 ? "list" : "lists"} created. Review and correct each one.`);
  };
  const { setVessel } = boats;
  useEffect(() => { if (boat.vessel?.trim()) setVessel(boatId, boat.vessel); }, [boat.vessel, boatId, setVessel]);
  // The Model Vessel is refreshed by deleting it (a fresh copy comes back at sign-in), never merged with the master lists.
  const updatedIds = boats.current?.model ? [] : registry.filter((l) => isOutdated(state, l.id, templates)).map((l) => l.id);
  const mediaData = Object.fromEntries(MEDIA_LISTS.map((l) => [l.id, media[l.id].items.map((m) => ({ id: m.id, label: mediaLabel(m) }))]));
  const areas = state.areas || [];
  // New skipper guide, last step: search for the sample drawer's Fork or Bottle opener (only while the sample is the only photo).
  const [findStage, setFindStage] = useFindGuide();
  const findSample = findStage === "search" ? findWords(areas) : [];
  const linked = {};
  registry.forEach((l) => (state.data[l.id] || []).forEach((i) => {
    if (i.area && areas.some((a) => a.id === i.area)) (linked[i.area] ||= []).push({ key: `${l.id}-${i.id}`, listId: l.id, listName: l.name, item: i, text: i.label });
  }));
  const inventoryLines = areas.flatMap((a) => [
    ...(a.items || []).map((i) => ({ id: i.id, label: `${a.name}: ${i.name} x${i.qty}${i.removed ? " (removed for now)" : ""}`, checked: false })),
    ...(linked[a.id] || []).map((l) => ({ id: l.key, label: `${a.name}: ${l.listName} - ${l.text}`, checked: !!l.item.checked })),
  ]);
  const data = { ...state.data, [TIPS_ID]: tips, ...mediaData, [INVENTORY_LIST.id]: inventoryLines, [FAQ_ID]: faq.map((f) => ({ id: f.id, label: faqLabel(f) })) };
  const allLists = [...registry, INVENTORY_LIST, TIPS_LIST, ...MEDIA_LISTS, FAQ_LIST];
  const mealLists = mealPlanLists(registry, state.data);
  // Meal Plan lists: the 3-row Add (group and meal name, recipe, ingredient), and Add to Meal Plan on a Fish Whisperer meal.
  const planIds = planListIds(registry, state.data);
  const planTargets = registry.filter((l) => planIds.includes(l.id)).map((l) => ({ id: l.id, name: l.name }));
  const provisionNames = (state.data.provisions || []).map((i) => (i.label || "").trim()).filter(Boolean);
  // The Trip Shopping List (made by the MPA): shoppers are given its aisles, and Provisions show who buys each item.
  const tripShop = tripShopList(registry);
  const shopRows = tripShop ? state.data[tripShop.id] || [] : [];
  const provWho = provShoppers(shopRows);
  // Quick Trips and Provisioning: crew shop from the Quick Provisions List instead of the Trip Shopping List.
  const quick = !!boat.quick_prov;
  const quickItems = state.data[QUICK_LIST_ID] || [];
  const quickRows = quick ? quickShopRows(quickItems) : [];
  const tripPlan = mealLists.find((l) => l.id === boat.trip_meal_plan) || null;
  const saveMpa = (rows) => {
    const now = Date.now();
    const old = registry.find((l) => l.kind === MPA_KIND);
    const id = old?.id || `custom_${now}`;
    // Remade lists keep each aisle's shopper.
    const keep = new Map(shopGroups(old ? state.data[id] || [] : []).filter((g) => g.shopper).map((g) => [g.aisle.toLowerCase(), g.shopper]));
    const out = rows.map((r, n) => { const who = !r.indent && keep.get(itemText(r).toLowerCase()); return { id: now + n, ...r, ...(who ? { shopper: who } : {}) }; });
    const then = dialog?.then;
    mutate((s) => ({ ...s, registry: old ? s.registry.map((l) => (l.id === id ? { ...l, name: MPA_NAME } : l)) : [...s.registry, { id, name: MPA_NAME, isSystem: false, kind: MPA_KIND }],
      data: { ...s.data, [id]: out } }));
    if (then === "shoppers") {
      toast.success(`${MPA_NAME} ${old ? "updated" : "created"}. Now give each shopper their aisles.`);
      loadShoppers();
      setDialog({ type: "shoppers" });
      return;
    }
    setActiveId(id);
    setDialog(null);
    toast.success(`${MPA_NAME} ${old ? "updated" : "created"}. Tick, export or email it like any list.`);
  };
  const active = allLists.find((l) => l.id === activeId) || registry[0];
  const listCats = useListCategories(online);
  const menuLists = [INVENTORY_LIST, ...allLists.filter((l) => l !== INVENTORY_LIST)];
  const org = organiseLists(menuLists, listCats);
  const [crewHidden, showCrewLists] = useCrewHidden(boatId);
  const helpPanels = useAdminLists("Admin - Help Panel - ", online);
  const wizardsDone = useWizardsDone(user.user_id, online);
  const training = useTrainingProgress(user.user_id, online);
  const wizards = wizardsFrom(useAdminLists(WIZARD_PREFIX, online)).map((w) => ({ ...w, done: wizardsDone.includes(w.key), credited: training.credited[w.key] || 0 }));
  const [modelAsk, setModelAsk] = useState(null);
  const modelBoat = boats.boats.find((b) => b.model && !b.crew);
  // The Trip Planning guide: only on the Model Vessel, so everything it logs goes into the Model Vessel's Ship's Log.
  const tg = useTripGuide(user.user_id);
  const guide = boats.current.model && !crew && reached(tg.stage, "intro") && tg.stage !== "done" ? tg : null;
  const guideLogged = (what) => { if (guide) { const next = guideAfter(guide.stage, what); if (next !== guide.stage) guide.to(next); } };
  // It starts on the first Model Vessel visit to Trip Planning, or from the top via Help > Model Vessel; arriving on Leaving Dock moves it on.
  // Waits for the Model Vessel's lists to load, so opening its home list on a boat switch doesn't replace Trip Planning.
  useEffect(() => {
    if (!boats.current.model || crew || !loaded) return;
    if (tg.go) { tg.set({ go: false }); pickList(DEFAULT_TRIP); return; }
    if (!tg.stage && active.id === DEFAULT_TRIP) tg.to("intro");
    else if (tg.stage === "filled" && active.id === "leavingDock") tg.to("leave");
  }, [tg.go, tg.stage, active.id, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!isTripList(active)) { setArchiveGo(false); setArchivedId(""); } }, [active.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const startWalkthrough = (w) => {
    if (!modelBoat) { toast.info("Your Model Vessel was deleted. A fresh copy comes back next time you sign in."); return; }
    if (w.key === TRIP_GUIDE.key) { guideRestart(user.user_id); if (boats.current.key !== modelBoat.key) boats.select(modelBoat.key); return; }
    if (guide || tg.go) tg.skip(); // one guide at a time: the walkthrough picked last takes over
    if (boats.current.key === modelBoat.key) restartWalkthrough(user.user_id, w.key);
    else setModelAsk(w);
  };
  // Welcome's recommended tutorials: straight onto the Model Vessel at step 1.
  const launchTutorial = (title) => {
    const w = wizards.find((x) => x.title.toLowerCase() === title.toLowerCase());
    if (!w) { toast.error(`The "${title}" tutorial isn't available yet`); return; }
    if (!modelBoat) { toast.info("Your Model Vessel was deleted. A fresh copy comes back next time you sign in."); return; }
    if (guide || tg.go) tg.skip();
    restartWalkthrough(user.user_id, w.key);
    if (boats.current.key !== modelBoat.key) boats.select(modelBoat.key);
  };
  const [setupOpen, setSetupOpen] = useState(false);
  const [tourAfterSetup, setTourAfterSetup] = useState(false);
  const [maydaySetup, setMaydaySetup] = useState(false);
  const [zoneTip, setZoneTip] = useState(false);
  const [goList, setGoList] = useState(null);
  // After "Got it": the Galley (or Cockpit) on the wizard's new map glows so the skipper knows where to tap.
  const glowFirstZone = (mapId) => {
    const sw = ((boats.current.zone_maps || []).find((m) => m.id === mapId)?.swatches) || [];
    const s = sw.find((x) => /galley/i.test(x.label || "")) || sw.find((x) => /cockpit/i.test(x.label || "")) || sw[0];
    if (!s) return;
    setTimeout(() => {
      const t = `zone-overview-${mapId}`;
      document.querySelector(`[data-testid="${t}-label-${s.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      glow(`${t}-label-${s.id}`, 5000); glow(`${t}-swatch-${s.id}`, 5000);
    }, 300);
  };
  const switchToModel = () => { restartWalkthrough(user.user_id, modelAsk.key); setModelAsk(null); boats.select(modelBoat.key); };
  const batchHelp = helpPanels.find((p) => p.name.toLowerCase().replace(/\s+/g, " ") === "admin - help panel - batch magic scan button")?.items;
  const hiddenLists = crew ? crewHidden : state.list_hidden || [];
  // modelskipper@myboatprep.com: no Welcome list, and Help > Welcome / Model Vessel say they're not available.
  const masterSkipper = isModelSkipper(user);
  const notForMaster = () => toast.error(NOT_FOR_MODEL_SKIPPER);
  const showOwnerLists = (ids, show) => mutate((s) => ({ ...s, list_hidden: show ? (s.list_hidden || []).filter((id) => !ids.includes(id)) : [...new Set([...(s.list_hidden || []), ...ids])] }));
  const showLists = crew ? showCrewLists : showOwnerLists;
  const linkList = (id, category) => mutate((s) => ({ ...s, registry: s.registry.map((l) => (l.id === id ? { ...l, category } : l)) }));
  const pickList = (id) => {
    setActiveId(id);
    setDialog(null);
    setTimeout(() => document.querySelector('[data-testid="list-selector"]')?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  // Crew: accepting the agreement opens Provisions when they have shopping to bring, otherwise Boat Inventory.
  const myShopName = crew ? (boats.current.my_name || user.name || "").replace(/[()]/g, "").trim() : "";
  const myAisleIds = new Set(shopGroups(shopRows).filter((g) => sameShopper(g.shopper, myShopName)).flatMap((g) => [g.id, ...g.rows.map((r) => r.id)]));
  // The MPA's list was called "MPA Shopping List"; it's now the Trip Shopping List.
  useEffect(() => {
    if (!crew && registry.some((l) => l.kind === MPA_KIND && l.name === OLD_MPA_NAME)) {
      mutate((s) => ({ ...s, registry: s.registry.map((l) => (l.kind === MPA_KIND && l.name === OLD_MPA_NAME ? { ...l, name: MPA_NAME } : l)) }), { count: false });
    }
  }, [registry]); // eslint-disable-line react-hooks/exhaustive-deps
  const [shopBar, setShopBar] = useState(false);
  useEffect(() => {
    const f = (e) => {
      if (!crew || e.detail.owner_id !== boats.current.owner_id || e.detail.boat_id !== boats.current.boat_id) return;
      const shopList = quick ? registry.some((l) => l.id === QUICK_LIST_ID) && QUICK_LIST_ID : tripShop?.id;
      if (shoppingFor(quick ? quickRows : shopRows, myShopName).length && shopList) {
        pickList(shopList);
        setShopBar(true);
        setTimeout(() => setShopBar(false), 2000);
      } else pickList(INVENTORY_LIST.id);
    };
    window.addEventListener("mbp:agreement-accepted", f);
    return () => window.removeEventListener("mbp:agreement-accepted", f);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  // Small notes from deep inside the app (e.g. the daily tide warning tick) go into the Ship's Log.
  useEffect(() => {
    const f = (e) => mutate((st) => ({ ...st, data: { ...st.data, shipsLog: [...(st.data.shipsLog || []), { id: Date.now(), label: String(e.detail), checked: false }] } }));
    window.addEventListener("mbp:log", f);
    return () => window.removeEventListener("mbp:log", f);
  }, [mutate]);
  // Trip names on crew cards open their Trip Planning list.
  useEffect(() => { const f = (e) => pickList(e.detail); window.addEventListener("mbp:open-list", f); return () => window.removeEventListener("mbp:open-list", f); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Trip plan Prepare to... boxes: that arrival's checklist pops up over the plan, if this boat has the list.
  const [peek, setPeek] = useState(null);
  useEffect(() => {
    const f = (e) => (registry.some((l) => l.id === e.detail.id) ? setPeek(e.detail) : toast.error(`This boat has no ${e.detail.name} list yet. Add it from the lists first.`));
    window.addEventListener("mbp:open-arrival", f);
    return () => window.removeEventListener("mbp:open-arrival", f);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const peekToggle = (id) => {
    if (!ready) { toast.error("Fill in the vessel, skipper and callsign at the top first"); return; }
    mutate((s) => { const list = s.data[peek.id] || []; return { ...s, data: { ...s.data, [peek.id]: stampTicks(list, list.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)), tickedBy) } }; });
  };
  const listDescription = active.description || templates?.[active.id]?.description || "";
  const [ordering, setOrdering] = useListOrdering(active.id);
  const [folded, setFold, setFoldAll] = useFolds(active.id);
  // Ship's Log rows open to their full text one by one or all at once; they start at 3 lines each visit.
  const [logOpen, setLogOpen] = useState([]);
  useEffect(() => { setLogOpen([]); }, [active.id]);
  const [promptDelete, setPromptDelete] = useListSetting("mbp_prompt_delete", active.id, true);
  const [hideArea, setHideArea] = useListSetting("mbp_hide_area", active.id, true);
  const isTips = active.id === TIPS_ID;
  const items = data[active.id] || [];
  const tagging = premium && !crew && areas.length > 0;
  const movable = tagging && !isTips && active.id !== FAQ_ID && !active.isMedia && !MEDIA_KINDS.includes(active.kind) && !active.isInventory;
  const areaName = (item) => areas.find((a) => a.id === item.area)?.name || null;
  const filterAreas = areas.filter((a) => items.some((i) => i.area === a.id));
  // Ship's Log: the 'Record any noteworthy event' prompt shows only until the first log is made.
  const listItems = active.id === "shipsLog" && items.some((i) => i.dynamic !== "logPrompt") ? items.filter((i) => i.dynamic !== "logPrompt") : items;
  const shownByArea = !areaFilter ? listItems : listItems.filter((i) => (areaFilter === NO_AREA ? !areaName(i) : i.area === areaFilter));
  const [listQuery, setListQuery] = useState("");
  const listQ = listQuery.trim().toLowerCase();
  const listSearch = searchableList(active.name) && !active.isInventory;
  useEffect(() => { setAreaFilter(""); setListQuery(""); }, [active.id]);
  useEffect(() => { const q = pendingQr(); if (q && qrBoatKey(q, user.user_id) === boats.current.key) setActiveId(INVENTORY_LIST.id); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ctx = useMemo(() => ({ vessel: boat.vessel.trim(), callsign: boat.callsign.trim(), position: gps.text, verboseDate: VERBOSE_DATE, pob: boat.pob || 1, children: boat.children || 0, mmsi: !boat.no_mmsi && boat.mmsi?.length === 9 ? boat.mmsi : "", boatType: (boat.boat_type || "").trim(), length: String(boat.loa || "").trim() ? `${String(boat.loa).trim()} ${boat.units === "ft" ? "ft" : "m"}` : "", hull: (boat.hull_colour || "").trim(), deck: (boat.deck_colour || "").trim(), pets: boat.pets || [], currency: budgetCurrency(boat), yearBuilt: boat.year_built }), [boat, gps.text, VERBOSE_DATE]);
  const labelFor = (item) => displayLabel(item, ctx);
  const buildDistress = (kind) => {
    const position = distressPosition(gps);
    const intro = INTROS[kind];
    const pctx = { ...ctx, position };
    const lines = [intro.title, intro.text, ...(state.data[kind] || []).map((i) => displayLabel(i, pctx))];
    return { kind, vessel: ctx.vessel, callsign: ctx.callsign, position, lines: lines.filter(Boolean).map((t) => String(t).slice(0, 600)).slice(0, 120) };
  };
  const distress = useDistressEmail({ online, shore: boat.shore_email, build: buildDistress });
  const distressSms = useDistressSms({ online, owner: crew ? boats.current.owner_id : "", boatId: boats.current.boat_id, build: buildDistress, listId: EMERGENCY[active.id] ? active.id : "" });
  const radioReady = maydayReady(boat, [...(state.data.mayDay || []), ...(state.data.panPan || [])]);
  const shown = listSearch && listQ ? shownByArea.filter((i) => matches(labelFor(i), listQ)) : shownByArea;

  const ready = !!(boat.vessel.trim() && boat.skipper.trim() && boat.callsign.trim());
  // The house button opens the boat's chosen home list (Boat Inventory until the skipper picks another).
  const homeList = allLists.find((l) => l.id === boat.home_list) || allLists.find((l) => l.id === "boatInventory") || { id: "boatInventory", name: "Boat Inventory" };
  // The Model Skipper never sees Welcome: their home list instead (Boat Inventory if that is Welcome).
  useEffect(() => { if (masterSkipper && active.id === "welcome") setActiveId(homeList.id === "welcome" ? INVENTORY_LIST.id : homeList.id); }, [masterSkipper, active.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Each start (and boat switch) opens the skipper's home list; a cupboard QR scan opens Boat Inventory instead.
  // Read at the first render: Boat Inventory clears the cupboard scan in its own effect before this one runs.
  const qrAtStart = useRef(!!pendingQr());
  const homeOpened = useRef(false);
  useEffect(() => {
    if (!loaded || crew || homeOpened.current) return;
    homeOpened.current = true;
    if (!qrAtStart.current && !(boats.current.model && tg.go)) setActiveId(homeList.id);
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  const setHome = () => {
    if (homeList.id === active.id) { toast.info(`${active.name} is already your home list`); return; }
    changeBoatField("home_list", active.id);
    toast.success(`${active.name} is now your home list`);
  };
  const ownerOnly = (fn) => (...args) => (crew ? toast.info("On a shared boat, crew can tick items only") : fn(...args));
  const guard = (zone = "top") => {
    if (ready) return true;
    showWarn(zone);
    return false;
  };
  const setItems = (fn) => mutate((s) => ({ ...s, data: { ...s.data, [active.id]: fn(s.data[active.id] || []) } }));
  // The same item can sit under different groups (e.g. a wind check under each departure type); duplicates only clash within one group or at the top level.
  const parentOf = (list, k) => { if (k <= 0 || !list[k]?.indent) return null; for (let j = k - 1; j >= 0; j -= 1) if (!list[j].indent) return list[j].id; return null; };
  const isDup = (text, exceptId) => {
    if (mealLists.some((l) => l.id === active.id)) return false;
    const at = items.findIndex((i) => i.id === exceptId);
    const scope = at >= 0 ? parentOf(items, at) : null;
    return items.some((i, k) => i.id !== exceptId && i.label.toLowerCase() === text.toLowerCase() && parentOf(items, k) === scope);
  };
  const logMmd = (item) => {
    if (crew) { toast.success("Question and answer logged in the skipper's Ship's Log"); return; }
    mutate((s) => ({ ...s, data: { ...s.data, shipsLog: [...(s.data.shipsLog || []), item] } }));
    toast.success("Question and answer logged in the Ship's Log");
  };
  const logCatch = (item) => {
    if (!crew) mutate((s) => ({ ...s, data: { ...s.data, shipsLog: [...(s.data.shipsLog || []), item] } }));
  };
  const signOffWalkthrough = async (stops) => {
    const when = new Date().toLocaleString("en-NZ", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    if (!crew) {
      const label = `Crew Walkthrough signed off by ${user.name || user.email} on ${when} (${stops} ${stops === 1 ? "stop" : "stops"})`;
      mutate((s) => ({ ...s, data: { ...s.data, shipsLog: [...(s.data.shipsLog || []), { id: Date.now(), label, checked: false }] } }));
      toast.success("Walkthrough signed off in the Ship's Log");
      return true;
    }
    if (!online) { toast.error("Signing off on a shared boat needs a signal"); return false; }
    try {
      await api.post("/me/boat/walkthrough-signoff", { when, stops }, { params: boatParams(boats.current), timeout: 10000 });
      toast.success("Walkthrough signed off in the skipper's Ship's Log");
      return true;
    } catch (e) { toast.error(apiError(e, "Couldn't sign off right now. Please try again.")); return false; }
  };

  const tickedBy = crew ? (boats.current.my_name || user.name || "Crew").trim() : "";
  const setTicks = (fn) => setItems((list) => stampTicks(list, fn(list), tickedBy));
  const doneGuard = () => guard() || (toast.error("Fill in the vessel, skipper and callsign at the top first"), false);
  // Underway with shore tracking on: the planned route map goes to the shore contact page, and again after any change.
  const routeSent = useRef("");
  const uw = boat.underway;
  const routeJson = !crew && uw?.trip_id && shoreTrack.on ? JSON.stringify(shoreRoute(tripBoat(boat, uw.trip_id))) : "null";
  useEffect(() => {
    const key = `${uw?.at}|${routeJson}`;
    if (routeJson === "null" || !online || key === routeSent.current) return undefined;
    const t = setTimeout(() => api.put(`/boats/${boats.current.boat_id}/shore/route`, JSON.parse(routeJson)).then(() => { routeSent.current = key; }).catch(() => {}), 4000);
    return () => clearTimeout(t);
  }, [routeJson, online, uw?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const allDone = useAllDone({ state, mutate, tickedBy, online, boatId: boats.current.boat_id, trackingOn: shoreTrack.on });
  const toggle = (id) => {
    if (!guard()) return;
    if (active.id !== "leavingDock") { setTicks((list) => list.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i))); return; }
    const next = tickDeparture(items, id);
    setTicks((list) => tickDeparture(list, id));
    if (!crew && !departureTicked(items) && departureTicked(next)) setDialog({ type: "departLog" });
  };
  // Select All: ticks (or clears) every row shown; single rows can still be unticked afterwards.
  const tickAll = (on) => {
    if (!guard()) return;
    const ids = new Set(shown.map((i) => i.id));
    const next = items.map((i) => (ids.has(i.id) ? { ...i, checked: on } : i));
    const before = new Map(items.filter((i) => ids.has(i.id)).map((i) => [i.id, i]));
    setTicks((list) => list.map((i) => (ids.has(i.id) ? { ...i, checked: on } : i)));
    toast(on ? `Ticked all ${ids.size} items` : `Unticked all ${ids.size} items`, { duration: 6000, action: { label: "Undo", onClick: () => setItems((list) => list.map((i) => {
      const b = before.get(i.id);
      if (!b) return i;
      const { checked_by, ...rest } = i; // eslint-disable-line no-unused-vars
      return { ...rest, checked: !!b.checked, ...(b.checked_by ? { checked_by: b.checked_by } : {}) };
    })) } });
    if (active.id === "leavingDock" && !crew && !departureTicked(items) && departureTicked(next)) setDialog({ type: "departLog" });
  };
  const remove = (id) => {
    if (!guard()) return;
    const listId = active.id;
    const index = items.findIndex((i) => i.id === id);
    const item = items[index];
    if (!item) return;
    // removeOutline promotes the first sub-item when an item with sub-items goes; undo puts their levels back too.
    const shifted = levelShifts(items, removeOutline(items, id));
    setItems((list) => removeOutline(list, id));
    const undo = () => mutate((s) => {
      const cur = s.data[listId];
      if (!cur || cur.some((i) => i.id === id)) return s;
      const restored = restoreLevels(cur, shifted);
      restored.splice(Math.min(index, restored.length), 0, item);
      return { ...s, data: { ...s.data, [listId]: restored } };
    });
    const name = item.cocktail || item.budget ? item.label || "item" : labelFor(item);
    toast(`Deleted "${name.length > 40 ? `${name.slice(0, 40)}…` : name}"`, { duration: 6000, action: { label: "Undo", onClick: undo } });
  };
  // Category delete: removes the chosen ids; one Undo puts them all back in place.
  const removeMany = (ids) => {
    if (!guard()) return;
    const listId = active.id;
    const gone = items.map((item, index) => ({ item, index })).filter((x) => ids.includes(x.item.id));
    const shifted = levelShifts(items, normalizeLevels(items.filter((i) => !ids.includes(i.id))));
    setItems((list) => normalizeLevels(list.filter((i) => !ids.includes(i.id))));
    const undo = () => mutate((s) => {
      const cur = s.data[listId];
      if (!cur || cur.some((i) => ids.includes(i.id))) return s;
      const restored = restoreLevels(cur, shifted);
      gone.forEach(({ item, index }) => restored.splice(Math.min(index, restored.length), 0, item));
      return { ...s, data: { ...s.data, [listId]: restored } };
    });
    toast(`Deleted ${gone.length} item${gone.length === 1 ? "" : "s"}`, { duration: 6000, action: { label: "Undo", onClick: undo } });
  };
  const flag = (id) => guard() && setItems((list) => flagOutline(list, id));
  const move = (id, dir) => guard() && setItems((list) => moveOutline(list, id, dir));
  const indent = (id, v) => guard() && setItems((list) => setIndent(list, id, v));
  const askRemove = (id) => {
    if (!guard()) return;
    const i = items.findIndex((x) => x.id === id);
    const all = outlineInfo(items);
    const info = all[id];
    if (info?.subs) {
      const subs = items.slice(i + 1, i + 1 + info.subs);
      setDialog({ type: "deleteGroup", group: { head: items[i], subs, depth: Object.fromEntries(subs.map((s) => [s.id, all[s.id].depth - info.depth])) } });
      return;
    }
    if (!promptDelete && active.id !== "shipsLog") { remove(id); return; }
    setDialog({ type: "deleteItem", item: items.find((i) => i.id === id) });
  };
  // Indenting a group's main item merges the whole group into the one above, so check first.
  const logService = (key, listId) => (entry) => guard("service") && mutate((s) => {
    const done = (s.data[listId] || []).filter((i) => i.checked).map((i) => i.label);
    const line = { id: Date.now() + 1, label: serviceLogLine(key, entry, done), checked: false };
    return {
      ...s, [key]: [...(s[key] || []), { ...entry, items: done }],
      data: { ...s.data, [listId]: (s.data[listId] || []).map((i) => (i.checked ? { ...i, checked: false } : i)), shipsLog: [...(s.data.shipsLog || []), line] },
    };
  });
  const place = (id, pos) => guard() && setItems((list) => placeOutline(list, id, pos));
  const placePath = (id, path) => {
    if (!guard()) return;
    const res = moveToPath(items, id, path);
    if (res.error) { toast.error(`Can't move it to ${path}: ${res.error}`); return; }
    const parent = path.split(".").slice(0, -1).join(".");
    const info = outlineInfo(items);
    const p = parent && items.find((x) => info[x.id]?.num === parent);
    if (p) [...info[p.id].ancestors, p.id].forEach((a) => setFold(a, false));
    setItems((list) => moveToPath(list, id, path).items || list);
    const num = outlineInfo(res.items)[id]?.num;
    if (num && num !== path) toast(`Moved - it's now ${num}, because the numbers above it shifted`);
  };
  // Log Rigging Check / Log Service from a Boat Maintenance list: item dates + history, Rigging Service History, Ship's Log and a To Do reminder.
  const logMaintService = (entry) => {
    if (!guard()) return false;
    const listId = active.id;
    const name = active.name;
    const labels = items.filter((i) => entry.ids.includes(i.id)).map((i) => i.label);
    const dmy = (iso) => iso.split("-").reverse().join("/");
    const after = withService(items, entry);
    const dues = after.map((i) => i.attrs?.[DUE_KEY]).filter(Boolean).sort();
    const remind = entry.due && registry.some((l) => l.id === "myTodo");
    const todoId = `due_maint_${listId}`;
    mutate((s) => {
      const log = { id: Date.now(), date: entry.date, rigger: entry.by, notes: entry.notes, items: labels, list: name, ...(entry.due ? { due: entry.due } : {}) };
      const line = { id: Date.now() + 1, label: `${name}: ${serviceLogLine("rigging_log", log, labels)}${entry.due ? ` - Next due ${dmy(entry.due)}` : ""}`.slice(0, 2000), checked: false };
      const todo = (s.data.myTodo || []).filter((i) => i.id !== todoId);
      return {
        ...s, rigging_log: [...(s.rigging_log || []), log],
        data: { ...s.data, [listId]: withService(s.data[listId] || [], entry), shipsLog: [...(s.data.shipsLog || []), line],
          ...(remind ? { myTodo: [...todo, { id: todoId, label: `${name} service due ${dmy(dues[0])}`, due: dues[0], checked: false }] } : {}) },
      };
    });
    toast.success(`Logged for ${labels.length} ${labels.length === 1 ? "item" : "items"} in the Rigging Service History${remind ? ", reminder in My To Do List" : ""}`);
    if (entry.due && !remind) toast.info("Bring back My To Do List with Reset All... to get service reminders");
    return true;
  };
  const setServiceDue = (listId, date) => {
    if (!registry.some((l) => l.id === "myTodo")) { toast.error("Bring back My To Do List with Reset All... to get service reminders"); return; }
    const id = `due_${listId}`;
    const label = `${{ engineService: "Engine service", electricalService: "Electrical service", riggingChecks: "Rigging check" }[listId]} due ${date ? date.split("-").reverse().join("/") : ""}`;
    if (!guard("due")) return;
    mutate((s) => {
      const rest = (s.data.myTodo || []).filter((i) => i.id !== id);
      return { ...s, data: { ...s.data, myTodo: date ? [...rest, { id, label, due: date, checked: false }] : rest } };
    });
    toast.success(date ? `Reminder added to My To Do List: ${label}` : "Reminder removed from My To Do List");
  };
  const [exporting, setExporting] = useState(false);
  const exportService = async (key) => {
    if (!needPro("Service History PDF")) return;
    if (!online) { toast.error("Connect to the internet to export the service history"); return; }
    const { kind, list, title } = SERVICE_META[key];
    setExporting(true);
    try {
      const { data } = await api.post("/service-history/pdf", { kind, vessel: boat.vessel, skipper: boat.skipper, callsign: boat.callsign,
        local_date: new Date().toLocaleDateString("en-NZ"), entries: (state[key] || []).map(({ id, ...e }) => e),
        boat_id: boats.current.boat_id, photos: servicePhotos(state.data[list] || []) }, { responseType: "blob", timeout: 90000 });
      const url = URL.createObjectURL(data);
      const a = Object.assign(document.createElement("a"), { href: url, download: `${title} Service History - ${boat.vessel || "My Boat"}.pdf` });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch { toast.error("Couldn't create the PDF. Please try again."); }
    setExporting(false);
  };
  const reset = ownerOnly((zone) => guard(zone) && setDialog({ type: "reset" }));
  const confirmReset = (ids) => {
    const rest = ids.filter((id) => id !== BUDGET_ID);
    mutate((s) => {
      const next = rest.length ? resetLists(s, rest, templates) : s;
      return ids.includes(BUDGET_ID) ? withBudget(next, budgetTpl?.items || []) : next;
    });
    setDialog(null);
    toast.success(ids.length === 1 ? `${resetOptions(state, templates).find((o) => o.id === ids[0])?.name} reset` : `${ids.length} lists reset`);
  };
  // Trip Planning and the three dock / destination checklists are part of every trip, so they can't be deleted.
  const keepList = NO_DELETE.includes(active.id) || (quick && active.id === QUICK_LIST_ID);
  const askDeleteList = () => {
    if (!guard()) return;
    if (keepList) { toast.info(active.id === QUICK_LIST_ID ? `${active.name} can't be deleted while Quick Trips and Provisioning is on` : `${active.name} is part of every trip, so it can't be deleted`); return; }
    if (registry.length <= 1) { toast.error("You need to keep at least one list"); return; }
    // A template list the admin has since retired is the skipper's own list now: Reset All can't bring it back.
    const retired = active.id.startsWith("tpl_") && !templateIds(templates).includes(active.id);
    setDialog({ type: "deleteList", list: { ...active, isSystem: active.isSystem && !retired } });
  };
  const deleteList = () => {
    const { id, isSystem } = dialog.list;
    const idx = registry.findIndex((l) => l.id === id);
    const next = registry[idx + 1] || registry[idx - 1];
    mutate((s) => {
      const data = { ...s.data };
      delete data[id];
      return { ...s, registry: s.registry.filter((l) => l.id !== id), data, list_hidden: (s.list_hidden || []).filter((h) => h !== id), deleted_lists: isSystem || id === BUDGET_ID ? [...(s.deleted_lists || []), id] : s.deleted_lists || [] };
    });
    setActiveId(next.id);
    setDialog(null);
    toast.success(`${dialog.list.name} deleted`);
  };
  const openStores = (type) => {
    if (!crew && !needPro(type === "shopScan" ? "Batch Magic Scan My Shopping" : "Sync Food & Drink Cupboards")) return;
    if (!online) { toast.error("The Magic Provisioning Assistant needs a signal"); return; }
    setDialog({ type });
  };
  const crewName = (user.name || user.email || "crew").trim().split(/\s+/)[0];
  const byCrew = (label) => (crew ? label.replace(/^([^,]+),/, `$1 by ${crewName},`) : label);
  const areaLabel = (id) => areas.find((a) => a.id === id)?.name || "Cupboard";
  const logStores = (label) => ({ id: Date.now(), label: byCrew(label).slice(0, 2000), checked: false });
  const doneShopping = (rows) => {
    const entry = logStores(shopLog(rows.map((r) => ({ ...r, areaName: areaLabel(r.dest) })), (r) => r.areaName, boat.units));
    mutate((s) => ({ ...s, areas: applyShopping(s.areas || [], rows), data: { ...s.data, shipsLog: [...(s.data.shipsLog || []), entry] } }));
    setDialog(null);
    toast.success(`${rows.reduce((n, r) => n + r.qty, 0)} items put away and written in the Ship's Log`);
  };
  const doneUsed = (rows) => {
    const entry = logStores(usedLog(rows, (r) => areaLabel(r.areaId), boat.units));
    mutate((s) => ({ ...s, areas: applyConsumed(s.areas || [], rows), data: { ...s.data, shipsLog: [...(s.data.shipsLog || []), entry] } }));
    setDialog(null);
    toast.success(`${rows.reduce((n, r) => n + r.qty, 0)} items taken out of your stores and written in the Ship's Log`);
  };
  const buildSheets = async (all, photo) => {
    const cur = boats.current;
    const itemPhotoUrl = (pid) => `/boats/${cur.boat_id}/item-photo/${pid}${cur.owner_id ? `?owner=${encodeURIComponent(cur.owner_id)}` : ""}`;
    const sctx = { currency: budgetCurrency(boat), yearBuilt: boat.year_built, labelFor, areaName, maintDefs: (l) => attrsForList(maintDefs, l), photo, itemPhotoUrl };
    const inv = () => inventoryRows(areas, cur, photo, (p) => areaPhotoUrl(cur, p));
    const sheet = (l) => ({ name: l.name, rows: l.isInventory ? inv() : listRows(l, data[l.id] || [], sctx) });
    if (!all) return [sheet(active)];
    const out = [{ name: "Boat details", rows: boatRows(boat) }, ...registry.map(sheet), { name: "Boat inventory", rows: inv() },
      { name: "Engine service history", rows: serviceRows(state.engine_log || [], "engine_log") },
      { name: "Electrical service history", rows: serviceRows(state.electrical_log || [], "electrical_log") },
      { name: "Rigging service history", rows: serviceRows(state.rigging_log || [], "rigging_log") },
      { name: "Zone maps", rows: zoneRows(cur, areas, photo, boatMapUrl) }];
    if (crew) return out;
    const info = online ? await api.get(`/boats/${boats.current.boat_id}/crew`, { timeout: 20000 }).then((r) => r.data).catch(() => null) : null;
    return [...out, { name: "Crew", rows: info ? crewRows(info) : [{ Note: "The crew list needs a signal. Export again when you're online to include it." }] }];
  };
  // Transfer ownership: rules, then the cupboard review, then the "Transfer ownership" list with SELL MY BOAT.
  const startTransfer = () => (online ? guard() && setDialog({ type: "transferStart" }) : toast.error("Transfer ownership needs a signal"));
  const finishTransfer = async () => {
    let lines = [];
    try { lines = (await api.get("/ownership/checklist")).data.items; } catch { toast.error("Couldn't load the checklist. Try again with a signal."); return; }
    if (!registry.some((l) => l.id === TRANSFER_LIST_ID)) {
      const at = Date.now();
      mutate((s) => ({ ...s, registry: [...s.registry, { id: TRANSFER_LIST_ID, name: TRANSFER_LIST_NAME, isSystem: false }],
        data: { ...s.data, [TRANSFER_LIST_ID]: lines.map((label, n) => ({ id: at + n, label, checked: false })) } }));
    }
    setDialog(null);
    setActiveId(TRANSFER_LIST_ID);
    toast.success("Your Transfer ownership list is ready");
  };
  const soldBoat = () => { boats.forget(boats.current); boats.refresh(); };
  const exportLists = (current, zone) => guard(zone) && (current || needPro("Export All lists")) && setPrintMode(current ? "current" : "all");
  const addItem = (text) => {
    if (!guard("bottom")) return null;
    if (!text) return "Nothing to add";
    const log = active.id === "shipsLog";
    if (!log && isDup(text)) return `${text} already exists`;
    if (active.id === "myTodo" && !premium && items.filter((i) => !String(i.id).startsWith("due_")).length >= FREE_TODO_LIMIT) {
      askUpgrade("More than 5 To Do items");
      return `The Free plan holds ${FREE_TODO_LIMIT} To Do items. Go Pro for unlimited.`;
    }
    const id = Date.now();
    // Ship's Log: when the entry was made, and the event time (the same until the skipper changes it).
    setItems((list) => [...list, { id, label: text, checked: false, ...(log ? stampLog(id) : {}) }]);
    if (log) {
      mutate((s) => ({ ...s, boat: withTripLog(s.boat || {}, id) }));
      setTimeout(() => document.querySelector(`[data-testid="checklist-item-${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
    }
    return true;
  };
  // Meal Plan Add: a new meal, or one more ingredient (its meal unfolded so it shows).
  const addMealLine = (entry) => {
    if (!guard("bottom")) return null;
    const id = Date.now();
    const res = addToMeal(items, entry, id);
    if (res.error) return res.error;
    setItems((list) => addToMeal(list, entry, id).items || list);
    if (folded.includes(res.headId)) setFold(res.headId, false);
    return true;
  };
  // + on a meal (scroll: true, to its Add) or tapping the meal itself fills in its name, recipe and group.
  const pickMeal = (item, scroll = true) => {
    const k = items.findIndex((i) => i.id === item.id);
    setMealPick({ list: active.id, name: String(item.label || "").trim(), recipe: String(items[k + 1]?.label || "").trim().slice(1, -1).trim(), type: item.meal_type || "", scroll });
  };
  const mealPlanOn = () => canEditList && planIds.includes(active.id);
  const tapItem = (id) => {
    toggle(id);
    const item = items.find((i) => i.id === id);
    if (mealPlanOn() && item && isMealHead(items, id)) pickMeal(item, false);
  };
  // Roles (not the group headings) in the Crew Roles list carry a Role Briefing.
  const isRoleItem = (item) => {
    const k = items.findIndex((i) => i.id === item.id);
    return CREW_ROLES.test(active.name.trim()) && !(k >= 0 && !items[k].indent && items[k + 1]?.indent);
  };
  const saveEdit = (item) => (text) => {
    if (!text) return "Item text cannot be empty";
    const log = active.id === "shipsLog";
    // The Ship's Log prompt line stays: what's typed on it becomes a new entry.
    if (log && item.dynamic === "logPrompt") { const res = addItem(text); if (res === true) setDialog(null); return res; }
    if (!log && isDup(text, item.id)) return `${text} already exists`;
    const logged = log ? loggedAt(item) : "";
    const timeErr = logged ? eventError(logged, editEventAt, !!(item.paper || item.back)) : "";
    if (timeErr) return timeErr;
    const when = logged ? { logged_at: logged, event_at: editEventAt === toLocalInput(eventAt(item)) ? eventAt(item) : new Date(editEventAt).toISOString() } : {};
    const mealHead = isMealHead(items, item.id);
    if (mealHead && editCook !== null) text = withCook(text, editCook);
    // Shoppers are given Trip Shopping List aisles: an aisle heading keeps its shopper; other items drop any old one.
    const shopper = active.kind === MPA_KIND ? String(item.shopper || "").trim() : "";
    // Untouched: keep the stored text (with the admin's fill-in tags) so it still follows the default.
    const untouched = isRoleItem(item) && editBriefing.trim() === fillDetails(item.briefing || "", boat).trim();
    const briefing = isRoleItem(item) && !untouched ? editBriefing.trim() : item.briefing;
    setItems((list) => list.map((i) => {
      if (i.id !== item.id) return i;
      const { dynamic, area, meal_type: mt, meal_type_auto: auto, briefing: _b, shopper: _s, ...rest } = i;
      const picked = mealHead && editMeal !== null;
      const meal = picked ? editMeal : mt;
      // A blanked briefing stays "" so default Role Briefings from the Crew Roles template never refill it.
      const keep = briefing || (isRoleItem(item) && (item.briefing !== undefined || editBriefing !== (item.briefing || "")));
      return { ...rest, label: text, ...when, ...(editArea ? { area: editArea } : {}), ...(meal ? { meal_type: meal, ...(auto && !picked ? { meal_type_auto: true } : {}) } : {}), ...(keep ? { briefing: briefing || "" } : {}), ...(shopper ? { shopper } : {}) };
    }));
    setDialog(null);
    return true;
  };
  const createList = (name, lines = [], autoIndent = false, description = "") => {
    if (!name) return "Please enter a list name";
    if (allLists.some((l) => l.name.toLowerCase() === name.toLowerCase())) return `${name} already exists`;
    const now = Date.now();
    const id = `custom_${now}`;
    const newItems = linesToItems(lines, autoIndent, now);
    mutate((s) => ({ ...s, registry: [...s.registry, { id, name, isSystem: false, ...(description ? { description: description.slice(0, DESCRIPTION_MAX) } : {}) }], data: { ...s.data, [id]: newItems } }));
    if (newItems.length) toast.success(`${name} created with ${newItems.length} ${newItems.length === 1 ? "item" : "items"}`);
    setActiveId(id);
    setDialog(null);
    return true;
  };
  // Magic Mariner builds "First Aid Kit - Pets" sized to the pets; an existing kit list gets its items replaced after asking.
  const showMpa = !crew && (active.id === "provisions" || active.kind === MPA_KIND || mealLists.some((l) => l.id === active.id));
  // My settings > Magic features: the Magic Provisioning Assistant on Provisions, and on meal plans (with Make shopping list).
  const mpaOn = active.id === "provisions" ? user.show_magic_provisions : user.show_magic_meal_plan;
  // Crew with a Provision Manager or Galley Lead / Chef role look after the Provisions list and the meal plans.
  const galley = crew && (boats.current.my_roles || []).some((r) => /provision manager|galley lead|chef/i.test(r));
  const canEditList = !crew || (galley && (active.id === "provisions" || mealLists.some((l) => l.id === active.id)));
  const [cooks, setCooks] = useState([]);
  const openCreate = () => {
    if (crew && !galley) { toast.info("On a shared boat, crew can tick items only"); return; }
    if (!crew && !needPro("Create your own lists")) return;
    if (guard()) setDialog({ type: "createOptions" });
  };
  const pickCreate = async (how) => {
    if (how === "clone") { setDialog(null); askClone(); return; }
    if (how === "standard") { setDialog({ type: "list" }); return; }
    if (how === "common") { setDialog({ type: "commonMeals" }); return; }
    if (how === "builder") { if (guard()) setDialog({ type: "builder" }); else setDialog(null); return; }
    if (!crew && !needPro("The Magic Provisioner")) return;
    if (crew && !crewPro) { toast.error("The Magic Provisioner needs the skipper to have Pro"); return; }
    setDialog({ type: "magicMeals", mode: how });
    loadCooks();
  };
  const loadCooks = async () => {
    const me = (user.name || "").trim();
    const info = !crew && online ? await api.get(`/boats/${boats.current.boat_id}/crew`, { timeout: 20000 }).then((r) => r.data).catch(() => null) : null;
    const people = [...(info?.crew || []), ...(info?.invites || []).filter((i) => !i.declined_at)].map((m) => m.name);
    setCooks([...new Set([crew ? boats.current.owner_name : me || "Skipper", ...(crew ? [boats.current.my_name || me] : []), ...people].filter(Boolean).map((n) => n.replace(/[()]/g, "")))]);
  };
  const loadShoppers = async () => {
    if (crew) { loadCooks(); return; }
    const me = (user.name || "").trim() || "Skipper";
    const reg = online ? await api.get("/crew-register", { params: { boat_id: boats.current.boat_id }, timeout: 20000 }).then((r) => r.data.crew).catch(() => []) : [];
    setCooks([...new Set([me, ...reg.filter((r) => r.shopper !== false).map((r) => (r.name || "").trim())].filter(Boolean).map((n) => n.replace(/[()]/g, "")))]);
  };
  const mealTarget = (target) => (target.id ? target.id : `custom_${Date.now()}`);
  const addMealToPlan = (target, meal, stay = false) => {
    const id = mealTarget(target);
    if (!target.id && registry.some((l) => l.name.toLowerCase() === target.name.toLowerCase())) { toast.error(`${target.name} already exists, pick it from the list instead`); return null; }
    const n = (mealLists.find((l) => l.id === id)?.meals.length || 0) + 1;
    const made = mealItems(meal, n, Date.now());
    // A Fish Whisperer meal is marked, so its plan gets the "Fishing" bubble back.
    const rows = meal.fish ? [{ ...made[0], fish: true }, ...made.slice(1)] : made;
    mutate((s) => ({ ...s, registry: target.id ? s.registry : [...s.registry, { id, name: target.name, isSystem: false }], data: { ...s.data, [id]: [...(s.data[id] || []), ...rows] } }));
    if (!target.id && !stay) setActiveId(id);
    toast.success(`${meal.name} added to ${target.name || registry.find((l) => l.id === id)?.name || "your meal plan"}`, { duration: 1500 });
    return id;
  };
  const createMagicPlan = (name, meals) => {
    if (registry.some((l) => l.name.toLowerCase() === name.toLowerCase())) { toast.error(`${name} already exists, please choose another name`); return; }
    const id = `custom_${Date.now()}`;
    const rows = planItems(meals.map((m) => ({ ...m, name: magicMealName(m) })));
    mutate((s) => ({ ...s, registry: [...s.registry, { id, name, isSystem: false }], data: { ...s.data, [id]: rows } }));
    setDialog(null);
    pickList(id);
    toast.success(`${name} created with ${meals.length} meals`);
  };
  const [backToInvite, setBackToInvite] = useState(false);
  const saveRoleBriefing = (role, text) => {
    if (!crewRolesList(state)) { toast.error("This boat has no Crew Roles list, so the briefing couldn't be saved. Add a Crew Roles list first."); return; }
    const isNew = !hasRole(state, role);
    mutate((s) => setRoleBriefing(s, role, text) || s);
    toast.success(isNew ? `${role} added to Crew Roles${text.trim() ? " with its briefing" : ""}` : text.trim() ? `${role} briefing saved to Crew Roles` : `${role} briefing removed from Crew Roles`);
  };
  useEffect(() => {
    // hop: the Roles bubble on Trip Planning, so there's no invite to go back to.
    const openRoles = (e) => {
      const hop = !!e?.detail?.hop;
      const list = crewRolesList(state);
      if (!list) { toast.error("This boat has no Crew Roles list. Add one to choose the roles offered to crew."); if (!hop) window.dispatchEvent(new Event("mbp:open-invite")); return; }
      setActiveId(list.id);
      setBackToInvite(!hop);
      setTimeout(() => document.querySelector('[data-testid="list-selector"]')?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    };
    window.addEventListener("mbp:crew-roles", openRoles);
    return () => window.removeEventListener("mbp:crew-roles", openRoles);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const openMpaFor = (extra = {}) => (premium || crewPro ? guard() && setDialog({ type: "mpa", ...extra }) : askUpgrade("Magic Provisioning Assistant"));
  // Off a meal plan, the MPA starts with the Trip Meal Plan ticked.
  const openMpa = () => openMpaFor(mealLists.some((l) => l.id === active.id) || !tripPlan ? {} : { pick: [tripPlan.id] });
  const openTripShop = () => (tripShop ? pickList(tripShop.id) : openMpaFor(tripPlan ? { pick: [tripPlan.id] } : {}));
  const openShoppers = () => {
    if (!tripShop) {
      toast.info(`Make the ${MPA_NAME} first, then give each shopper their aisles`);
      openMpaFor({ ...(tripPlan ? { pick: [tripPlan.id] } : {}), then: "shoppers" });
      return;
    }
    loadShoppers();
    setDialog({ type: "shoppers" });
  };
  const openQuickShoppers = () => { loadShoppers(); setDialog({ type: "quickShoppers" }); };
  // Quick Provisions shoppers who aren't joined or invited crew get "<name>, not crew" and an Invite bubble.
  const [crewNames, setCrewNames] = useState(null);
  useEffect(() => {
    if (crew || !quick || active.id !== QUICK_LIST_ID || !online) return undefined;
    const load = () => api.get(`/boats/${boats.current.boat_id}/crew`, { timeout: 20000 })
      .then(({ data }) => setCrewNames([...(data.crew || []), ...(data.invites || []).filter((i) => !i.declined_at)].map((m) => String(m.name || "").replace(/[()]/g, "").trim().toLowerCase())))
      .catch(() => {});
    load();
    window.addEventListener("mbp:crew-info", load);
    return () => window.removeEventListener("mbp:crew-info", load);
  }, [crew, quick, active.id, online, boats.current.boat_id]); // eslint-disable-line react-hooks/exhaustive-deps
  const notCrew = (i) => {
    const who = String(i.shopper || "").replace(/[()]/g, "").trim().toLowerCase();
    return !!who && !!crewNames && who !== (user.name || "Skipper").trim().toLowerCase() && !crewNames.includes(who);
  };
  const inviteShopper = (name) => {
    if (!premium) { askUpgrade("Crew sharing"); return; }
    if (!online) { toast.error("You're offline. Invite crew when you have signal."); return; }
    window.dispatchEvent(new CustomEvent("mbp:invite-crew", { detail: { name: name.replace(/[()]/g, "").trim() } }));
  };
  useEffect(() => { window.addEventListener("mbp:quick-shoppers", openQuickShoppers); return () => window.removeEventListener("mbp:quick-shoppers", openQuickShoppers); }); // eslint-disable-line react-hooks/exhaustive-deps
  // Ticking Quick Trips and Provisioning: copy Provisions (unless kept), and clear the Trip Shopping List shoppers.
  const setQuickTrips = (on, { name = "", fresh = true } = {}) => mutate((s) => {
    if (!on) return { ...s, boat: { ...s.boat, quick_prov: false } };
    const has = s.registry.some((l) => l.id === QUICK_LIST_ID);
    const shop = tripShopList(s.registry);
    return {
      ...s,
      boat: { ...s.boat, quick_prov: true, quick_trip_name: name },
      registry: has ? s.registry : [...s.registry, { id: QUICK_LIST_ID, name: QUICK_LIST_NAME, isSystem: false }],
      data: { ...s.data, ...(fresh || !has ? { [QUICK_LIST_ID]: copyProvisions(s.data.provisions || []) } : {}),
        ...(shop ? { [shop.id]: (s.data[shop.id] || []).map(({ shopper: _s, ...r }) => r) } : {}) }, // eslint-disable-line no-unused-vars
    };
  });
  const openBartender = () => needPro("Magic Bartender") && guard() && setDialog({ type: "bartender" });
  useEffect(() => {
    if (!online) return;
    queuedCatches(user.user_id).then((q) => q.length && toast.message(`${q.length} fish ${q.length === 1 ? "photo is" : "photos are"} waiting to be identified`, {
      id: "fish-queue", duration: 10000, action: { label: "Open", onClick: () => setDialog({ type: "fish" }) },
    })).catch(() => {});
  }, [online]); // eslint-disable-line react-hooks/exhaustive-deps
  // Free skippers get 5 free Fish Whisperer scans (then topped-up Magic, or Pro).
  const openFish = () => guard() && setDialog({ type: "fish" });
  // Make MFW Home: the Whisperer becomes the Magic Fish Whisperer list (made once), and the home list.
  const fishList = registry.find((l) => l.kind === FISH_KIND);
  // force: the QR launch, before the boat details are filled in.
  const makeFishHome = (force = false) => {
    if (!force && !guard()) return;
    const id = fishList?.id || `custom_${Date.now()}`;
    const name = fishList?.name || uniqueName(FISH_NAME, registry.map((l) => l.name));
    if (!fishList) mutate((s) => ({ ...s, registry: [...s.registry, { id, name, isSystem: false, kind: FISH_KIND }], data: { ...s.data, [id]: [] } }));
    changeBoatField("home_list", id);
    setDialog(null);
    setActiveId(id);
    toast.success(`${name} is now a list, and your home list`);
  };
  // The Magic Fish Whisperer QR: on the skipper's own boat, that list made home, the boat details folded, and no Welcome (this time or later).
  // Kept for the session: the boat (and this page) can reload once the launch has run.
  const [launched, setLaunched] = useState(() => sessionStorage.getItem("mbp_fish_launched") === "1");
  useEffect(() => {
    if (!loaded || !pendingLaunch()) return;
    if (crew || boats.current.model) {
      const own = boats.boats.find((b) => !b.crew && !b.model);
      if (own) { boats.select(own.key); return; }
      clearLaunch(); setDialog({ type: "fish" }); return;
    }
    clearLaunch();
    sessionStorage.setItem("mbp_fish_launched", "1");
    setLaunched(true);
    sessionStorage.setItem("mbp_welcome_checked", "1");
    api.put("/welcome", { launch: "fish" }).catch(() => {});
    makeFishHome(true);
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  const addAreasNamed = (names) => {
    const ids = Object.fromEntries(names.map((n) => [n, newAreaItemId()]));
    mutate((s) => ({ ...s, areas: [...(s.areas || []), ...names.filter((n) => !(s.areas || []).some((a) => a.name.trim().toLowerCase() === n.trim().toLowerCase())).map((name) => ({ id: ids[name], name, items: [] }))] }));
    return ids;
  };
  const flagArea = (id, key) => mutate((s) => ({ ...s, areas: (s.areas || []).map((a) => (a.id === id ? { ...a, [key]: !a[key] } : a)) }));
  const kids = Math.min(boat.children || 0, (boat.pob || 1) - 1);
  const barList = registry.find((l) => l.kind === BARTENDER_KIND);
  const addProvisions = (names) => {
    if (!registry.some((l) => l.id === "provisions")) { toast.error("Bring back the Provisions list with Reset All... first"); return false; }
    if (!guard()) return false;
    const now = Date.now();
    mutate((s) => ({ ...s, data: { ...s.data, provisions: [...(s.data.provisions || []), ...names.map((n, k) => ({ id: now + k, label: n, checked: false }))] } }));
    toast.success(`${names.length} ${names.length === 1 ? "ingredient" : "ingredients"} added to Provisions`);
    return true;
  };
  const saveCocktails = (cocktails) => {
    const now = Date.now();
    const old = registry.find((l) => l.kind === BARTENDER_KIND);
    const id = old?.id || `custom_${now}`;
    mutate((s) => ({ ...s, registry: old ? s.registry : [...s.registry, { id, name: BARTENDER_NAME, isSystem: false, kind: BARTENDER_KIND }],
      data: { ...s.data, [id]: cocktailItems(cocktails, now) } }));
    setActiveId(id);
    setDialog(null);
    toast.success(`${BARTENDER_NAME} ${old ? "updated" : "created"} with ${cocktails.length} ${cocktails.length === 1 ? "cocktail" : "cocktails"}. Cheers!`);
  };
  const PET_KIT = "First Aid Kit - Pets";
  const makePetKit = async () => {
    if (!needPro("Pet First Aid Kit")) return false;
    if (!online) { toast.error("The Magic Mariner needs a signal to make the Pet First Aid Kit"); return false; }
    const existing = allLists.find((l) => l.name.toLowerCase() === PET_KIT.toLowerCase());
    if (existing && !window.confirm(`Replace the items in ${PET_KIT} with a new kit for your pets?`)) return false;
    try {
      const pets = (boat.pets || []).filter((p) => p.type?.trim() || p.name?.trim()).map(({ type, name, breed, weight }) => ({ type, name, breed, weight }));
      const { data } = await api.post("/ai/pet-kit", { pets, units: boat.units === "ft" ? "lb" : "kg", days: boat.trip_days || 0 }, { timeout: 120000 });
      if (!existing) return createList(PET_KIT, data.lines, true, data.description) === true;
      const now = Date.now();
      mutate((s) => ({ ...s, data: { ...s.data, [existing.id]: linesToItems(data.lines, true, now) } }));
      setActiveId(existing.id);
      toast.success(`${PET_KIT} updated for your pets`);
      return true;
    } catch (e) {
      toast.error(apiError(e, "The Magic Mariner couldn't make the Pet First Aid Kit right now. Please try again."));
      return false;
    }
  };
  const NO_CLONE = { myTodo: "My To Do List and Ship's Log cannot be cloned", shipsLog: "My To Do List and Ship's Log cannot be cloned",
    mayDay: "Mayday and Pan-Pan cannot be cloned", panPan: "Mayday and Pan-Pan cannot be cloned", boatInventory: "Boat Inventory cannot be cloned" };
  const askClone = () => {
    if (active.id === FAQ_ID) { toast.warning("FAQ is an admin list and cannot be cloned"); return; }
    if (NO_CLONE[active.id]) { toast.warning(NO_CLONE[active.id]); return; }
    if (needPro("Clone lists") && guard()) setDialog({ type: active.id === "crewPrep" ? "crewClone" : "clone", list: active });
  };
  const cloneSource = (source) => {
    if (source.isMedia) return { kind: source.kind, items: media[source.id].items.map(toOwnMedia) };
    if (source.id === TIPS_ID) return { kind: "tips", items: tips.map((t) => ({ id: t.id, label: t.label, checked: false })) };
    const own = state.data[source.id] || [];
    return { kind: source.kind, items: own.map((i) => (source.kind && source.kind !== "tips" ? { ...i, checked: false }
      : { id: i.id, label: i.label, checked: false, ...(i.indent ? { indent: true } : {}), ...(i.level ? { level: i.level } : {}) })) };
  };
  const listExists = (name) => allLists.some((l) => l.name.toLowerCase() === name.toLowerCase());
  // quiet: made in the background (an invite's own Crew Prep), so the list on screen and any open window stay put.
  const cloneMany = (source, names, quiet = false) => {
    const fresh = [...new Set(names)].filter((n) => !listExists(n));
    if (!fresh.length) return false;
    const { kind, items: copied } = cloneSource(source);
    const cat = org.byId[source.id]?.cat;
    const category = cat >= 0 ? listCats[cat].name : null;
    const stampNow = Date.now();
    const made = fresh.map((name, n) => ({ id: `custom_${stampNow}${n ? `_${n}` : ""}`, name, isSystem: false, ...(kind ? { kind } : {}), ...(category ? { category } : {}), ...(isTripList(source) ? { trip: true } : {}) }));
    mutate((s) => ({ ...s, registry: [...s.registry, ...made], data: { ...s.data, ...Object.fromEntries(made.map((l) => [l.id, copied.map((i) => ({ ...i }))])) } }));
    if (quiet) { toast.success(`${fresh.join(", ")} made for the crew`, { position: "top-center" }); return true; }
    setActiveId(made[made.length - 1].id);
    setDialog(null);
    toast.success(fresh.length === 1 ? `${fresh[0]} created from ${source.name}` : `${fresh.join(", ")} created from ${source.name}`);
    return true;
  };
  // Inviting a crew member gives them their own "Crew Prep - <name>" copy of Crew Prep.
  const onCrewInvited = useRef(null);
  onCrewInvited.current = ({ boat_id, name }) => {
    const source = allLists.find((l) => l.id === "crewPrep");
    if (crew || !source || !name?.trim() || boat_id !== boats.current?.boat_id) return;
    cloneMany(source, [`${source.name} - ${name.trim()}`], true);
  };
  useEffect(() => {
    const f = (e) => onCrewInvited.current?.(e.detail || {});
    window.addEventListener("mbp:crew-invited", f);
    return () => window.removeEventListener("mbp:crew-invited", f);
  }, []);
  const cloneList = (name) => {
    if (!name) return "Please enter a list name";
    if (listExists(name)) return `${name} already exists`;
    cloneMany(dialog.list, [name]);
    return true;
  };
  const askRename = () => {
    if (active.isShared) { toast.warning("Skipper's Tips, Sailing YouTube Channels, Sailing Movies and FAQ are admin lists and cannot be renamed"); return; }
    if (active.isInventory) { toast.warning("Boat Inventory cannot be renamed"); return; }
    if (needPro("Rename lists") && guard()) setDialog({ type: "rename", list: { ...active, description: listDescription } });
  };
  const addTopUp = (picks) => {
    if (!guard()) return;
    setItems((cur) => insertSuggestions(cur, picks, Date.now(), labelFor));
    setDialog(null);
    toast.success(`${picks.length} ${picks.length === 1 ? "item" : "items"} added to ${active.name}`);
  };
  const renameList = (name, description = "", move = null, bulk = null) => {
    const { id, name: old } = dialog.list;
    if (!name) return "Please enter a list name";
    if (allLists.some((l) => l.id !== id && l.name.toLowerCase() === name.toLowerCase())) return `${name} already exists`;
    if ((move || bulk) && !ready) return "Fill in your boat details at the top first, then you can move items.";
    const descChanged = description !== (dialog.list.description || "");
    if (name !== old || descChanged) {
      mutate((s) => ({ ...s, registry: s.registry.map((l) => (l.id === id ? { ...l, name, ...(descChanged ? { description: description.slice(0, DESCRIPTION_MAX) } : {}) } : l)) }));
      toast.success(name !== old ? `${old} renamed to ${name}` : `${name} description saved`);
    }
    if (move) {
      setItems((list) => list.map((i) => (move.ids.includes(i.id) ? { ...i, area: move.area } : i)));
      toast.success(`${move.ids.length} ${move.ids.length === 1 ? "item" : "items"} moved to ${areas.find((a) => a.id === move.area)?.name}`);
    }
    if (bulk) bulkMoveItems(bulk);
    setDialog(null);
    return true;
  };
  const takeMaster = () => {
    if (!guard()) return;
    mutate((s) => resetLists(s, [active.id], templates));
    setDialog(null);
    toast.success(`${active.name} now has the latest master items`);
  };
  const keepMineOnly = () => {
    mutate((s) => keepMine(s, active.id, templates));
    setDialog(null);
  };
  const mergeLatest = (merged, n) => {
    if (!guard()) return;
    mutate((s) => ({ ...keepMine(s, active.id, templates), data: { ...s.data, [active.id]: merged } }));
    setDialog(null);
    toast.success(n ? `${n} master ${n === 1 ? "change" : "changes"} merged into ${active.name}` : `Kept your ${active.name} as it is`);
  };
  const publishTemplate = async (id, list, note) => {
    const res = await publish(id, list, note);
    mutate((s) => ({ ...s, template_versions: { ...(s.template_versions || {}), [id]: res.updated_at } }));
    return res;
  };
  const openFaq = () => {
    setActiveId(FAQ_ID);
    setTimeout(() => document.querySelector('[data-testid="list-selector"]')?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const updateBoat = (key, value) => mutate((s) => ({ ...s, boat: { ...s.boat, [key]: value } }), { count: false });
  useTankGuess({ boat, mutate, on: loaded && online && !crew && premium && !boats.current.model });
  // The Magic Mariner layout pick (Zone Map Overviews) is saved on the boat details.
  useEffect(() => {
    const f = (e) => { if (!crew) Object.entries(e.detail).forEach(([k, v]) => updateBoat(k, v)); };
    window.addEventListener("mbp:set-boat-fields", f);
    return () => window.removeEventListener("mbp:set-boat-fields", f);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  // Remembers the shore email as it was before the skipper started deleting, so clearing it (in one go or by backspacing) can offer to remove that shore contact.
  const shoreFull = useRef({ boat: null, email: "" });
  const shoreNow = useRef("");
  // Welcome answers of "I am not interested" hide those features (sell, trip, find, fish, provision).
  const notFor = (topic) => (user.welcome_no || []).includes(topic);
  // Skippers (not invited crew) get Welcome at sign-in, on their own boat, until every section is done (or admin raises "Force Welcome screen visit").
  useEffect(() => {
    if (!online || !loaded) return;
    const go = sessionStorage.getItem("mbp_welcome_go");
    if (!go && sessionStorage.getItem("mbp_welcome_checked")) return;
    sessionStorage.setItem("mbp_welcome_checked", "1");
    sessionStorage.removeItem("mbp_welcome_go");
    // The server's boat list, not the cached one: on a new device the cache has no zone maps yet.
    Promise.all([api.get("/welcome"), api.get("/me/boats").catch(() => null)]).then(([{ data }, mineRes]) => {
      const b = state.boat || {};
      const mine = !crew && !boats.current.model;
      const fresh = data.first && mine && !(b.vessel || "").trim() && !(b.callsign || "").trim();
      const server = mineRes?.data?.boats?.find((x) => boatKey(x) === boats.current.key);
      // Existing skippers without a zone map and with boat details missing: the Zone Map Set Up Wizard at every sign-in until they have one.
      const setup = data.skipper && mine && !fresh && !!mineRes && !(server?.zone_maps || []).length && ["vessel", "make", "model", "year_built"].some((k) => !String(b[k] || "").trim());
      if (!data.auto || masterSkipper) { if (setup) setSetupOpen(true); return; }
      const own = boats.boats.find((b) => !b.crew && !b.model);
      if ((crew || boats.current.model) && own && !go) { sessionStorage.setItem("mbp_welcome_go", "1"); boats.select(own.key); return; }
      if (!crew && !boats.current.model && !data.home_set) { changeBoatField("home_list", "welcome"); api.put("/welcome", { home_set: true }).catch(() => {}); }
      if (fresh) { setFirstPrompt(true); return; }
      startWelcome();
      if (setup) setSetupOpen(true);
    }).catch(() => {});
  }, [online, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  // Brand new skipper: Vessel, Callsign and phone first, then Welcome.
  const [firstPrompt, setFirstPrompt] = useState(false);
  const startWelcome = () => { setActiveId("welcome"); api.post("/welcome/visited").catch(() => {}); };
  const [welcomeRun, setWelcomeRun] = useState(0);
  // Help > Welcome: open it where they left off, or clear the answers and go through it step by step again.
  const welcomeMenu = {
    open: () => { setActiveId("welcome"); window.scrollTo({ top: 0, behavior: "smooth" }); },
    restart: () => setRestartAsk(true),
    tour: crew ? undefined : () => (boats.current.model ? setTourModelAsk(true) : runTour()),
  };
  const [restartAsk, setRestartAsk] = useState(false);
  // Help > Boat Inventory Tour: the tour needs the sample Cutlery Drawer image, so the drawer's own photo goes first (its items stay).
  const [tourAsk, setTourAsk] = useState(false);
  const runTour = () => (ownCutleryPhoto(areas) ? setTourAsk(true) : makeHome("boatInventory", true, true));
  // On the Model Vessel: the tour is for scanning their own boat, so offer to switch first (the page reloads for that boat, then the tour starts).
  const [tourModelAsk, setTourModelAsk] = useState(false);
  const ownBoat = boats.boats.find((b) => !b.model && !b.crew);
  const tourOnOwnBoat = () => { setTourModelAsk(false); sessionStorage.setItem(TOUR_SWITCH, ownBoat.key); boats.select(ownBoat.key); };
  useEffect(() => {
    if (!loaded || sessionStorage.getItem(TOUR_SWITCH) !== boats.current.key) return;
    sessionStorage.removeItem(TOUR_SWITCH);
    setTimeout(runTour, 300);
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  // The tour's last step (Done on the Galley batch review): a closing note under the list picker until its Done is pressed.
  const tourDoneKey = `mbp_tour_done:${user.user_id}`;
  const [tourDone, setTourDone] = useState(() => localStorage.getItem(tourDoneKey) === "1");
  const finishTour = (on) => {
    if (on) localStorage.setItem(tourDoneKey, "1"); else localStorage.removeItem(tourDoneKey);
    setTourDone(on);
    if (on) setTimeout(() => document.querySelector('[data-testid="inventory-tour-done"]')?.scrollIntoView({ behavior: "smooth", block: "center" }), 400);
  };
  const dropCutleryPhoto = () => {
    mutate((s) => ({ ...s, areas: (s.areas || []).map((a) => (!a.parent_id && /^cutlery drawer$/i.test(String(a.name || "").trim()) ? withPhotos(a, areaPhotos(a).filter((p) => p.sample)) : a)) }));
    setTourAsk(false);
    makeHome("boatInventory", true, true);
  };
  // Welcome's "Make Home, and Open Boat Inventory" (and the Help tour): straight there, set up first if needed.
  function makeHome(id, open = false, tour = false) {
    changeBoatField("home_list", id); toast.success("Home list changed");
    if (open) pickList(id);
    const setup = id === "boatInventory" && !boats.current.model && !identityFull(boat);
    // With the Cutlery Drawer example: the Galley tour starts once Set Up is done (or straight away).
    setTourAfterSetup(tour && setup);
    if (setup) setSetupOpen(true);
    else if (tour) setTimeout(startGalleyTour, 500);
    else if (!open) setGoList({ id, name: allLists.find((l) => l.id === id)?.name || "that list" });
  }
  const restartWelcome = () => api.post("/welcome/restart").then(() => {
    setRestartAsk(false);
    if (!crew && !boats.current.model) changeBoatField("home_list", "welcome");
    setWelcomeRun((n) => n + 1); setActiveId("welcome"); window.scrollTo({ top: 0, behavior: "smooth" });
  }).catch(() => toast.error("Couldn't restart Welcome: check your signal"));
  const firstDone = (vals) => {
    Object.entries(vals).forEach(([k, v]) => changeBoatField(k, v));
    setFirstPrompt(false);
    startWelcome();
  };
  const changeBoatField = (key, value) => {
    if (key === "shore_email") {
      const id = boats.current.boat_id;
      if (shoreFull.current.boat !== id) shoreFull.current = { boat: id, email: boat.shore_email || "" };
      const prev = boat.shore_email || "";
      shoreNow.current = value;
      if (value.trim() && !(prev.startsWith(value) && value.length < prev.length)) shoreFull.current.email = value;
      else if (!value.trim() && shoreFull.current.email.trim() && !crew && online) {
        offerShoreRemoval(id, shoreFull.current.email, () => !shoreNow.current.trim());
        shoreFull.current.email = "";
      }
    }
    updateBoat(key, value);
  };
  const patchWeather = (patch) => mutate((s) => ({ ...s, boat: { ...s.boat, weather: { ...(s.boat.weather || {}), ...patch } } }), { count: false });
  // A Trip Planning copy keeps its own start, destination and timings in boat.trips.
  const patchTrip = (id, fn) => mutate((s) => { const all = s.boat.trips || {}; return { ...s, boat: { ...s.boat, trips: { ...all, [id]: fn(all[id] || {}) } } }; }, { count: false });
  const tripChange = (id) => (id === DEFAULT_TRIP ? updateBoat : (k, v) => patchTrip(id, (t) => ({ ...t, [k]: v })));
  const tripWeather = (id) => (id === DEFAULT_TRIP ? patchWeather : (p) => patchTrip(id, (t) => ({ ...t, weather: { ...(t.weather || {}), ...p } })));
  const logDecision = () => {
    const entry = departureDecision(boat);
    mutate((s) => ({ ...s, data: { ...s.data, shipsLog: [...(s.data.shipsLog || []), entry] },
      boat: { ...s.boat, weather: { ...(s.boat.weather || {}), photos: (s.boat.weather?.photos || []).map((p) => ({ ...p, logged: true })) } } }));
    setDialog(null);
    toast.success("Departure decision logged in the Ship's Log");
  };
  const engineType = [...(state.engine_log || [])].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).find((e) => e.engine_type)?.engine_type || "";
  const logDeparture = (text, kind) => {
    const id = Date.now();
    const label = `${allDone.head(kind)} - ${text}`;
    mutate((s) => ({ ...s, data: { ...s.data, shipsLog: [...(s.data.shipsLog || []), { id, label: label.slice(0, 2000), checked: false }] } }));
    toast.success(`${kind} status copied to the Ship's Log`);
    return id;
  };
  const itemPhotos = {
    boatId: boats.current.boat_id, owner: crew ? boats.current.owner_id : "", listId: active.id, canEdit: !crew, online,
    onPatch: (id, patch) => mutate((s) => ({ ...s, data: { ...s.data, [active.id]: (s.data[active.id] || []).map((i) => (i.id === id ? { ...i, ...patch } : i)) } })),
  };
  const logTank = (text) => {
    if (!guard()) return false;
    mutate((s) => ({ ...s, data: { ...s.data, shipsLog: [...(s.data.shipsLog || []), { id: Date.now(), label: text.slice(0, 2000), checked: false }] } }));
    toast.success("Logged in the Ship's Log");
    return true;
  };
  const relogDeparture = (id, text, kind) => {
    const label = `${allDone.head(kind)} - ${text}`;
    mutate((s) => ({ ...s, data: { ...s.data, shipsLog: (s.data.shipsLog || []).map((i) => (i.id === id ? { ...i, label: label.slice(0, 2000) } : i)) } }));
    toast.success(`Ship's Log ${kind.toLowerCase()} entry updated`);
  };
  const unlogDeparture = (id) => mutate((s) => ({ ...s, data: { ...s.data, shipsLog: (s.data.shipsLog || []).filter((i) => i.id !== id) } }));
  const mail = useEmailSender({ savedEmail: boat.log_email, saveEmail: (v) => updateBoat("log_email", v), emailLog, localDate: VERBOSE_DATE, position: gps.text });
  const emailPrompt = (
    <TextDialog open={!!mail.prompt} title="Where should we send it?" description="Enter the email address for your PDFs. It's saved next to Skipper for next time."
      inputType="email" placeholder="you@email.com" confirmLabel="Send" testId="email-prompt" initial={mail.prompt?.initial || ""}
      onConfirm={mail.confirmEmail} onClose={mail.closePrompt} />
  );

  const logOn = active.id === "shipsLog" && !areaFilter;
  const logFolders = useLogFolders({ items: shown, setItems, guard, crew, onEdit: (item) => { if (guard()) setDialog({ type: "edit", item }); } });
  if (printMode) {
    const lists = printMode === "current" ? [active] : registry;
    const title = printMode === "current" ? active.name : "Vessel Manifest Master Logs";
    const ids = lists.map((l) => l.id);
    return (
      <>
        <PrintView lists={lists} data={((d) => ({ ...d, provisions: withProvShoppers(d.provisions || [], provWho) }))(withInheritedDue(data, registry))} labelFor={labelFor} boat={boat} verboseDate={VERBOSE_DATE} title={title} onBack={() => setPrintMode(null)}
          onEmail={ownerOnly(() => needPro("Email PDF") && mail.requestSend(ids, title))} online={online} sending={mail.sending}
          emailed={mail.sentKey === ids.join(",")} locked={!premium} />
      {emailPrompt}
      </>
    );
  }

  const helpNamed = (n) => helpPanels.find((p) => p.name.toLowerCase().replace(/\s+/g, " ").trim() === n)?.items;
  const fishProps = { online, gps, imperial: boat.units === "ft", helpItems: helpNamed("admin - help panel - magic fish whisperer"), onLogged: logCatch,
    logParams: { boat_id: boats.current.boat_id, owner_id: crew ? boats.current.owner_id : null },
    plans: !crew || galley ? { lists: planTargets, onAdd: (t, m) => addMealToPlan(t, m, true), onOpen: (id) => { setDialog(null); setActiveId(id); } } : undefined,
    onMakeHome: crew || (fishList && homeList.id === fishList.id) ? undefined : makeFishHome };
  const weights = weighUp({ boat, registry, data: state.data, defs: maintDefs, areas, engineType, crewWeights: (onBoard?.people || []).map((p) => p.weight_kg) });
  // Leaving Dock's "Trip Planning" bubble goes to the trip underway, else the trip picked for leaving, else the main Trip Planning.
  const hopTrip = boat.underway?.trip_id || boat.route_trip || DEFAULT_TRIP;
  // The Trip Shopping List and every meal plan get a "Provisions" return bubble.
  const hopKey = CREW_ROLES.test(active.name.trim()) ? "crewRoles" : crewPrepName(active.name) ? "crewPrepClone"
    : active.kind === MPA_KIND || mealLists.some((l) => l.id === active.id) ? "mealHop" : active.id;
  // Crew members' own Crew Prep lists, as bubbles on Crew Prep: light red, green once they've ticked everything.
  const prepClones = active.id === "crewPrep" ? allLists.filter((l) => crewPrepName(l.name)) : [];
  // A list's checks (Select All .. Ask The Magic Mariner); on Trip Planning they sit below Archived Trips.
  // Hop bubbles (Trip Planning, Route...); on Crew Roles they sit under the list instead of above it.
  const transitNow = allDone.transitLeg();
  // A Transit leg under way: "LOG PASSING TRANSIT 2" on Arriving at Destination, a "Passing Mana Island" button on the other trip lists.
  const TRIP_HOPS = new Set(["leavingDock", "arrivingDest", "returningDock"]);
  const passingBtn = !crew && !!transitNow && active.id !== "arrivingDest" && (TRIP_HOPS.has(active.id) || isTripList(active));
  // Set Up Wizard: the placed zones get their usual cupboards (Galley: Fridge, Freezer...) in Boat Inventory.
  const setupZoneDefaults = (swatches) => {
    const { count } = withZoneDefaults(swatches, areas, areaZones(boats.current, areas));
    if (count) mutate((s) => ({ ...s, areas: withZoneDefaults(swatches, s.areas || [], areaZones(boats.current, s.areas || [])).areas }));
    return count;
  };
  // Until the guide's Quick Draft Plan is done, Trip Planning shows only the bubbles, START and DESTINATION.
  const guideEarly = !!guide && active.id === DEFAULT_TRIP && !reached(guide.stage, "filled");
  // Days to go only matter before leaving: shown on Trip Planning and Leaving Dock, gone once the trip has departed.
  const departed = (id) => {
    const plan = new Date(tripBoat(boat, id).weather?.depart_at || "").getTime();
    if (boat.underway?.trip_id === id) return true;
    const legs = boat.legs?.[id] || [];
    const last = legs[legs.length - 1];
    // Departure set for after the last arrival: a fresh departure, not the trip already sailed.
    if (last?.arrived_at && plan > new Date(last.arrived_at).getTime()) return false;
    return legs.some((l) => l.at && new Date(l.at).getTime() >= plan - 86400000); // left no more than a day before the plan
  };
  const daysFor = (id) => (departed(id) ? undefined : tripBoat(boat, id).weather?.depart_at);
  // The planned leg under way, or else the first one not yet sailed (for the Arrived card when nothing is underway).
  const arrivedLegs = (id) => (boat.legs?.[id] || []).filter((l) => l.arrived_at);
  const legNow = (id) => {
    const t = tripBoat(boat, id);
    const plan = [firstLeg((t.route_start || "").trim(), (t.route_dest || "").trim(), t.weather || {}), ...(t.weather?.legs || [])];
    return plan[departed(id) ? arrivedLegs(id).length : 0];
  };
  const nextDeparture = (id) => nextDepartureLine(legNow(id));
  // Next steps, for every boat: where the leg under way arrives, what follows an arrival, and archiving once the trip has ended.
  const uwId = boat.underway?.trip_id || "";
  const uwType = uwId ? arriveType(legNow(uwId)?.arrive_type) : null;
  const toDock = uwType?.key === "dock";
  const goNext = () => setActiveId(toDock ? "returningDock" : "arrivingDest");
  // Leaving Dock names the coming arrival's type: "Next step - Arriving at Destination (Transit)".
  const leaveStep = uwId ? { label: `Next step - ${toDock || !SHORT[uwType?.key] ? nextStepName(uwType?.key, false) : `Arriving at Destination (${SHORT[uwType.key]})`}`, onClick: goNext } : null;
  const departLive = !!uwId && pickTrip(routeTrips(state.registry, boat), boat.route_trip, boat.route_trip_day)?.id === uwId;
  const underwayNext = uwId && active.id !== (toDock ? "returningDock" : "arrivingDest") ? { label: `Next: ${nextStepName(uwType?.key, false)}`, onClick: goNext } : null;
  const plannedArrival = ["berth", "anchor", "mooring"].includes(uwType?.key) ? uwType.key : "";
  const ended = !uwId && boat.trip_ended && allLists.some((l) => l.id === boat.trip_ended) ? boat.trip_ended : "";
  const stopNext = !uwId && !ended && arrivedLegs(hopTrip).length ? legNow(hopTrip) : null;
  const stopHint = stopNext ? (arriveType(stopNext.arrive_type)?.key === "dock" ? "Next step: Go over Leaving checks, and click 'New departure...' to return to dock" : "Click New departure for your next leg") : "";
  const leftBy = arrivedLegs(hopTrip).at(-1)?.arrival || "";
  const archiveStep = ended && <NextStep prefix="Next steps:" label="Archive Trip, crew debriefing, review ship's log" testId="archive-next-step" onClick={() => { setArchiveGo(true); setArchivedId(""); pickList(ended); }} />;
  // Meal Plans holding a Fish Whisperer meal (and Tonight's meal plan) hop back to Fishing; the Whisperer list hops to Tonight's meal plan.
  const fishMeals = TONIGHT_RE.test(active.name) || items.some((i) => i.fish);
  const tonightPlan = planTargets.find((l) => TONIGHT_RE.test(l.name));
  const fishHop = active.kind === FISH_KIND && tonightPlan && (
    <div className="flex flex-wrap items-center gap-2" data-testid="fish-hop">
      <HopBubble icon={UtensilsCrossed} label={tonightPlan.name} onClick={() => setActiveId(tonightPlan.id)} testId="fish-hop-tonight" />
    </div>
  );
  const hopRow = !crew && HOPS[hopKey] && (
        <div className={`flex flex-wrap gap-2 ${active.id === "provisions" ? "items-start" : "items-center"}`} data-testid={`${active.id}-hop`}>
          {HOPS[hopKey].map((id) => (id === "trip" ? hopTrip : id)).filter((id) => allLists.some((l) => l.id === id)).map((id) => (
            <HopBubble key={id} icon={HOP_ICON[id] || Route} label={HOP_ICON[id] ? HOP_LABEL[id] || allLists.find((l) => l.id === id).name : "Trip Planning"} tone={HOP_TONE[id]} onClick={() => setActiveId(id)}
              departAt={HOP_ICON[id] || active.id !== "leavingDock" || ended ? undefined : daysFor(id)} testId={`${active.id}-hop-${HOP_ICON[id] ? id : "route"}`} />
          ))}
          {hopKey === "mealHop" && fishMeals && <HopBubble icon={Fish} label="Fishing" onClick={() => (fishList ? setActiveId(fishList.id) : openFish())} testId={`${active.id}-hop-fishing`} />}
          {active.id === "provisions" && <TripMealBubbles plan={tripPlan} onPick={() => guard() && setDialog({ type: "tripMeal" })} onShop={openTripShop} onOpenPlan={() => tripPlan && setActiveId(tripPlan.id)} />}
          {!CREW_HOPS.includes(hopKey) && allLists.some((l) => l.id === hopTrip) && (
            <RouteBubble testId={`${active.id}-hop-view`} start={(tripBoat(boat, hopTrip).route_start || "").trim()} dest={(tripBoat(boat, hopTrip).route_dest || "").trim()}
              weather={tripBoat(boat, hopTrip).weather || {}} name={allLists.find((l) => l.id === hopTrip)?.name} onChange={tripWeather(hopTrip)} done={boat.legs?.[hopTrip]} shared={sharedBoat} />
          )}
        </div>
      );
  // The Ship's Log has its Add box under its help, with no ordering icons and always a prompt on delete; every other list has it at the bottom.
  const log = active.id === "shipsLog";
  const addForm = planIds.includes(active.id) ? (
    <MealAddForm key={`add-${active.id}`} onAdd={addMealLine} pick={mealPick?.list === active.id ? mealPick : null} ordering={ordering} onOrderingChange={setOrdering} promptDelete={promptDelete} onPromptDeleteChange={setPromptDelete}
      hideArea={hideArea} onHideAreaChange={user.show_hide_area && premium && (tagging || filterAreas.length > 0) ? (v) => { setHideArea(v); if (v) setAreaFilter(""); } : undefined} />
  ) : (
    <AddItemForm key={`add-${active.id}`} onAdd={addItem} ordering={ordering} onOrderingChange={log ? undefined : setOrdering} promptDelete={promptDelete} onPromptDeleteChange={setPromptDelete}
      hideArea={hideArea} onHideAreaChange={user.show_hide_area && premium && (tagging || filterAreas.length > 0) ? (v) => { setHideArea(v); if (v) setAreaFilter(""); } : undefined}
      placeholder={{ shipsLog: "e.g. Stopped for an hour to observe dolphins", myTodo: "Note a little issue to fix..." }[active.id] || (active.kind === "tips" ? "Add a Skipper's Tip..." : `My own ${active.name} task name...`)} />
  );

  const checks = (
    <>
      {crewPrepName(active.name) && <CrewPrepProgress name={crewPrepName(active.name)} items={items} />}
      {active.id === TRANSFER_LIST_ID && !crew && <TransferPanel boat={boats.current} vessel={boat.vessel} items={items} online={online} pending={pending} onExportAll={() => exportLists(false)} onSold={soldBoat} />}
      {premium && (tagging || filterAreas.length > 0) && !((hideArea || !user.show_hide_area) && !crew) && (
        <AreaFilter areas={tagging ? areas : filterAreas} value={areaFilter} onChange={setAreaFilter} />
      )}
      {!areaFilter && (
        <div className="flex flex-wrap items-center justify-end gap-2" data-testid="list-top-tools">
          {!crew && quick && active.id === QUICK_LIST_ID && (
            <button type="button" className="btn-ghost h-10 gap-1.5 px-3 text-sm" onClick={openQuickShoppers} data-testid="quick-assign-shoppers-btn">
              <ShoppingBasket className="h-4 w-4 shrink-0" /> Quick Assign Shoppers
            </button>
          )}
          {canEditList && active.id === "provisions" && (
            <button type="button" className="btn-ghost h-10 gap-1.5 px-3 text-sm" onClick={openShoppers} data-testid="assign-shoppers-btn">
              <ShoppingBasket className="h-4 w-4 shrink-0" /> Assign shoppers
            </button>
          )}
          {showMpa && mpaOn && (
            <button type="button" className="btn-solid h-10 gap-1.5 px-3 text-sm" onClick={openMpa} title="Magic Provisioning Assistant" data-testid="mpa-open-top-btn">
              <Sparkles className="h-4 w-4 shrink-0" /> Magic Provisioning Assistant
            </button>
          )}
          <FoldAllButton items={items} folded={folded} onFoldAll={setFoldAll} />
        </div>
      )}
      {showMpa && <DietBanner />}
      {mealLists.some((l) => l.id === active.id) && <CooksRota lists={mealLists} data={state.data} me={crew ? boats.current.my_name || "" : ""} />}
      {canEditList && user.show_magic_meal_plan && mealLists.some((l) => l.id === active.id) && (
        <button type="button" className="btn-solid h-12 justify-center gap-2" onClick={openMpa} data-testid="meal-plan-shopping-btn">
          <ShoppingCart className="h-5 w-5 shrink-0" /> Make shopping list
        </button>
      )}
      {canEditList && active.id === "shipsLog" && addForm}
      {logOn && !crew && <ShipsLogPanel paperScan={user.show_magic_paper_logs !== false} items={items} setItems={setItems} labelFor={labelFor} boat={boat} boatId={boats.current.boat_id} guard={guard} online={online} needPro={needPro}
        help={helpNamed("admin - help panel - ships log passage folders")} folders={logFolders} />}
      {active.id === "shipsLog" && shown.length > 0 && (
        <ExpandAllButton anyOpen={logOpen.length > 0} onAll={(on) => setLogOpen(on ? (logOn ? logFolders.visible : shown).filter((i) => !i.folder).map((i) => i.id) : [])} />
      )}
      {listSearch && items.length > 0 && <ListSearch value={listQuery} onChange={setListQuery} shown={shown.length} total={shownByArea.length} placeholder={`Search ${active.name}`} testId="checklist-search" />}
      {(areaFilter || listQ) && shown.length === 0 ? <p className="rounded-lg border-[1.5px] border-[var(--line)] bg-white p-4 text-sm text-[var(--muted)]" data-testid="area-filter-empty">{listQ ? "No items match your search." : "No items in this area."}</p> : (
      <Checklist items={logOn ? logFolders.visible : active.id === "provisions" ? withProvShoppers(shown, provWho) : shown} depthOf={logOn ? logFolders.depthOf : undefined} folderRow={logOn ? logFolders.folderRow : undefined} labelFor={labelFor} logPhotoUrl={active.id === "shipsLog" ? weatherUrl(boats.current.boat_id, crew ? boats.current.owner_id : null) : undefined} emergency={EMERGENCY[active.id]} tickOnly={!canEditList} photos={ITEM_PHOTO_LISTS.includes(active.id) ? itemPhotos : null} areaOf={premium ? areaName : undefined} picks={CREW_ROLES.test(active.name.trim())}
        onToggle={tapItem} onTickAll={crew || active.id === "shipsLog" || EMERGENCY[active.id] || /crew roles/i.test(active.name) ? undefined : tickAll} onDelete={askRemove} onEdit={(item) => { if (guard()) { setEditArea(item.area && areaName(item) ? item.area : ""); setEditMeal(null); setEditCook(null); if (isMealHead(items, item.id)) loadCooks(); setEditBriefing(fillDetails(item.briefing || "", boat)); setEditEventAt(active.id === "shipsLog" && loggedAt(item) ? toLocalInput(eventAt(item)) : ""); setDialog({ type: "edit", item }); } }} onDeleteList={keepList ? undefined : askDeleteList}
        ordering={ordering && !areaFilter && !listQ && active.id !== "shipsLog"} outline={!areaFilter && !listQ} onFlag={flag} onMove={move} onPlace={place} onPlacePath={placePath} onIndent={indent} folded={folded} onFold={setFold}
        invite={!crew && quick && active.id === QUICK_LIST_ID ? (i) => (notCrew(i) ? () => inviteShopper(i.shopper) : undefined) : undefined}
        mine={active.id === QUICK_LIST_ID && quick && myShopName ? (i) => sameShopper(i.shopper, myShopName) : active.id === "provisions" && myShopName ? (i) => sameShopper(i.shopper, myShopName) : active.id === tripShop?.id && myShopName ? (i) => myAisleIds.has(i.id) : undefined}
        onMealPick={mealPlanOn() ? pickMeal : undefined}
        clamp={active.id === "shipsLog" ? { open: logOpen, toggle: (id) => setLogOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id])) } : null} logTime={active.id === "shipsLog" ? logWhen : undefined} />)}
      {!crew && ordering && areaFilter && <p className="text-sm font-semibold text-[var(--muted)]" data-testid="ordering-filter-note">Clear the area filter to reorder items.</p>}
      {active.id === "provisions" && tripShop && !areaFilter && !listQ && <MealPlanExtras rows={shopRows} onOpen={() => pickList(tripShop.id)} />}
      {backToInvite && CREW_ROLES.test(active.name.trim()) && (
        <BackToInviteBar onBack={() => { setBackToInvite(false); window.dispatchEvent(new Event("mbp:open-invite")); }}
          onDismiss={() => { setBackToInvite(false); sessionStorage.removeItem(INVITE_DRAFT); }} />
      )}
      {canEditList && active.id !== "shipsLog" && addForm}
      {!crew && premium && user.show_topup && !NO_TOPUP.includes(active.id) && <TopUpButton online={online} onClick={() => guard() && setDialog({ type: "topup" })} />}
    </>
  );

  return (
    <WeightsContext.Provider value={weights}>
    <CrewDietContext.Provider value={diet}>
    {boats.current.model && !crew && <TrainingMode key={boats.current.model_copy || ""} uid={user.user_id} online={online} copy={boats.current.model_copy || ""} admin={user.is_admin} paused={!!guide || !!tg.go} />}
    <ModelWalkthroughConfirm open={!!modelAsk} title={modelAsk?.title} from={boats.current.vessel} onConfirm={switchToModel} onClose={() => setModelAsk(null)} />
    <main className="relative mx-auto flex max-w-xl flex-col gap-4 px-4 pb-16 pt-5" data-testid="boat-prep-app">
      {!user.is_admin && <BoatWatermark boat={boats.current} />}
      <Header welcome={masterSkipper ? { open: notForMaster, restart: notForMaster, tour: notForMaster } : welcomeMenu} listTools={active.id === "welcome" ? undefined : { reset: () => reset("bottom"), exportCurrent: () => exportLists(true, "bottom"), exportAll: () => exportLists(false, "bottom"), excel: () => setDialog({ type: "excel" }), locked: !premium }} helpPanels={helpPanels} onModelWalkthrough={masterSkipper ? notForMaster : boats.boats.some((b) => !b.crew) ? startWalkthrough : undefined} wizards={modelBoat ? [...wizards, { ...TRIP_GUIDE, done: tg.stage === "done" }] : wizards} gps={gps} broadcast={broadcast} broadcastSent={tr?.last} online={online} pending={pending} onGoOffline={goOffline} onGoOnline={goOnline} tripDate={tripDate} onDateChange={setTripDate} onOpenFaq={openFaq} onBartender={crew || notFor("provision") ? undefined : openBartender} onFish={openFish}
        onShopScan={!crew || crewPro ? () => openStores("shopScan") : undefined} onSyncStores={syncOn && (!crew || crewPro) ? () => openStores("syncStores") : undefined}
        onBuilder={crew ? undefined : () => guard() && setDialog({ type: "builder" })}
        onImport={crew ? undefined : () => guard() && setDialog({ type: "import" })}
        onTransfer={crew || boats.current.model || boats.current.charter || notFor("sell") ? undefined : startTransfer} onRequestTransfer={notFor("sell") ? undefined : () => setDialog({ type: "requestTransfer" })}
        onMayday={() => openDistress("mayDay")} onPanPan={() => openDistress("panPan")} distressReady={radioReady} onDistressSetup={crew || boats.current.model ? undefined : () => setMaydaySetup(true)} />
      <SyncBanner online={online} pending={pending} />
      <InstallPrompt />
      <ShoreAlertBar sa={shoreAlert} />
      {shopBar && <ShoppingAheadBar />}
      <AshorePrompt boat={boats.current} tracking={shoreTrack.tracking} stopAt={shoreTrack.stopAt} online={online} />
      <BoatSwitcher boats={boats} state={state} premium={premium} online={online} onUpgrade={() => askUpgrade("More than one boat")} onInviteUpgrade={() => askUpgrade("Crew sharing")}
        onSaveBriefing={crew ? undefined : saveRoleBriefing} knownRole={(r) => hasRole(state, r)} onAddAreas={addAreasNamed} onShoreEmail={crew ? undefined : (v) => updateBoat("shore_email", v)}
        onSingleHand={crew ? undefined : (id, v) => tripWeather(id)({ single_hand: v })}
        onQuick={crew ? undefined : setQuickTrips} onQuickName={(v) => updateBoat("quick_trip_name", v)} />
      <CharterBanner entry={boats.current} online={online} onTerms={() => setCharterTerms((n) => n + 1)} onEnded={() => boats.refresh()} />
      {boats.current.charter && !boats.current.charter.returned_at && <CharterTermsDialog key={boats.current.key} boat={boats.current} areas={areas} online={online} forceOpen={charterTerms} />}
      {crew ? <><CrewBanner boat={boat} owner={boats.current.owner_name} /><CrewAgreement boat={boats.current} vessel={boat.vessel || "this boat"} areas={areas} online={online} />
        <div className="flex items-center gap-2"><CrewOrganiseButton onClick={() => setDialog({ type: "organise" })} /><SpeakButton plan={speakPlan} onConfirm={speakDo} className="btn-ghost h-auto min-h-11 gap-2 px-3 py-2 text-[13px] font-bold" testId="crew-speak" /></div><VoyageCard boat={boats.current} online={online} /><GoDecisionCard boat={boats.current} online={online} />{!mealLists.some((l) => l.id === active.id) && <CooksRota lists={mealLists} data={state.data} me={boats.current.my_name || ""} />}</>
        : <BoatDetails key={boatId} collapsed={launched} boat={boat} photo={crew ? null : <PhotoPicker boat={boats.current} online={online} onChanged={(v) => boats.patch(boats.current.key, { photo_v: v })} />} tone={boats.current.model ? boatTone(boats.current) : undefined} onChange={changeBoatField} speak={{ plan: speakPlan, onConfirm: speakDo }} onOrganise={() => setDialog({ type: "organise" })} onHome={() => pickList(homeList.id)} homeName={homeList.name} onTrip={notFor("trip") ? undefined : () => pickList(hopTrip)} onSearch={notFor("find") ? undefined : () => setDialog({ type: "invSearch" })} findHint={findSample.length && dialog?.type !== "invSearch" ? `Click the Find icon to search Boat Inventory for an item you scanned, like ${findSample[0]} for example` : ""} onFish={notFor("fish") || !user.show_fish_icon ? undefined : openFish} onBartender={crew || notFor("provision") || !user.show_bar_icon ? undefined : openBartender} admin={user.is_admin} onMakeKit={makePetKit}
            onMaintSetup={crew ? undefined : () => setTimeout(() => setDialog({ type: "maint", auto: false }), 250)} maintDone={haveMaint.length === MAINT_LISTS.length}
            zone={crew ? undefined : { count: (boats.current.zone_maps || []).length, premium, onUpgrade: () => needPro("Zone maps"),
              hasMap: (boats.current.zone_maps || []).some((m) => m.kind === "overview"), cupboards: Object.keys(areaZones(boats.current, areas)).length > 0, onSetup: () => setSetupOpen(true) }} />}
      {/* Underway: the trip and, for the skipper, the one-tap ARRIVED, right under VESSEL. */}
      {boat.underway?.trip_id && (crew ? <UnderwayBubble underway={boat.underway} big testId="trip-underway-bubble" next={underwayNext} />
        : <ArrivedCard underway={boat.underway} arrival={legNow(uwId)} next={nextDeparture(hopTrip)} big label={transitNow ? `Log passing transit ${transitNow.n + 1}` : active.id === "returningDock" || toDock ? undefined : "Arrived, all arrival checks done"} testId="vessel-arrived"
            step={underwayNext} noArrive={(active.id === "arrivingDest" && toDock) || passingBtn} planned={active.id === (toDock ? "returningDock" : "arrivingDest")}
            onArrive={() => {
              if (!doneGuard()) return;
              if (transitNow) { allDone.openTransit(); return; }
              // Heading back to the dock (or on Returning to Dock) this ends the trip there; otherwise it's an arrival at the next destination.
              const id = active.id === "returningDock" || toDock ? "returningDock" : "arrivingDest";
              setActiveId(id); allDone.openArrive(id, allLists.find((l) => l.id === id)?.name || (id === "returningDock" ? "Returning to Dock" : "Arriving at Destination"));
            }} />)}
      {barList && user.show_sundowners && <SundownerCard items={state.data[barList.id] || []} vessel={boat.vessel} gps={gps} kids={kids} onOpen={() => pickList(barList.id)} />}
      <ChecklistPeek peek={peek} list={peek ? state.data[peek.id] || [] : []} onToggle={peekToggle} onClose={() => setPeek(null)} />
      {/* Reset and Export live at the bottom; the "still loading" warning stays up here where the skipper is. */}
      <ValidationBar show={warn === "top" && !ready} testId="top-validation-bar" />
      <ListSelector sections={dropdownSections(org, INVENTORY_LIST.id, masterSkipper ? [...hiddenLists, "welcome"] : hiddenLists, active.id)} activeColours={org.byId[active.id]?.colours} activeId={active.id} onChange={setActiveId} onCreate={openCreate} onClone={ownerOnly(askClone)} onRename={ownerOnly(askRename)} homeId={homeList.id} onSetHome={crew ? undefined : setHome} updatedIds={updatedIds} />
      {tourDone && active.id === INVENTORY_LIST.id && !crew && (
        <div className={`${GUIDE_BOX} flex flex-col gap-3`} data-testid="inventory-tour-done">
          <p>That completes the Boat Inventory tour!</p>
          <p>You are now ready to scan the rest of your boat, and be able to find anything on it!</p>
          <div>
            <p>Remember when scanning boxes, folders and other containers to</p>
            <ul className="list-disc pl-5">
              <li>lay everything out</li>
              <li>after seeing results, make minor corrections to make things easier to find<br />(like adding a manufacturer&apos;s name)</li>
              <li>they can be safely put away in the cupboard or locker<br />(knowing that you&apos;ll be able to find anything in the future)</li>
            </ul>
          </div>
          <p>Click Done below.</p>
          <button type="button" className="btn-solid h-10 self-start px-6" onClick={() => finishTour(false)} data-testid="inventory-tour-done-btn">Done</button>
        </div>
      )}
      {EMERGENCY[active.id] && !distressDone[active.id] && (shoreAlert.canRaise(active.id) || distress.canSend(active.id) || distressSms.canSend(active.id)) && (
        <DistressConfirm kind={active.id} onIgnore={() => setDistressDone((d) => ({ ...d, [active.id]: true }))}
          onConfirm={() => { shoreAlert.raise(active.id); distress.opened(active.id); distressSms.opened(active.id); setDistressDone((d) => ({ ...d, [active.id]: true })); }} />
      )}
      {(!premium || (user.launch_free && !user.has_subscription && !user.is_admin)) && !crew && !EMERGENCY[active.id] && <First5000Banner variant="app" launchFree={!!user.launch_free} onUpgrade={() => askUpgrade("FIRST5000 launch offer")} />}
      {EMERGENCY[active.id] && <DistressEmailBar online={online} status={distress.state[active.id]} sms={distressSms.state[active.id]} onRetryShore={() => distress.retryShore(active.id)} />}
      {!crew && SERVICE_LOGS[active.id] ? (
        <ServiceLogPanel key={active.id} kind={SERVICE_LOGS[active.id]} magic={active.id === "electricalService" ? user.show_magic_electrical : user.show_magic_engine} boat={boat} onBoatChange={updateBoat} entries={state[SERVICE_LOGS[active.id]] || []} today={todayISO()}
          ticked={(state.data[active.id] || []).filter((i) => i.checked).map((i) => i.label)} warn={warn === "service" && !ready}
          onAdd={(entry) => logService(SERVICE_LOGS[active.id], active.id)(entry)}
          due={(state.data.myTodo || []).find((i) => i.id === `due_${active.id}`)} onSetDue={(d) => setServiceDue(active.id, d)} dueWarn={warn === "due" && !ready}
          onExport={() => exportService(SERVICE_LOGS[active.id])} locked={!premium} exporting={exporting} online={online} onUpgrade={() => askUpgrade("Magic Marine Engineer")}
          cruise={boat.cruise_kn} onCruise={(v) => updateBoat("cruise_kn", v)} cruiseHint={<HullSpeedHint boat={boat} onUse={(v) => updateBoat("cruise_kn", v)} testId="engine-hull-speed" />}
          onDelete={(id) => guard() && mutate((s) => ({ ...s, [SERVICE_LOGS[active.id]]: (s[SERVICE_LOGS[active.id]] || []).filter((e) => e.id !== id) }))} 
          help={<ListIntro key={`intro-${active.id}`} listId={active.id} helpItems={active.id === "shipsLog" ? helpNamed("admin - help panel - ships log") : undefined} canHide={premium} onLockedHide={() => askUpgrade("Hide help panels")} />} />
      ) : (
        <>
        {user.show_magic_doctor && /^first aid kit/i.test(active.name || "") && (
          <MagicPanel key={`mmd-${active.id}`} id={`${active.id}-mmd`} title="Magic Marine Doctor" icon={<MagicDoctorIcon className="h-5 w-5 text-[var(--navy)]" />} testId="mmd-group">
            <DoctorAsk key={active.id} kitName={active.name} kit={items.map((i) => labelFor(i)).filter(Boolean)} adults={(boat.pob || 1) - Math.min(boat.children || 0, (boat.pob || 1) - 1)}
              children={Math.min(boat.children || 0, (boat.pob || 1) - 1)} pets={(boat.pets || []).filter((p) => p.type?.trim() || p.name?.trim())} units={boat.units === "ft" ? "lb" : "kg"}
              online={online} locked={!premium} onUpgrade={() => askUpgrade("Magic Marine Doctor")}
              logParams={{ boat_id: boats.current.boat_id, owner_id: crew ? boats.current.owner_id : null }} crew={crew} onLogged={logMmd} />
          </MagicPanel>
        )}
        <ListIntro key={`intro-${active.id}`} listId={active.id} helpItems={active.id === "shipsLog" ? helpNamed("admin - help panel - ships log") : undefined} canHide={premium} onLockedHide={() => askUpgrade("Hide help panels")} />
        </>
      )}
      {listDescription && (
        <p className="whitespace-pre-line rounded-md border-l-4 border-[var(--navy)] bg-white px-3 py-2 text-sm text-[var(--muted)]" data-testid="list-description">
          {listDescription}
        </p>
      )}
      {!crew && updatedIds.includes(active.id) && (
        <TemplateUpdateNote key={`tpl-${active.id}`} listName={active.name} onMerge={() => guard() && setDialog({ type: "merge" })}
          onKeepMine={keepMineOnly} />
      )}
      {passingBtn && (
        <button type="button" className="btn-solid h-12 justify-center" onClick={() => doneGuard() && allDone.openTransit()} data-testid="transit-passed-btn">
          <Navigation2 className="h-4 w-4" /> Passing {transitNow.route_dest || `Point ${transitNow.n + 1}`}
        </button>
      )}
      {hopRow || fishHop}
      {!crew && quick && active.id === "provisions" && (
        <button type="button" className="inline-flex items-center gap-1.5 self-start rounded-full border-[1.5px] border-[var(--red)] bg-red-50 px-3 py-1.5 text-sm font-extrabold text-[var(--red)] underline underline-offset-2"
          onClick={() => window.dispatchEvent(new CustomEvent("mbp:open-crew"))} data-testid="quick-trips-active-link">
          <AlertTriangle className="h-4 w-4 shrink-0" /> Quick Trips and Provisioning Active
        </button>
      )}
      {/* The next step, always right under the bubbles. */}
      {!crew && active.id === "leavingDock" && (departLive ? leaveStep && <NextStep label={leaveStep.label} onClick={leaveStep.onClick} testId="route-plan-next-step" />
        : ended ? archiveStep : <NextHint testId="leaving-next-hint">Next step: perform Leaving Dock checks, then click DEPART</NextHint>)}
      {!crew && active.id === "arrivingDest" && uwId && (toDock ? <NextStep label="Next step - Returning to Dock" onClick={() => setActiveId("returningDock")} testId="arriving-next-step" />
        : transitNow ? <NextHint testId="arriving-next-hint">Next step: &apos;LOG PASSING TRANSIT {transitNow.n + 1}&apos;</NextHint>
        : <NextHint testId="arriving-next-hint">Next step: perform arrival checks, and click "ARRIVED"</NextHint>)}
      {!crew && active.id === "returningDock" && toDock && <NextHint testId="returning-next-hint">Next step, Go over 'Returning to Dock' checks, and click 'ARRIVED, ALL CHECKS DONE'</NextHint>}
      {!crew && !uwId && (active.id === "arrivingDest" || active.id === "returningDock") && (archiveStep || (active.id === "arrivingDest" && stopHint && <NextHint testId="arrived-next-hint">{stopHint}</NextHint>))}
      {guide && TRIP_HOPS.has(active.id) && <TripListGuide guide={guide} listId={active.id} busy={!!allDone.plan || !!allDone.levelsAsk.ask} onShipsLog={() => pickList("shipsLog")} onTripPlanning={() => pickList(DEFAULT_TRIP)} />}
      {!crew && prepClones.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" data-testid="crew-prep-clones">
          {prepClones.map((l) => {
            const { ticked, total } = prepCounts(state.data[l.id] || []);
            const done = total > 0 && ticked === total;
            return <HopBubble key={l.id} icon={done ? CheckCircle2 : User} label={crewPrepName(l.name)} tone={done ? "done" : "prep"} onClick={() => setActiveId(l.id)} testId={`crew-prep-clone-${l.id}`} />;
          })}
        </div>
      )}
      {/* Not underway: the ARRIVED card sits under the Trip Planning and Returning to Dock bubbles (underway, it's the one above the list picker). */}
      {!crew && !boat.underway?.trip_id && (active.id === "arrivingDest" || active.id === "returningDock") && (
        <ArrivedCard underway={boat.underway} next={ended ? "" : nextDeparture(hopTrip)} label={active.id === "arrivingDest" ? "Arrived, all arrival checks done" : undefined} onArrive={() => doneGuard() && allDone.openArrive(active.id, active.name)}
          noArrive={!!archiveStep || active.id === "returningDock" || (active.id === "arrivingDest" && !!stopHint)} />
      )}
      {!crew && active.id === "leavingDock" && (
        <DepartRoute trips={routeTrips(state.registry, boat)} boat={boat} onPick={(id) => mutate((s) => ({ ...s, boat: { ...s.boat, route_trip: id, route_trip_day: today() } }))}
          onDepart={() => doneGuard() && allDone.openDepart()} ended={!!ended} />
      )}
      {!crew && active.id === "leavingDock" && (
        <DepartureCheck boat={liveLog(boat, state.data.shipsLog)} underway={!!boat.underway?.trip_id} passage={user.show_magic_passage !== false} onBoatChange={updateBoat} engineType={engineType} premium={premium} online={online}
          onUpgrade={() => askUpgrade("Magic Mariner passage calculation")} onLog={logDeparture} onUnlog={unlogDeparture} onRelog={relogDeparture} onTankLog={logTank} />
      )}
      {!crew && (active.id === "arrivingDest" || active.id === "returningDock") && (
        <ArrivalCheck boat={liveLog(legBoat(boat), state.data.shipsLog)} listName={active.name} engineType={engineType} onBoatChange={updateBoat} onLog={logDeparture} onUnlog={unlogDeparture} onRelog={relogDeparture} onTankLog={logTank}
          onNewArrival={allDone.newArrival} newNext={active.id === "arrivingDest" && !!stopHint} onNewDeparture={active.id === "arrivingDest" ? () => { if (guide?.stage === "newdep") guide.to("newdepGo"); if (doneGuard()) allDone.newDeparture(() => setInterim(true)); } : undefined} />
      )}
      {isTips ? <TipsList tips={tips} admin={!!user.is_admin} online={online} onSave={saveTips} />
        : active.id === FAQ_ID ? <FaqList faq={faq} admin={!!user.is_admin} online={online} onSave={saveFaq} />
        : active.isMedia ? <MediaList key={active.id} list={active} store={media[active.id]} admin={!!user.is_admin} online={online} />
        : MEDIA_KINDS.includes(active.kind) ? <MediaList key={active.id} list={active} own={!crew} online={online} ordering={ordering} onOrderingChange={setOrdering} onDeleteList={askDeleteList}
            store={ownMediaStore(items, online, (fn) => guard() && setItems(fn))} />
        : active.isInventory ? (premium || crewPro
          ? <InventoryList areas={areas} onTourDone={crew ? undefined : () => finishTour(true)} vessel={boat.vessel} loaded={loaded} readOnly={crew} crewFood={crew} admin={!!user.is_admin && !crew} online={online} shared={inventoryShared.shared} onSharedChange={inventoryShared.update}
              onChange={(fn) => mutate((s) => ({ ...s, areas: fn(s.areas || []) }))}
              linked={linked} onMoveItems={(plan) => guard() && mutate((s) => applyMove(s, plan))}
              onToggleLinked={(l) => guard() && mutate((s) => ({ ...s, data: { ...s.data, [l.listId]: s.data[l.listId].map((i) => (i.id === l.item.id ? { ...i, checked: !i.checked } : i)) } }))}
              boat={boats.current} details={boat} onWalkStars={(stars) => boats.patch(boats.current.key, { walk_stars: stars })} onBoatMaps={(maps) => boats.patch(boats.current.key, { zone_maps: maps })}
              batchRequest={batchRequest} batchHelp={batchHelp} onSyncStores={syncOn && (!crew || crewPro) ? () => openStores("syncStores") : undefined} onBatchHandled={() => setBatchRequest(false)} onSignOff={signOffWalkthrough}
              searchFocus={invFocus} onSearchDone={() => setInvFocus(null)}
              onSearchReturn={() => { const query = invFocus?.query || ""; const tourBack = !!invFocus?.tour; setInvFocus(null); setDialog({ type: "invSearch", query, tourBack }); }} />
          : <InventoryLocked onUpgrade={() => askUpgrade("Boat inventory")} />)
        : active.kind === BUDGET_KIND && !crew ? <BudgetList key={active.id} items={items} setItems={setItems} boat={boat} onBoatChange={updateBoat} premium={premium} online={online}
            onUpgrade={() => askUpgrade("Magic Mariner budgeting comments")} guard={guard} onDeleteList={askDeleteList} />
        : active.kind === MAINT_KIND ? <MaintList key={active.id} list={active} items={items} setItems={setItems} defs={attrsForList(maintDefs, active)} guard={guard} onDeleteList={askDeleteList}
            onLogService={logMaintService}
            ordering={ordering} onOrderingChange={setOrdering} promptDelete={promptDelete} onPromptDeleteChange={setPromptDelete}
            ctx={{ units: boat.units, yearBuilt: boat.year_built, currency: budgetCurrency(boat), boatId: boats.current.boat_id, owner: crew ? boats.current.owner_id : null, listId: active.id, online, readOnly: crew, onMove: active.imported && !crew ? (item) => setDialog({ type: "moveItem", item }) : undefined }} />
        : active.kind === FISH_KIND ? (
          <section className="flex flex-col gap-3 rounded-lg border-2 border-[var(--navy)] bg-white p-4" data-testid="fish-list">
            <FishWhisperer key={active.id} {...fishProps} />
          </section>
        )
        : active.kind === BARTENDER_KIND ? <CocktailList items={items} readOnly={crew} onToggle={toggle} onDelete={remove} onRemix={openBartender} provisions={provisionNames} onAddProvisions={addProvisions} /> : (
        <>
          {active.id === "welcome" && <WelcomeScreen key={welcomeRun} online={online} welcomeHome={homeList.id === "welcome"} homeId={homeList.id} homeName={homeList.name}
            mayday={crew ? undefined : { ready: radioReady, onSetup: () => setMaydaySetup(true) }}
            onMakeHome={crew ? () => toast.info("Only the skipper can change the home list") : makeHome}
            tour={!crew && !ownCutleryPhoto(areas)}
            onTutorial={launchTutorial} tutorials={wizards.map((w) => w.title)}
            onTripGuide={crew ? undefined : () => startWalkthrough(TRIP_GUIDE)}
            onQuickTrips={crew ? undefined : () => window.dispatchEvent(new Event("mbp:quick-trips"))}
            onSwitchModel={boats.boats.some((b) => b.model) && !boats.current.model ? () => boats.select(boats.boats.find((b) => b.model).key) : undefined} />}
          {active.id !== "welcome" && !isTripList(active) && checks}
          {!crew && isTripList(active) && (
            <NavigatorAsk key={`${boatId}-${active.id}`} shared={sharedBoat} onLeaving={allLists.some((l) => l.id === "leavingDock") ? () => setActiveId("leavingDock") : undefined}
              onArriving={allLists.some((l) => l.id === "arrivingDest") ? () => setActiveId("arrivingDest") : undefined}
              onReturning={allLists.some((l) => l.id === "returningDock") ? () => setActiveId("returningDock") : undefined} guide={active.id === DEFAULT_TRIP ? guide : null}
              tripId={active.id} provisioned={(state.data.provisions || []).some((i) => i.checked)} endStep={active.id === ended ? archiveStep : null} boat={tripBoat(boat, active.id)} sailed={boat.legs?.[active.id]} departed={departed(active.id)} onChange={tripChange(active.id)} onWeather={tripWeather(active.id)} boatId={boats.current.boat_id} items={items.map((i) => labelFor(i)).filter(Boolean)} online={online} locked={!premium} onUpgrade={() => askUpgrade("Magic Marine Navigator")}
              onQuickLog={!crew && !departed(active.id) && boat.trip_ended !== active.id && !boat.underway?.trip_id ? () => setQuickLog(routeTrips(state.registry, boat).find((t) => t.id === active.id) || null) : undefined} />
          )}
          {crew && isTripList(active) && <WeatherPhotos boat={tripBoat(boat, active.id)} readOnly boatId={boats.current.boat_id} owner={boats.current.owner_id} online={online} />}
          {showMpa && mpaOn && (
            <button type="button" className="btn-solid h-12 justify-center gap-2" onClick={openMpa} data-testid="mpa-open-btn">
              <Sparkles className="h-4 w-4 shrink-0" /> Magic Provisioning Assistant
            </button>
          )}
          {active.id === DEFAULT_TRIP && guide?.stage === "complete" && guide.archive && <ArchiveHint />}
          {!crew && isTripList(active) && !guideEarly && <ArchivedTrips trips={trips} listName={active.name} online={online} busy={trips.busy} onArchive={() => trips.askArchive(active.id, active.name)} point={archiveGo} fresh={archivedId} />}
          {isTripList(active) && !guideEarly && checks}
          {!crew && items.length > 0 && active.id !== "shipsLog" && !EMERGENCY[active.id] && !keepList && (
            <button type="button" className="btn-ghost h-10 min-h-0 gap-1.5 self-end px-3 text-sm text-[var(--red)]" onClick={askDeleteList} data-testid="list-delete-list-btn">
              <Trash2 className="h-4 w-4" /> Delete this list
            </button>
          )}
        </>
      )}
      {user.is_admin && !crew && templateIds(templates).includes(active.id) && (
        <PublishTemplateBar list={active} items={items} template={templates[active.id]} online={online} onPublish={publishTemplate} />
      )}
      {maydaySetup && <MaydaySetupDialog boat={boat} lines={(state.data.mayDay || []).map((i) => ({ text: labelFor(i), dynamic: i.dynamic || "", label: i.label || "" }))} ready={radioReady} onChange={changeBoatField} onClose={() => setMaydaySetup(false)} />}
      {setupOpen && <InventorySetupWizard open onClose={() => { setSetupOpen(false); if (tourAfterSetup) { setTourAfterSetup(false); setActiveId("boatInventory"); setTimeout(startGalleyTour, 500); } }} boat={boats.current} details={boat} online={online} onField={changeBoatField} onZoneDefaults={setupZoneDefaults}
        onMaps={(maps) => boats.patch(boats.current.key, { zone_maps: maps })} onInventory={(mapId) => {
          setSetupOpen(false); setActiveId("boatInventory");
          if (tourAfterSetup) { setTourAfterSetup(false); setTimeout(startGalleyTour, 600); return; }
          setTimeout(() => window.dispatchEvent(new CustomEvent("mbp:show-zone-map", { detail: { mapId } })), 400); setTimeout(() => setZoneTip(mapId || true), 1400);
        }} />}
      <ZoneTipDialog open={!!zoneTip} onClose={() => { glowFirstZone(zoneTip); setZoneTip(false); }} />
      <GoListDialog list={goList} onGo={() => { setActiveId(goList.id); setGoList(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} onStay={() => setGoList(null)} />
      {firstPrompt && <FirstDetailsDialog boat={boat} onContinue={firstDone} />}
      <ConfirmDelete item={restartAsk ? "welcome" : null} onClose={() => setRestartAsk(false)} onConfirm={restartWelcome} danger={false} testId="welcome-restart"
        title="Go through Welcome again from the start?" confirmLabel="Continue to Welcome" cancelLabel="Cancel"
        note={crew || boats.current.model ? "Your Welcome answers will be cleared so you can start fresh." : "Your Welcome answers will be cleared so you can start fresh, and Welcome will be made your Home screen."} />
      <ConfirmDelete item={tourAsk ? "tour" : null} onClose={() => setTourAsk(false)} onConfirm={dropCutleryPhoto} testId="inventory-tour-photo"
        title="Remove the Cutlery Drawer photo?" confirmLabel="Remove photo and start tour" cancelLabel="Cancel"
        note="The Boat Inventory Tour Magic Scans a sample Cutlery Drawer image, so the Cutlery Drawer's current photo will be removed first. Its items stay, and you can add your own photo again afterwards." />
      <ConfirmDelete item={tourModelAsk ? "tour" : null} onClose={() => setTourModelAsk(false)} onConfirm={ownBoat ? tourOnOwnBoat : runTour} danger={false} testId="inventory-tour-model"
        title="You're on the Model Vessel" confirmLabel={ownBoat ? `Switch to ${ownBoat.vessel || "my boat"}` : "Tour the Model Vessel"} cancelLabel="Cancel"
        note="The Boat Inventory Tour is designed to get you going on Magic Scanning your own boat. Unlike Trip Planning, it doesn't need the Model Vessel's Ship's Log, so it can run on your boat.">
        {ownBoat && <button type="button" onClick={() => { setTourModelAsk(false); runTour(); }} className="self-center text-sm font-bold text-[var(--navy)] underline underline-offset-2" data-testid="inventory-tour-model-stay-btn">Tour the Model Vessel anyway</button>}
      </ConfirmDelete>
      {active.id !== "welcome" && <ActionBar zone="bottom" warn={warn === "bottom" && !ready} onReset={() => reset("bottom")} onExport={(c) => exportLists(c, "bottom")} onExcel={() => setDialog({ type: "excel" })} locked={!premium} buttons={!!user.show_list_footer} />}
      {!premium && !EMERGENCY[active.id] && <AdBanner online={online} onRemoveAds={() => askUpgrade("Removing ads")} />}
      <CreateListDialog open={dialog?.type === "list"} online={online} onConfirm={createList} onClose={() => setDialog(null)} />
      <OrganiseDialog open={dialog?.type === "organise"} onClose={() => setDialog(null)} org={org} cats={listCats} lists={menuLists} hidden={hiddenLists}
        crew={crew} admin={!!user.is_admin} onPick={pickList} onShow={showLists} onLink={linkList} />
      <TextDialog open={dialog?.type === "clone"} title="Clone List" confirmLabel="Clone" testId="clone-list"
        description={dialog?.type === "clone" ? `Make a separate copy of ${dialog.list.name}${dialog.list.isMedia || MEDIA_KINDS.includes(dialog.list.kind) ? " that you can add to, edit and reorder." : ", with every item unticked."}` : ""}
        initial={dialog?.type === "clone" ? `My ${dialog.list.name}` : ""}
        onConfirm={dialog?.type === "clone" ? cloneList : () => true} onClose={() => setDialog(null)} />
      <RenameListDialog list={dialog?.type === "rename" ? dialog.list : null} onConfirm={renameList} onClose={() => setDialog(null)}
        areas={movable && dialog?.list?.id === active.id ? areas : []} items={items} labelFor={labelFor} areaOf={areaName}
        targets={!crew && dialog?.list?.id === active.id && registry.some((l) => l.id === active.id) ? registry.filter((l) => l.id !== active.id && !hiddenLists.includes(l.id) && canTakeItems(l)) : []} />
      <TopUpDialog open={dialog?.type === "topup"} list={active} items={items} description={listDescription} labelFor={labelFor} onAdd={addTopUp} onClose={() => setDialog(null)} />
      {dialog?.type === "merge" && <MergeDialog open list={active} local={items} master={templateItems(active.id, templates)} masterAt={templates?.[active.id]?.updated_at}
        syncedAt={state.template_versions?.[active.id]} fallbackBase={DEFAULT_DATA[active.id] || null} masterNote={templates?.[active.id]?.note || ""} online={online}
        onMerge={mergeLatest} onTakeMaster={takeMaster} onKeepMine={() => { keepMineOnly(); toast.success(`Kept your ${active.name}. The master updates were set aside`); }} onClose={() => setDialog(null)} />}
      {dialog?.type === "shopScan" && <ShopScanDialog boatId={boats.current.boat_id} owner={crew ? boats.current.owner_id : undefined} areas={areas} units={boat.units} onDone={doneShopping} onClose={() => setDialog(null)}
        onApplyTargets={(t) => mutate((s) => ({ ...s, areas: applyTargets(s.areas || [], t) }))} />}
      {dialog?.type === "syncStores" && <SyncStoresDialog areas={areas} units={boat.units} params={crew ? { boat_id: boats.current.boat_id, owner: boats.current.owner_id } : undefined} onDone={doneUsed} onClose={() => setDialog(null)} />}
      {dialog?.type === "excel" && <ExcelExportDialog open listName={active.name} title={boat.vessel.trim() || "My Boat Prep"} buildSheets={buildSheets} online={online} onClose={() => setDialog(null)} />}
      <TransferStartDialog open={dialog?.type === "transferStart"} vessel={boat.vessel} onStart={() => setDialog({ type: "transferWizard" })} onClose={() => setDialog(null)} />
      {dialog?.type === "transferWizard" && <TransferWizard open boat={boats.current} areas={areas} online={online} onAreasChange={(fn) => mutate((s) => ({ ...s, areas: fn(s.areas || []) }))} onFinish={finishTransfer} onClose={() => setDialog(null)} />}
      {dialog?.type === "invSearch" && <InventorySearchDialog open boat={boats.current} areas={areas} initialQuery={dialog.query || ""} onClose={() => setDialog(null)}
        guideWords={findSample} onSearched={() => setFindStage("")} tourBack={!!dialog.tourBack}
        onOpenItem={(areaId, itemId, query) => { setDialog(null); pickList(INVENTORY_LIST.id); setInvFocus({ areaId, itemId, query, at: Date.now(), tour: findSample.length > 0 || !!dialog.tourBack }); }} />}
      <RequestTransferDialog open={dialog?.type === "requestTransfer"} online={online} onClose={() => setDialog(null)} />
      <NoticeDialog online={online} onOpenBoat={(id) => boats.refresh().then(() => boats.select(id))} />
      {dialog?.type === "import" && <ImportDialog names={registry.map((l) => l.name)} ctx={{ units: boat.units, currency: budgetCurrency(boat) }} onImport={importLists} onClose={() => setDialog(null)} />}
      {dialog?.type === "moveItem" && <MoveItemDialog item={dialog.item} lists={registry.filter((l) => l.id !== active.id && !hiddenLists.includes(l.id))} onMove={(to) => moveImported(dialog.item, to)} onClose={() => setDialog(null)} />}
      {dialog?.type === "builder" && <CustomListBuilder master={maintDefs.filter((d, n, a) => a.findIndex((x) => x.key === d.key) === n)} names={registry.map((l) => l.name)}
        onCreate={createCustom} onClose={() => setDialog(null)} />}
      {dialog?.type === "maint" && <MaintSetupDialog boat={boat} premium={premium} online={online} defs={maintDefs} auto={dialog.auto} have={haveMaint}
        onCreate={createMaint} onDismiss={dismissMaint} onClose={() => setDialog(null)} />}
      {dialog?.type === "bartender" && <BartenderDialog open boatId={boats.current.boat_id} areas={areas} kids={kids} online={online} onFlag={flagArea} helpItems={helpNamed("admin - help panel - magic bartender")}
        onBatchScan={() => { setDialog(null); startBatchScan(); }} onCreate={saveCocktails} onClose={() => setDialog(null)} />}
      {dialog?.type === "fish" && <FishWhispererDialog open {...fishProps} onClose={() => setDialog(null)} />}
      <MpaDialog open={dialog?.type === "mpa"} activeId={active.id} pick={dialog?.pick} lists={mealLists} boat={boat} areas={areas} provisions={provisionNames} online={online} trips={dialog?.type === "mpa" ? tripWindows(state.registry, boat) : []} onClose={() => setDialog(null)} onCreate={saveMpa}
        params={crew ? { boat_id: boats.current.boat_id, owner: boats.current.owner_id } : undefined} />
      <CreateListOptions open={dialog?.type === "createOptions"} listName={active.id === FAQ_ID || NO_CLONE[active.id] ? "" : active.name} galleyOnly={crew} onPick={pickCreate} onClose={() => setDialog(null)} />
      <QuickShoppersDialog open={dialog?.type === "quickShoppers"} items={quickItems} people={cooks} onClose={() => setDialog(null)}
        onAdd={(label) => {
          const id = Date.now();
          mutate((s) => ({ ...s, data: { ...s.data, [QUICK_LIST_ID]: [...(s.data[QUICK_LIST_ID] || []), { id, label, checked: false }] } }));
          return id;
        }}
        onRename={(id, label) => mutate((s) => ({ ...s, data: { ...s.data, [QUICK_LIST_ID]: (s.data[QUICK_LIST_ID] || []).map((i) => (i.id === id ? { ...i, label } : i)) } }))}
        onDelete={(id) => mutate((s) => ({ ...s, data: { ...s.data, [QUICK_LIST_ID]: removeOutline(s.data[QUICK_LIST_ID] || [], id) } }))}
        onApply={(ids, who, what) => {
          mutate((s) => ({ ...s, data: { ...s.data, [QUICK_LIST_ID]: (s.data[QUICK_LIST_ID] || []).map((i) => {
            if (!ids.includes(i.id)) return i;
            const { shopper: _s, ...rest } = i; // eslint-disable-line no-unused-vars
            return who ? { ...rest, shopper: who } : rest;
          }) } }));
          toast.success(who ? `${who} is shopping for ${what}` : "Shopper cleared");
          setDialog(null);
        }} />
      <AisleShoppersDialog open={dialog?.type === "shoppers" && !!tripShop} rows={shopRows} people={cooks} onClose={() => setDialog(null)}
        onApply={(ids, who, names) => {
          mutate((s) => ({ ...s, data: { ...s.data, [tripShop.id]: (s.data[tripShop.id] || []).map((i) => {
            if (!ids.includes(i.id)) return i;
            const { shopper: _s, ...rest } = i;
            return who ? { ...rest, shopper: who } : rest;
          }) } }));
          toast.success(who ? `${who} is shopping for ${names.join(", ")}` : "Shopper cleared");
          setDialog(null);
        }} />
      <TripMealPlanDialog open={dialog?.type === "tripMeal"} lists={mealLists} value={tripPlan?.id || ""} onClose={() => setDialog(null)}
        onPick={(id) => { updateBoat("trip_meal_plan", id); setDialog(null); toast.success(id ? `${mealLists.find((l) => l.id === id)?.name} is the Trip Meal Plan` : "Trip Meal Plan cleared"); }} />
      <CommonMealsDialog open={dialog?.type === "commonMeals"} lists={mealLists} allNames={registry.map((l) => l.name)} activeId={active.id} online={online} onAdd={addMealToPlan} onClose={() => setDialog(null)} />
      {dialog?.type === "magicMeals" && <MagicMealPlanDialog mode={dialog.mode} boat={boat} areas={areas} cooks={cooks} allNames={registry.map((l) => l.name)} online={online}
        params={crew ? { boat_id: boats.current.boat_id, owner: boats.current.owner_id } : undefined} onCreate={createMagicPlan} onClose={() => setDialog(null)} />}
      <TextDialog open={dialog?.type === "edit"} title="Edit Item" confirmLabel="Save" testId="edit-item" maxLength={ITEM_MAX}
        initial={dialog?.type === "edit" ? labelFor(dialog.item) : ""}
        onConfirm={dialog?.type === "edit" ? saveEdit(dialog.item) : () => true} onClose={() => setDialog(null)}>
        {tagging && <AreaPicker areas={areas} value={editArea} onChange={setEditArea} />}
        {dialog?.type === "edit" && isMealHead(items, dialog.item.id) && <MealTypePicker value={editMeal ?? dialog.item.meal_type ?? ""} onChange={setEditMeal} />}
        {dialog?.type === "edit" && isMealHead(items, dialog.item.id) && <CookPicker value={editCook ?? cookOf(dialog.item.label)} cooks={cooks} onChange={setEditCook} />}
        {dialog?.type === "edit" && isRoleItem(dialog.item) && <RoleBriefingField value={editBriefing} onChange={setEditBriefing} />}
        {dialog?.type === "edit" && active.id === "shipsLog" && loggedAt(dialog.item) && <LogEventTime logged={loggedAt(dialog.item)} value={editEventAt} onChange={setEditEventAt} paper={!!dialog.item.paper} back={!!dialog.item.back} />}
      </TextDialog>
      <InterimDepartureDialog open={interim} onClose={() => setInterim(false)} trip={interim ? allDone.interimTrip() : null} next={interim ? nextLeg(boat, allDone.interimTrip()) : null} leaving={leftBy} legNo={(boat.legs?.[allDone.interimTrip()?.id] || []).length + 1} boat={boat} boatId={boats.current.boat_id}
        items={(state.data[allDone.interimTrip()?.id] || []).map((i) => labelFor(i)).filter(Boolean)} online={online} locked={!premium} onUpgrade={() => askUpgrade("Magic Marine Navigator")}
        onDepart={async (kind, leg) => { setInterim(false); if (await allDone.interimDepart(kind, leg)) guideLogged("interim"); }} />
      <TransitDialog transit={allDone.transit} gps={gps} onAt={allDone.setTransitAt} onConfirm={() => allDone.passTransit(gps)} onClose={allDone.closeTransit} />
      <AllDoneDialog plan={allDone.plan} busy={allDone.busy} planned={plannedArrival} onFinish={allDone.setFinish} onEndTrip={allDone.setEndTrip} onClose={allDone.close}
        legTypes={allDone.plan?.kind === "depart" ? <DepartLegTypes legs={allDone.departLegs} onType={allDone.setLegType} /> : null}
        onConfirm={(how) => { const p = allDone.plan; allDone.confirm(how); guideLogged(p?.kind === "depart" ? "depart" : p?.listId); }}
        help={!guide ? null : allDone.plan?.kind === "depart" && between(guide.stage, "leave", "leaveOk") ? <DepartGuide guide={guide} />
          : allDone.plan?.kind === "arrive" && allDone.plan.listId === "arrivingDest" && between(guide.stage, "underway", "click") ? <EndTripGuide />
          : allDone.plan?.kind === "arrive" && allDone.plan.listId === "returningDock" && between(guide.stage, "arrived", "returning") ? <LastLegGuide /> : null} />
      <LevelsConfirmDialog ask={allDone.levelsAsk.ask} boat={boat} model={!!boats.current?.model} onConfirm={allDone.levelsAsk.confirm} onClose={allDone.levelsAsk.close}
        onBoat={(patch) => mutate((s) => ({ ...s, boat: { ...s.boat, ...patch } }), { count: false })} />
      <DepartureLogDialog open={dialog?.type === "departLog"} boat={boat} boatId={boats.current.boat_id} onLog={logDecision} onClose={() => setDialog(null)} />
      {dialog?.type === "crewClone" && <CrewPrepCloneDialog boat={boats.current} details={boat} vessel={boat.vessel || "your boat"} plan={routeNotes(boat)} trips={tripsWithPlans(state)} roleGroups={roleGroups(state)} briefings={roleBriefings(state)} provisions={state.data.provisions || []} onSaveBriefing={saveRoleBriefing} knownRole={(r) => hasRole(state, r)} online={online} premium={premium}
        onUpgrade={() => askUpgrade("Crew sharing")} listName={dialog.list.name} exists={listExists} onClone={(names) => cloneMany(dialog.list, names)} onClose={() => setDialog(null)} />}
      <ResetListsDialog open={dialog?.type === "reset"} options={resetOptions(state, templates)} onConfirm={confirmReset} onClose={() => setDialog(null)} />
      <DeleteListDialog list={dialog?.type === "deleteList" ? dialog.list : null} onConfirm={deleteList} onClose={() => setDialog(null)} />
      <ConfirmDelete item={dialog?.type === "deleteItem" ? { name: labelFor(dialog.item) } : null} testId="item-delete"
        note={dialog?.type === "deleteItem" ? `It will be removed from ${active.name}.` : ""}
        onConfirm={() => { remove(dialog.item.id); setDialog(null); }} onClose={() => setDialog(null)} />
      <DeleteGroupDialog group={dialog?.type === "deleteGroup" ? dialog.group : null} labelFor={labelFor} onHeadOnly={(id) => { remove(id); setDialog(null); }}
        onConfirm={(ids) => { removeMany(ids); setDialog(null); }} onClose={() => setDialog(null)} />
      {quickLog && (
        <QuickTripLogDialog trip={quickLog} legs={plannedLegs(tripBoat(boat, quickLog.id))} onClose={() => setQuickLog(null)}
          onConfirm={() => {
            const t = quickLog;
            mutate((s) => quickTripLog(s, t, tickedBy));
            setQuickLog(null);
            toast.success(`${t.name} is logged in the Ship's Log, grouped in a trip folder with a folder per leg`);
            trips.askArchive(t.id, t.name);
          }} />
      )}
      <TripFinishPrompt ask={trips.ask} onClose={trips.closeAsk} onMail={trips.setMail}
        onConfirm={async () => {
          const g = guide;
          const done = await trips.confirmAsk();
          if (!done) return;
          setArchiveGo(false); setArchivedId(done.archive_id);
          if (g?.stage === "complete") g.to("done");
        }} />
      {emailPrompt}
    </main>
    </CrewDietContext.Provider>
    </WeightsContext.Provider>
  );
}

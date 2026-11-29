import { useEffect, useRef, useState } from "react";
import { AddToggles } from "@/components/boat/AddItemForm";
import { MEAL_GROUPS } from "@/lib/mealPlans";
import { ITEM_MAX } from "@/lib/outline";

const EMPTY = { group: "dinner", name: "", recipe: "" };

// Meal Plan lists: Group and Meal name, Recipe and instructions, then Ingredient and Add.
// The first Add makes the meal (its heading and [recipe] line); each Add clears only the ingredient, ready for the next.
// pick: a meal tapped in the list ({ name, recipe, type }), filled in so Add puts more ingredients in it.
export const MealAddForm = ({ onAdd, pick, ...toggles }) => {
  const [meal, setMeal] = useState(EMPTY);
  const [ing, setIng] = useState("");
  const [alert, setAlert] = useState("");
  const form = useRef(null);
  const ingRef = useRef(null);
  const set = (k) => (e) => setMeal((m) => ({ ...m, [k]: e.target.value }));
  useEffect(() => {
    if (!pick) return;
    setMeal({ group: MEAL_GROUPS.some(([k]) => k === pick.type) ? pick.type : "dinner", name: pick.name, recipe: pick.recipe });
    setIng(""); setAlert("");
    if (!pick.scroll) return;
    form.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => ingRef.current?.focus({ preventScroll: true }), 400);
  }, [pick]);
  const say = (m) => { setAlert(m); setTimeout(() => setAlert(""), 4000); };
  const submit = async (e) => {
    e.preventDefault();
    if (!meal.name.trim()) { say("Type the meal name first"); return; }
    const res = await onAdd({ ...meal, name: meal.name.trim(), recipe: meal.recipe.trim(), ingredient: ing.trim() });
    if (res === true) { setIng(""); setAlert(""); } else if (res) say(res);
  };
  return (
    <form ref={form} onSubmit={submit} className="flex flex-col gap-2 rounded-lg bg-[var(--panel)] p-3" data-testid="meal-add-form">
      <AddToggles {...toggles} />
      {alert && <div role="alert" data-testid="add-item-alert" className="mbp-pop rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-center text-sm font-bold text-amber-900">{alert}</div>}
      <div className="flex gap-2">
        <select value={meal.group} onChange={set("group")} aria-label="Meal group" className="field-input !w-[7.5rem] shrink-0 px-2" data-testid="meal-add-group-select">
          {MEAL_GROUPS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <input value={meal.name} onChange={set("name")} maxLength={120} placeholder="Meal name" aria-label="Meal name" className="field-input min-w-0 flex-1" data-testid="meal-add-name-input" />
      </div>
      <textarea value={meal.recipe} onChange={set("recipe")} maxLength={ITEM_MAX - 2} rows={2} placeholder="Recipe and instructions" aria-label="Recipe and instructions"
        className="field-input !h-auto min-h-[4.5rem] py-2" data-testid="meal-add-recipe-input" />
      <div className="flex gap-2">
        <input ref={ingRef} value={ing} onChange={(e) => setIng(e.target.value)} maxLength={ITEM_MAX} placeholder="Ingredient, e.g. 2 lemons" aria-label="Ingredient" className="field-input min-w-0 flex-1" data-testid="meal-add-ingredient-input" />
        <button type="submit" className="btn-solid px-6" data-testid="add-item-submit-btn">Add</button>
      </div>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-[var(--muted)]" data-testid="meal-add-note">Add keeps the meal and recipe for its next ingredient. Tap a meal in the list (or its +) to add to it.</p>
        {(meal.name || meal.recipe) && <button type="button" className="shrink-0 text-xs font-bold text-[var(--blue)] underline" onClick={() => { setMeal(EMPTY); setIng(""); }} data-testid="meal-add-new-btn">New meal</button>}
      </div>
    </form>
  );
};

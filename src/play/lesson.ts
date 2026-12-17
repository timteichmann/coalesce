// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// What a guide lesson's card says (see game/guide.ts): its title and a few
// terse lines, in the info card's style: one fact per line, "Label: value".
// Worked out from the content, so it is tested without drawing.

import { t, tr } from "../engine/i18n.ts";
import type { Lesson } from "../game/guide.ts";
import { machineCost, type Cost } from "../game/rules.ts";
import type { World } from "../game/world.ts";
import { needs, planUse, recipeLine, type InfoText } from "./info.ts";

/** A cost as "4 bars" or "4 bars + 1 × timber beam". */
function costText(w: World, c: Cost): string {
  const money = c.money.flatMap((m, era) => (m > 0 ? [`${m} ${tr(w.cat.eras[era]!.currency)}`] : []));
  const items = c.items.map((i) => (i.count > 1 ? `${i.count} × ${tr(w.cat.name[i.item]!)}` : tr(w.cat.name[i.item]!)));
  return [...money, ...items].join(" + ");
}

/** An item's name once seen, else "?". */
function seen(w: World, item: number): string {
  return w.discovered[item] === 1 ? tr(w.cat.name[item]!) : "?";
}

/** Energy store kinds' names, as "Camp" or "Camp, Hearth". */
function storeNames(w: World): string {
  return w.cat.machines.filter((k) => k.store > 0).map((k) => tr(k.name)).join(", ");
}

/** What a lesson's card says. */
export function lessonText(w: World, l: Lesson): InfoText {
  const cat = w.cat;
  switch (l.type) {
    case "era": {
      const e = cat.eras[l.era]!;
      const lines = [t("Currency: {currency}", { currency: tr(e.currency) })];
      if (l.era === 0) lines.push(t("Tap a glowing spawner for an item"), t("Merge: drag an item onto an equal one"));
      else lines.push(t("Tap the glowing spawners"), t("New land: the next ring of plots"));
      return { title: tr(e.name), lines };
    }
    case "land":
      return { title: t("Land"), lines: [t("Buy: tap a plot next to your land"), t("Glowing plots: you can pay for them")] };
    case "plan": {
      const use = planUse(cat, l.item);
      return { title: tr(cat.name[l.item]!), lines: use ? [use] : [] };
    }
    case "structure": {
      if (l.ref.type === "container") {
        const k = cat.containers[l.ref.kind]!;
        return { title: tr(k.name), lines: [t("Holds: {n} of one item", { n: k.capacity }), t("Fill: drop items on it"), t("Filled and emptied by machines next to it")] };
      }
      const k = cat.machines[l.ref.kind]!;
      const lines: string[] = [];
      if (k.store > 0) {
        lines.push(t("Set: drop fuel on it"), t("Gives energy to: 4 sides"));
      } else if (k.makes) {
        lines.push(t("Set: drop an item on it (used up)"));
        if (k.makes === "level") lines.push(t("Makes: any chain item above level 0"), needs(w, l.ref.kind, [t("2 of the level below")]));
        else lines.push(t("Makes: an item from a recipe you merged by hand"), needs(w, l.ref.kind, [t("that recipe's 2 items")]));
      } else {
        if (k.goalRuns > 0) lines.push(t("Goal: {n} runs in a row", { n: k.goalRuns }));
        lines.push(k.inputs.length > 0 ? recipeLine(w, k.inputs, k.counts, k.output) : t("Makes: {out}", { out: seen(w, k.output) }), needs(w, l.ref.kind));
      }
      if (k.store === 0) lines.push(t("In and out: 4 sides"));
      return { title: tr(k.name), lines };
    }
    case "fuel": {
      const lines = cat.eras[l.era]!.fuel!.map((f) => {
        const first = cat.itemId(`${f.chain}:0`)!;
        return t("{item}: {n} energy", { item: seen(w, first), n: w.fuelEnergy(first) });
      });
      lines.push(t("Drop it on: {store}", { store: storeNames(w) }));
      return { title: t("Fuel"), lines };
    }
    case "foundation": {
      const f = cat.foundation[l.era]!;
      const e = cat.eras[l.era]!;
      return {
        title: tr(e.foundation!.name),
        lines: [t("Buy: build menu, {cost} a tile", { cost: `${f.price} ${tr(e.currency)}` }), t("For: {era} machines", { era: tr(e.name) })],
      };
    }
    case "buy": {
      const k = cat.machines[l.kind]!;
      const lines = [t("Buy: build menu, {cost}", { cost: costText(w, machineCost(w, l.kind)) })];
      if (k.belt) lines.push(t("Carries: 1 item to the tile ahead"), t("Turn: tap it, then Turn"));
      lines.push(needs(w, l.kind));
      return { title: tr(k.name), lines };
    }
    case "levels":
      return { title: t("Levels"), lines: [t("Merge 2 equal structures: 1 level up"), t("Each level: faster or better")] };
    case "hints":
      return { title: t("Hints"), lines: [t("Buy: Journal, one recipe at a time"), t("Shows a recipe you haven't made")] };
  }
}

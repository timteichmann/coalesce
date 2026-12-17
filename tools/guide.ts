// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Prints every guide lesson's card (see src/game/guide.ts) in the order
// they show, with what opens it and what it points at, so the wording can
// be read in one go. Items are named as if all were found.
//
//   npm run guide

import { newState } from "../src/core/state.ts";
import { gameCatalog } from "../src/game/eras/index.ts";
import { lessonKey, lessons, type Lesson } from "../src/game/guide.ts";
import { World } from "../src/game/world.ts";
import { lessonText } from "../src/play/lesson.ts";

const cat = gameCatalog();
const w = World.fromSave(cat, newState(1));
w.era = cat.eras.length - 1;
w.discovered.fill(1);

const OPENS: Record<Lesson["type"], string> = {
  era: "the era opens",
  land: "a plot next to your land can be paid for",
  plan: "the plan is found",
  structure: "the first one is made",
  fuel: "an energy store stands on your land in this era",
  foundation: "its unlock item is made",
  buy: "its unlock item is made",
  levels: "two equal structures may merge a level up",
  hints: "a hint can be paid for",
};
const POINTS: Record<Lesson["type"], string> = {
  era: "nothing (new spawners glow already)",
  land: "plots you can pay for",
  plan: "the structures it drops on, and the plan",
  structure: "its structures",
  fuel: "energy stores",
  foundation: "build menu → its entry",
  buy: "build menu → its entry",
  levels: "the two structures",
  hints: "the Journal button",
};

for (const l of lessons(w)) {
  const text = lessonText(w, l);
  console.log(`── ${text.title}   [${lessonKey(w, l)}]`);
  for (const line of text.lines) console.log(`   ${line}`);
  console.log(`   (shows when ${OPENS[l.type]}; points at ${POINTS[l.type]})`);
}

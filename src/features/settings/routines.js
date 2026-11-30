// The bot's on/off-able routines. Each routine is a scheduled job; turning
// one off stops it from firing until it's turned back on.
//
// Both run on the bot's own daily timer (common/dailyJobs.js), which skips a
// routine that is off.

import { getSetting, setSetting } from "./store.js";
import { ON, OFF } from "./definitions.js";

export const ROUTINES = {
  unitracker: { settingKey: "routine.unitracker", label: "Uni tracker" },
  fortnite: { settingKey: "routine.fortnite", label: "Fortnite tracker" },
};

export function isRoutineEnabled(name) {
  return getSetting(ROUTINES[name].settingKey) === ON;
}

export async function setRoutineEnabled(name, enabled) {
  setSetting(ROUTINES[name].settingKey, enabled ? ON : OFF);
}

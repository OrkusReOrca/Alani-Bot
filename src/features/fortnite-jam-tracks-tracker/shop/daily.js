// The whole daily flow in one go: check the shop, then post what changed. Used by the bot's own daily
// timer (common/dailyJobs.js) and by ".a fjamtrack refresh" (command.js).

import { run as checkShop } from "./checkRun.js";
import { run as postShop } from "./postRun.js";
import { config } from "./config.js";

export function createDailyShop({ check, post, configured }) {
  let running = null;

  // Asking while a run is going joins it, so the shop is never posted twice side by side.
  return function runDailyShop() {
    running ??= (async () => {
      // before anything: the check moves the saved shop on, so it must not run if nothing can be posted
      if (!configured()) throw new Error("Not configured. Set DISCORD_BOT_TOKEN + DISCORD_FORTNITE_CHANNEL_ID in .env");
      await check();
      await post();
    })().finally(() => {
      running = null;
    });
    return running;
  };
}

export const runDailyShop = createDailyShop({
  check: checkShop,
  post: postShop,
  configured: () => Boolean(config.botToken && config.channelId),
});

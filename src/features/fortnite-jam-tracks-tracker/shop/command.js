// ".a fjamtrack shop" — relays the most recently posted grid image into
// whichever channel asked, from local state (state.js's
// loadLastGridImage(), written by postGridImage.js right after each
// daily post). Deliberately doesn't need DISCORD_FORTNITE_CHANNEL_ID
// or any Discord API call of its own — it's not looking anything up
// remotely, just reading a file that's already there.
//
// Also does not regenerate the grid: the last posted one is the shop as it
// is now, since the shop changes once a day.
//
// Prefix-only for now — not registered as a slash command, since
// "fjamtrack shop" is a two-word name/subcommand that doesn't map onto a
// single slash command the way info's does.
//
// "refresh" (bot owners only — DISCORD_OWNER_0/1, see common/auth.js) runs
// the daily check + post right now (daily.js), for a day the bot was off at
// the usual time or a post that failed.

import { loadLastGridImage } from "./state.js";
import { isOwner } from "../../../common/auth.js";
import { runDailyShop } from "./daily.js";

export const data = {
  name: "fjamtrack",
  description: "Fortnite Jam Tracks shop",
};

export const aiGuide = `
.a fjamtrack shop     — sends the current Fortnite Jam Tracks shop grid image (anyone)
.a fjamtrack refresh  — forces an immediate re-check and re-post of the shop (owners only)`;

function usage() {
  return [
    "Usage: `.a fjamtrack shop` — sends the current Jam Tracks shop grid.",
    "`.a fjamtrack refresh` — bot owners only: forces an immediate re-check + re-post.",
  ].join("\n");
}

async function handleRefresh(ctx, { refresh, owner }) {
  if (!owner(ctx.userId)) {
    await ctx.reply("Unauthorized user, no permission");
    return;
  }
  try {
    await ctx.reply("Checking the shop and posting it now…");
    await refresh();
    await ctx.reply("Done: the shop is posted in the tracker channel.");
  } catch (err) {
    console.error("fjamtrack refresh failed:", err);
    await ctx.reply(`Couldn't refresh the shop: ${err.message}`.slice(0, 1900));
  }
}

async function handleShop(ctx) {
  const last = loadLastGridImage();
  if (!last) {
    await ctx.reply("No grid image has been posted yet — the scheduled post may not have run.");
    return;
  }

  const res = await fetch(last.url);
  const buffer = Buffer.from(await res.arrayBuffer());
  await ctx.replyWithFile(buffer, last.filename);
}

export async function execute(ctx, args = [], { refresh = runDailyShop, owner = isOwner } = {}) {
  const sub = args[0]?.toLowerCase();
  if (sub === "refresh") {
    await handleRefresh(ctx, { refresh, owner });
    return;
  }
  if (sub !== "shop") {
    await ctx.reply(usage());
    return;
  }
  await handleShop(ctx);
}

// The Fortnite shop job inside the bot. Nothing here reaches Discord or the shop: every outside step is
// a stand-in.

import test from "node:test";
import assert from "node:assert/strict";
import { createDailyShop } from "../src/features/fortnite-jam-tracks-tracker/shop/daily.js";
import { execute } from "../src/features/fortnite-jam-tracks-tracker/shop/command.js";
import { JOBS } from "../src/common/dailyJobs.js";
import { ROUTINES } from "../src/features/settings/routines.js";

function steps({ configured = true, checkFails = false } = {}) {
  const done = [];
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  const run = createDailyShop({
    configured: () => configured,
    check: async () => {
      done.push("check");
      await gate;
      if (checkFails) throw new Error("shop is down");
    },
    post: async () => done.push("post"),
  });
  return { run, done, release };
}

test("checks, then posts; asking again during a run joins it, a later one runs afresh", async () => {
  const { run, done, release } = steps();
  const first = run();
  const second = run();
  release();
  await Promise.all([first, second]);
  assert.deepEqual(done, ["check", "post"]);
  await run();
  assert.deepEqual(done, ["check", "post", "check", "post"]);
});

test("a failed check posts nothing, and the next run tries again", async () => {
  const { run, done, release } = steps({ checkFails: true });
  release();
  await assert.rejects(run(), /shop is down/);
  await assert.rejects(run(), /shop is down/);
  assert.deepEqual(done, ["check", "check"]);
});

test("not set up: the saved shop is not touched", async () => {
  const { run, done } = steps({ configured: false });
  await assert.rejects(run(), /DISCORD_FORTNITE_CHANNEL_ID/);
  assert.deepEqual(done, []);
});

test("the daily timer runs it at 08:12, gated by the fortnite routine, which needs nothing outside", () => {
  const job = JOBS.find((j) => j.routine === "fortnite");
  assert.deepEqual(job?.times, ["08:12"]);
  assert.deepEqual(Object.keys(ROUTINES.fortnite).sort(), ["label", "settingKey"]);
});

function ctx() {
  const replies = [];
  return { replies, userId: "1", reply: async (text) => replies.push(text) };
}

test(".a fjamtrack refresh: owners only, says when it is done or why it failed", async () => {
  let ran = 0;
  const refresh = async () => ran++;

  const stranger = ctx();
  await execute(stranger, ["refresh"], { refresh, owner: () => false });
  assert.deepEqual(stranger.replies, ["Unauthorized user, no permission"]);
  assert.equal(ran, 0);

  const owner = ctx();
  await execute(owner, ["refresh"], { refresh, owner: () => true });
  assert.equal(ran, 1);
  assert.match(owner.replies.at(-1), /^Done/);

  const unlucky = ctx();
  const log = console.error;
  console.error = () => {};
  try {
    await execute(unlucky, ["refresh"], {
      refresh: async () => {
        throw new Error("x".repeat(3000));
      },
      owner: () => true,
    });
  } finally {
    console.error = log;
  }
  assert.match(unlucky.replies.at(-1), /^Couldn't refresh the shop: xxx/);
  assert.ok(unlucky.replies.at(-1).length <= 1900);
});

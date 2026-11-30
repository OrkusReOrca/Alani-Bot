// Runs the bot's scheduled jobs on an in-process timer. The bot is online
// 24/7, so there's no reason to wait on GitHub's Actions queue (seen running
// 30-48+ minutes late) for something the bot can just do itself. A job whose
// time passes while the bot is off is not made up later.
//
// The Fortnite shop's check + post run here too (shop/daily.js). They draw a picture with the `canvas`
// native module, so the host has to be able to build it. A routine's on/off switch lives in
// features/settings/routines.js.
//
// Same simple poll pattern as orkus-info/scheduler.js: tick every 30s and
// run each job once per scheduled ICT clock time (guarded by an in-memory
// "already ran this slot" set — not persisted, since a job firing twice on
// the rare day the bot restarts in the exact same minute is a much smaller
// problem than the lateness this replaces).

import { run as runUniUpdater } from "../features/uni-application-updater/run.js";
import { runDailyShop } from "../features/fortnite-jam-tracks-tracker/shop/daily.js";
import { runScheduledBackup } from "../features/cloud-backup/index.js";
import { isRoutineEnabled } from "../features/settings/routines.js";
import { ictParts } from "./time.js";

const CHECK_INTERVAL_MS = 30 * 1000;

// times: ICT "HH:MM" slots. routine: the on/off routine (features/settings/
// routines.js) that gates the job, if any.
export const JOBS = [
  // Same times the GitHub Actions cron schedules used, so the daily posts keep
  // landing when people are used to them. (The shop changes at 07:00 ICT.)
  { name: "fortnite-jam-tracks-tracker: shop", times: ["08:12"], routine: "fortnite", run: () => runDailyShop() },
  { name: "uni-application-updater: daily", times: ["09:19"], routine: "unitracker", run: () => runUniUpdater() },
  // Every 6 hours from midnight.
  { name: "cloud-backup", times: ["00:00", "06:00", "12:00", "18:00"], run: runScheduledBackup },
];

export function startDailyJobs() {
  const lastSlot = new Map(); // job name -> "<ICT date> <HH:MM>" it last fired for

  setInterval(() => {
    const { year, month, day, hour, minute } = ictParts(Date.now());
    const clock = `${hour}:${minute}`;

    for (const job of JOBS) {
      if (!job.times.includes(clock)) continue;
      const slot = `${year}-${month}-${day} ${clock}`;
      if (lastSlot.get(job.name) === slot) continue;
      lastSlot.set(job.name, slot);

      if (job.routine && !isRoutineEnabled(job.routine)) {
        console.log(`[dailyJobs] skipping ${job.name} — routine "${job.routine}" is off`);
        continue;
      }
      console.log(`[dailyJobs] running ${job.name}...`);
      job.run().catch((err) => console.error(`[dailyJobs] ${job.name} failed:`, err));
    }
  }, CHECK_INTERVAL_MS);

  console.log("[dailyJobs] job scheduler started");
}

# Shop (Fortnite Jam Tracks Tracker)

Tracks the Jam Tracks section of the Fortnite item shop and posts to a
Discord channel when tracks are added or leave.

Sub-feature of [fortnite-jam-tracks-tracker](../README.md). Part of the
[Alani-Bot](../../../../README.md) repo.

## How it works

The bot's own daily timer (`src/common/dailyJobs.js`) runs both steps one
after the other at **8:12 AM Bangkok time** (`daily.js`; the shop changes at
7:00). If the bot is off at that minute, that day is skipped: use
`.a fjamtrack refresh`. `.a setting routine fortnite setOFF` stops it.

1. **Check** — fetches the current shop from
   [fortnite-api.com](https://fortnite-api.com) (a public, key-free API
   that mirrors the real in-game shop), diffs it against yesterday's saved
   snapshot, and saves the diff + new snapshot.
2. **Post** — reads that diff and posts to Discord,
   in this order:
   - **The grid image** — every track currently in the shop as a
     poster-thumbnail-and-name grid, sorted newest-to-oldest by shop add
     date, black background, each cell showing the track name plus days
     left in the shop, and tracks added today outlined in green. Drawn
     server-side with the `canvas` library (`generateGridImage.js`) — no
     LLM call involved, same as every other part of this feature.
   - **One combined text message** — a compact list, one line per change:
     ```
     🟢+ *Track Name* -- *Artist Name* -- out date: *2d 14h*
     🟢+ *Another Track* -- *Another Artist* -- out date: *5d 3h*
     🔴+ *Track That Left*
     ```
     🟢 lines are new/rerun tracks (with artist and days left before they
     leave again); 🔴 lines are tracks that left since yesterday (name
     only — no artist/time info, there's nothing left to count down).
     Skipped entirely if nothing changed. Split into multiple messages
     only if it exceeds Discord's 2000-char limit (handled automatically
     by the shared sender — see `src/common/discordApi.js`'s
     `chunkMessage`).
   - The grid always sends regardless of whether anything changed (it
     reflects today's full shop either way); the text message only sends
     when there's something to report.

### Why fortnite-api.com instead of fortnite.gg directly

The user-requested source, `fortnite.gg/shop?filter=jamtracks`, is
Cloudflare-protected (bot-challenge scripts load on every request) — a
plain HTTP fetch from a server gets a 403, and building around that
challenge deliberately isn't something this bot does. fortnite-api.com is
a public, well-known third-party API mirroring the same official shop data
with no auth required, and its `tracks` field on each shop entry is what's
used to identify Jam Track items specifically (an entry's `layout.name`
is NOT reliably "Jam Tracks" — artist-specific bundles use their own
layout name — so the code filters on the presence of `tracks` instead).

## Setup

Same `.env` file as other features (repo root):

| Variable | Where to get it |
|---|---|
| `DISCORD_FORTNITE_CHANNEL_ID` | Right-click the target channel in the friend server → Copy Channel ID. The bot must already be a member with permission to post there. |

`DISCORD_BOT_TOKEN` is shared with every feature in this repo.

The grid image uses the `canvas` npm package, which is a native module: the
host must be able to install it, and needs fonts for the track names. If it
cannot be loaded, only this job fails, not the bot. See
[node-canvas's install docs](https://github.com/Automattic/node-canvas#compiling).

## Test delivery

```bash
npm run test-send:fortnite-jam-tracks-tracker-shop
```

## Run manually

```bash
npm run check:fortnite-jam-tracks-tracker-shop
npm run post:fortnite-jam-tracks-tracker-shop
```

Running `check` twice in a row without `post` in between is safe — each
`check` overwrites the pending diff with a fresh one.

`post` always does both the grid image and the update text message — that
part of the daily flow is unchanged. To send **just the grid image** on its
own, without touching the new/left diff at all:

```bash
npm run post-grid:fortnite-jam-tracks-tracker-shop
```

This re-renders the grid from whatever's currently in `state.json` (today's
shop) and sends it standalone — useful for re-sending after a bad
render, or just wanting an on-demand snapshot. It reuses whichever
`newTracks` are currently sitting in the pending diff for the green
border, so if the daily `post` already ran (and cleared the diff), a
manual re-trigger afterward just won't highlight anything — that's
correct, since today's new/left status was already reported once.

## On-demand: `.a fjamtrack shop`

Replies with the most recently posted grid image in whichever channel you
typed it in — from local state (`data/fortnite-jam-tracks-tracker/shop/last-grid.json`,
written by `postShopGridImage()` right after each daily post). Handled by
`command.js`, which does **not** need `DISCORD_FORTNITE_CHANNEL_ID` or any
Discord API lookup of its own; it just reads that file. It does not draw the
grid again: the shop changes once a day, so the last posted grid is the
current one almost all the time.

First use says "No grid image has been posted yet" until a post has run.

## On-demand: `.a fjamtrack refresh` (bot owners only)

`DISCORD_OWNER_0`/`DISCORD_OWNER_1` only (same allowlist as `.a db` — see
`src/common/auth.js`); anyone else gets "Unauthorized user, no
permission". Runs the daily check + post right now and replies when the post
is in the channel, or says why it failed. Asking again while one is running
joins it. It works also while the routine is switched off.

A second run on the same day finds nothing new (the first moved the saved
shop on) and skips the text message, though the grid image posts again.

## Saved state

`data/fortnite-jam-tracks-tracker/shop/` holds `state.json` (the last shop
seen), `pending-diff.json` and `last-grid.json`. The running bot writes them on
its own disk; the copies in git are only what a new install starts from.

## First run

The very first `check` run has no prior snapshot, so every track currently
in the shop counts as "new" and shows outlined in green on the grid —
that's intentional, so the first grid doubles as a full listing of what's
available right now, with everything highlighted.

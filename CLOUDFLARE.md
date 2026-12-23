# Enable online scores

The game stays on GitHub Pages. One Cloudflare Worker checks the inputs for each submitted jump and writes verified personal bests to D1. The game and local unlocks work without either service.

## First deployment

1. Create a [Cloudflare account](https://dash.cloudflare.com/sign-up) and keep **Workers Free**. In Workers & Pages, choose a free `workers.dev` subdomain if prompted. You can leave your DNS and GitHub Pages hosting as they are.
2. Open PowerShell in `D:\GIT\ski`. Use a current Node.js LTS release with npm. Sign in through the browser opened by Wrangler, then create the database once.

   ```powershell
   npx.cmd wrangler@4 login
   npx.cmd wrangler@4 d1 create lunar-rush-scores --no-update-config
   ```

3. In [wrangler.jsonc](wrangler.jsonc), replace the zero UUID in `database_id` with the ID Wrangler printed. Keep the existing binding named `DB`. Check that `GAME_ORIGIN` matches the game site's origin. For `https://alphapolygon.github.io/ski/` the value is `https://alphapolygon.github.io`, without the path or trailing slash. If you already created the database, find its ID with `npx.cmd wrangler@4 d1 list`.
4. Create the tables in the remote database and publish the Worker.

   ```powershell
   npx.cmd wrangler@4 d1 execute lunar-rush-scores --remote --file=worker/schema.sql
   npx.cmd wrangler@4 deploy
   ```

5. Copy the HTTPS address Wrangler prints into [scores-config.js](scores-config.js). Use only the origin, for example `export const workerOrigin='https://lunar-rush-scores.your-subdomain.workers.dev'`. The game adds `/scores`. Keep Cloudflare credentials out of the game and repository.
6. Publish the updated game files through your existing GitHub Pages workflow. Open the **published** game, choose **Scores**, and check that World and your detected country load. Land a jump, select **Submit**, choose three initials, and select **Post Score**. The board should show your highlighted best and the verified points. A new database starts empty.

The Worker root is not a web page. Opening the endpoint directly in the address bar can give a 403 because it expects the game's Origin header and a random player token. For a live check, use the game. If the board stays offline, check the exact HTTPS origin on both sides, the D1 ID, and the remote schema step. After changing Worker configuration, run `npx.cmd wrangler@4 deploy` again. After changing the game URL setting, republish the static game.

## Free plan

[Workers Free](https://developers.cloudflare.com/workers/platform/limits/) allows 100,000 requests per day. [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/) includes 5 million row reads and 100,000 row writes per day, with 5 GB of total storage. These are account limits. Posting a run can update eight bests plus indexes and a receipt. A leaderboard view can read 100 rows plus a personal ranking query. The quotas count database work and HTTP requests, not players.

Stay on Free to avoid paid overages. Daily limits reset at midnight UTC. A full database needs storage cleared. When the service is unavailable the game still works and keeps local bests. A failed submission can be retried on the results screen before the next jump. The leaderboard has no background polling.

## What gets saved

- Posting is optional. Players choose initials. Public entries contain initials, points, peak metres, outfit, and a two-letter country code. Initials can repeat.
- The [incoming request country](https://developers.cloudflare.com/workers/runtime-apis/request/) determines the submission's country. The country tab uses the viewer's current connection. A VPN or carrier can affect this estimate. Unknown countries appear only on World.
- A random token in local storage identifies this browser. D1 stores a hash of the token, bests, timestamps, and a receipt for each unique accepted replay. The code uses the connecting IP for short-term rate limiting. It does not write IP addresses, GPS coordinates, or raw inputs to D1. Clearing browser data creates a new player and leaves existing scores on the boards.
- A verified score can improve World and Country independently. The best for each player is tracked separately for points and altitude, for all time and the current week. Weeks start Monday at 00:00 UTC. Ties favor the earlier result. Weekly records are replaced on the player's next submission for that region. A trip abroad does not move earlier country scores.
- The Worker runs [the same physics](run.js) from bounded, ordered controls at 120 Hz. Crashes, invalid actions, extra score fields, and reusing another player's exact replay are rejected. Retrying an accepted replay with the same token is safe. Identical control streams share a receipt. This checks that a jump is possible. It cannot prove who played it or rule out scripted inputs, multiple identities, or VPN use. Outfits are cosmetic.
- When changing physics, timing or scoring, increment `replayVersion` in [replay.js](replay.js) and release the game and Worker together.

## Local testing without a Cloudflare account

From the repository root, start the game with `node server.js`. In another PowerShell window run the following. The local database is separate from the live database.

```powershell
npx.cmd wrangler@4 d1 execute lunar-rush-scores --local --file=worker/schema.sql
npx.cmd wrangler@4 dev --local --ip 127.0.0.1 --port 8787 --var GAME_ORIGIN:http://127.0.0.1:8080 --var LOCAL_COUNTRY:FI
```

Open [the local game](http://127.0.0.1:8080/ski/). That exact origin always targets the local Worker on port 8787, even after you configure the published game. The local board is marked **Local Test**. The example uses Finland. Change `FI` to another two-letter code, or `XX` for unknown. Production ignores the test override. Use Node.js 22.13 or newer for `node --test tests/*.test.js`.

See the [D1 setup guide](https://developers.cloudflare.com/d1/get-started/) and [Wrangler deployment documentation](https://developers.cloudflare.com/workers/wrangler/commands/workers/) for more detail.

# Lunar Rush Christmas

A single-jump freestyle ski game for touchscreens and keyboards. Time your takeoff, chain tricks for altitude and try to reach the moon at 1,000 m.

## Play locally

From the repository root, run `node server.js` with Node.js 22 or later. Open [Lunar Rush](http://127.0.0.1:8080/ski/). No package installation or build is needed. The development server listens on the local computer only.

| Action | Touch or mouse | Keyboard |
| --- | --- | --- |
| Play or retry | Play or Try Again | Enter |
| Skate and launch | Tap Skate rapidly, hold, release on gold | Tap Space rapidly, hold, release on gold |
| Flip, grab, split, cork | Tap a trick | A, S, D, F |
| Pitch skis forward | Tap Land in flight | Tap Space in flight |
| Browse and equip skins | Skins, arrows, Equip | K, left or right, Enter |
| High scores or submit a landing | Scores or Submit | L |
| Enter initials and post | Letter arrows, Post Score | Type three letters, Enter |
| World or current country | World or country name | W or C |
| Change period or ranking | All Time or Points | T or H |
| Change page or return | Arrows or Back | Left or right, Esc |
| Pause or resume | Pause or Resume | P or Esc |
| Instructions | Controls | H on the title screen |
| Sound | Speaker on the menu or pause screen | M |

On white snow, quick taps add skating pushes. Hold the last press to tuck. On the gold section the same button changes to Jump. Your first release on gold sets the jump, even if you only tap. Releasing near the lip at 120 km/h can reach the moon without tricks. Skiing past the lip without releasing on gold gives you a short hop.

The first use of each trick slows your loss of upward speed while you perform it. Once you start falling, tricks still score points but cannot change your flight. Wait for each move to finish before starting another. Some sequences turn the next trick into a special.

Changing tricks builds a multiplier up to 5×. Repeating the same trick resets it. Reaching the moon adds 5,000 points.

Watch the gap between your skis and the shadow on the snow. Press Land or Space once to pitch forward after your final trick. The skis need to match the angle of the hill when they touch down. A safe landing adds one point per full metre of peak altitude and a perfect landing adds 1,500 more. Missing the landing or touching down mid-trick wipes out that run's score.

## Holiday skins

Start as the Elf. A personal best of 500 unlocks Santa, 3,000 unlocks Reindeer and 9,000 unlocks Moon Santa. The Skins screen shows every outfit and its unlock progress. Skins are cosmetic. The game stores your best, selected outfit and sound setting locally in the browser.

## GitHub Pages

The repository root is a static site. It includes `.nojekyll` and uses relative paths throughout, including the [art assets](ART.md). The server supports both `/` and `/ski/` for local checks. If publishing later, select the main branch and root directory as the Pages source. No server, API key or build workflow is required on the host.

## World and country high scores

Follow the [Cloudflare setup guide](CLOUDFLARE.md) for the optional Worker and D1 database. Each board shows the best 100 players and your own rank. Choose points or altitude and all time or this week. Cloudflare estimates country from the connection when you post. Players without a known country still qualify for World.

The first Skate press requests a five-minute ticket in the background. Only a successful landing can be submitted. When you select Post Score, Cloudflare Turnstile may ask for a quick check. The Worker verifies the challenge and ticket, replays the controls, and checks that enough time passed to reach touchdown. It calculates the score and altitude itself. Your initials, country, outfit, points and altitude are public when you post. Your browser remembers your player identity and initials. Local bests and outfit unlocks work offline. A run started offline cannot be submitted later.

## Rendering and tests

The game uses a 480-pixel-high world with a portrait play area. The surrounding scenery fills wider screens. The ramp and landing hill share one coordinate system. The camera follows part of the fall, leaving the skier free to accelerate down and across the frame. The simulation runs in steps of at most 1/120 second and resolves takeoff and touchdown within a step.

The game caches the ramp, scenery and lettering. When you equip a skin, `skier.js` draws its 20 eight-frame animations into one sprite sheet in memory. Web Audio generates the ski sounds, wind and scoring cues.

Canvas 2D draws the pixel layers. WebGPU composites the frame and instanced lights with a WGSL shader. A Canvas fallback handles unavailable adapters and device loss. The light kernel in `light.js` adapts the supplied PyTorch example. It joins rays at doubling lengths, applies the angular cone weights and accumulates the emission gradient in reverse along both axes. It runs once at startup for a small emitter. The game reuses the result for glows, so it does not recalculate visibility across the whole scene every frame.

Run `node --test tests/*.test.js` on Node.js 22.13 or newer to check physics, animation, lighting, replay validation and rankings against an in-memory SQLite database.

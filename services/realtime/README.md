# Chackmate live tables (public site)

Inside its Claude link the game meets other players through the page's `room` capability. The public site (chackmate.chacklate.com) is a plain page with no such room, so this small Cloudflare Worker provides the same thing: one Durable Object per room (`lobby`, `cm-<code>`), each page's presence shared with everyone in it. Nothing is stored; a room is empty once its last page leaves. The game's side is `apps/web-prototype/src/wsroom.js`.

Free plan: Workers Free includes SQLite-backed Durable Objects and WebSocket hibernation, so idle tables cost nothing.

## Deploy

```sh
cd services/realtime
npx wrangler@4 login     # once, in a browser
npx wrangler@4 deploy    # prints https://chackmate-rt.<account>.workers.dev
```

Then set `DEFAULT_URL` in `apps/web-prototype/src/wsroom.js` to `wss://chackmate-rt.<account>.workers.dev`, rebuild the game and publish the site.

## Live

Deployed 2026-12-11 to the owner's Cloudflare account as `chackmate-rt`: `wss://chackmate-rt.luvkesh.workers.dev` (set in `wsroom.js`). Redeploy from this folder with `npx wrangler@4 deploy`.

## Test

`node test/room.test.js` checks the room rules. For the whole game over a local copy: `npx wrangler@4 dev --port 8787`, then `RT=ws://127.0.0.1:8787 node apps/web-prototype/test/online.e2e.js` after building the game. Without wrangler, `node test/local-relay.js 8787` runs the same room rules on this machine.

Each page's peer id is derived from a secret key that only its own line carries (`peerFor` in `src/room-core.js`), so a page that sees another's id cannot dial in under it.

Only pages from chacklate.com, its subdomains, *.pages.dev and localhost may connect. Room names, presence size (8 KB) and update rate (10 a second after a burst of 30) are limited in `src/room-core.js`.

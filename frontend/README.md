# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Online arcade rooms

Players can use a guest nickname saved on the current browser or create an account with a username and password. No email is collected, and account password recovery is not available. Public rooms are listed in the arcade; private rooms can only be joined with their invite code. Creating any room requires an explicitly entered name of 2–32 characters; names are not generated automatically. Each game has an all-time leaderboard. Score submissions come from browser games and are not cheat-proof.

Tic-tac-toe has live turn-based rooms. Coin Flip offers bot play and 1v1 online rooms; the host chooses a target from 1 to 100 points, and both online players lock a heads-or-tails guess before the server flips. Snake, Tetris, Star Scrapper, Endless Lane Dodge, and Vector Rush support invite-code score rooms that sync live standings while each player runs their own game locally. These games support free-for-all or 2–10 configurable teams, with a ten-participant cap. Territory Loop offers solo and bot modes plus online maps with creator-selected width and height from 100 to 500 cells; each room shares its dimensions with everyone who joins. Players can cut rivals' exposed trails and capture enemy territory enclosed by a completed loop. Online rooms support teams and up to ten players and bots combined.

Blockout Arena is an original online voxel-style shooter with first- and third-person views, public or private named rooms, free-for-all or 2–10 teams, and a ten-player room limit. Desktop controls use WASD, mouse-look, and click/Space to fire; touch devices have a movement pad, drag-to-look, and a fire button. It uses procedural geometry and does not include third-party game assets.

Reaction Test uses a randomized 2.0–6.0 second delay in tenths of a second and saves personal best/average history in the browser. Space Tap and Click Speed have solo and local pass-and-play modes, plus online 1v1 rooms with selectable 5–30 second rounds; solo runs are saved locally and signed-in scores can appear on the Arcade leaderboard. Cup Hide supports local 1vBot, online 1v1 with three cups, and online 2v2 with five cups. The room host chooses 1–20 rounds, teams alternate hiding and seeking, and teammates must select separate cups.

Stickman Hook, Basket Random, Drive Mad, and Iron Snout are hosted in sandboxed third-party iframes. Drag the bottom-right corner to resize a game, or choose Compact, Default, Large, Fit screen, or Full screen; custom dimensions are remembered per game on the current device. On narrow screens, resizing adjusts the frame height. The Arcade profile and chat dock remain available while playing, but external game scores cannot be read or submitted to the Arcade leaderboard.

Arcade chat has a live sidebar in multiplayer game rooms and a floating After-hours chat dock that stays connected while switching games. Chat keeps each room's latest 100 messages and has no application-level participant cap; actual concurrent connections remain subject to Cloudflare platform limits. More than three messages within two seconds triggers escalating room cooldowns (5s, 30s, 2m, 5m, then 10m maximum), with strikes resetting after ten quiet minutes. Hosts can set room-only manual cooldowns; admins can set room-only or chat-wide cooldowns up to one hour. `/calladmin` and `/kaldadmin` work in game chat and After-hours chat, are limited to once every five minutes per profile, and alert online admins only; calls are not queued when no admin is online. Admins can turn alert sounds off.

Chat administrators are limited to two Arcade profiles. The first administrator must bootstrap from `/arcade/admin` using the existing site-admin password. Primary site admins and either designated Arcade admin can manage the two-profile roster; either designated admin can issue or revoke the other's one-use, 24-hour invitation. Both designated chat admins can use the site-wide `/admin` panel and its IP/ASN bans, website settings, and content controls. In the Arcade Control Center, site admins and designated Arcade admins can enable, reorder, and edit catalog entries or add/remove HTTPS game embeds. The `/arcade/admin` and `/admin` panels also include a game builder: enter a title, choose a tile color, and paste iframe code, an HTTPS URL, or a self-contained HTML document (up to 64 KiB). Inline HTML runs in a sandbox and cannot access the Arcade page, call network APIs, or embed frames. They can moderate any named After-hours room: delete messages, kick, room-ban, mute, ban a profile across all After-hours rooms, or ghost-ban it so chat messages are silently discarded while the profile remains connected. Hosts are not admins; they can manage their room's name, visibility, join lock, host handoff, closure, and room-only cooldowns. The Website controls tab can change the four-digit Arcade demo PIN and toggle the homepage Arcade link; the PIN is only a light gate and is not security for private content.

The Arcade page includes English and Danish community rules. Follow school, workplace, and device rules; the page is for recreation and does not encourage rule-breaking.

For local development, open two terminals in `frontend`:

1. Run `npm run rooms:dev` to start the local room worker.
2. Run `npm run pages:dev` to build the frontend and start Pages Functions locally.

Deploy Worker changes from `frontend` with `npm run rooms:deploy`, using the same Cloudflare account as the Pages project. In an interactive terminal, authenticate with `npx wrangler login`. Non-interactive environments (including CI or an agent shell) require a `CLOUDFLARE_API_TOKEN` environment variable with permission to deploy Workers; provide it through a secure environment setting, never by committing or sharing the token. The Worker includes Durable Object migrations for game rooms, chat rooms, and the profile/directory store; deploy it before retrying the Pages deployment. The Pages bindings are configured in `wrangler.toml`; Pages does not deploy the room Worker itself.

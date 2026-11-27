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

Players can use a guest nickname saved on the current browser or create an account with a username and password. No email is collected, and account password recovery is not available. Public rooms are listed in the arcade; private rooms can only be joined with their invite code. Rooms have names, and each game has an all-time leaderboard. Score submissions come from browser games and are not cheat-proof.

Tic-tac-toe has live turn-based rooms. Snake, Tetris, Star Scrapper, Endless Lane Dodge, and Vector Rush support invite-code score rooms that sync live standings while each player runs their own game locally. These games support free-for-all or 2–10 configurable teams, with a ten-participant cap. Territory Loop offers solo and bot modes plus online maps with creator-selected width and height from 100 to 500 cells; each room shares its dimensions with everyone who joins. Players can cut rivals' exposed trails and capture enemy territory enclosed by a completed loop. Online rooms support teams and up to ten players and bots combined.

Blockout Arena is an original online voxel-style shooter with first- and third-person views, public or private named rooms, free-for-all or 2–10 teams, and a ten-player room limit. Desktop controls use WASD, mouse-look, and click/Space to fire; touch devices have a movement pad, drag-to-look, and a fire button. It uses procedural geometry and does not include third-party game assets.

For local development, open two terminals in `frontend`:

1. Run `npm run rooms:dev` to start the local room worker.
2. Run `npm run pages:dev` to build the frontend and start Pages Functions locally.

Deploy Worker changes from `frontend` with `npm run rooms:deploy`, using the same Cloudflare account as the Pages project. In an interactive terminal, authenticate with `npx wrangler login`. Non-interactive environments (including CI or an agent shell) require a `CLOUDFLARE_API_TOKEN` environment variable with permission to deploy Workers; provide it through a secure environment setting, never by committing or sharing the token. The Worker includes Durable Object migrations for rooms and the profile/directory store; deploy it before retrying the Pages deployment. The Pages bindings are configured in `wrangler.toml`; Pages does not deploy the room Worker itself.

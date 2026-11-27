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

Tic-tac-toe keeps its turn-based rooms. Territory Loop, Snake, Tetris, Star Scrapper, Endless Lane Dodge, and Vector Rush also support invite-code score rooms that sync live standings; players run their own game locally. Territory Loop offers solo, bot-race, and online modes, with up to ten players and bots combined.

For local development, open two terminals in `frontend`:

1. Run `npm run rooms:dev` to start the local room worker.
2. Run `npm run pages:dev` to build the frontend and start Pages Functions locally.

Deploy Worker changes from `frontend` with `npm run rooms:deploy`, using the same Cloudflare account as the Pages project. In an interactive terminal, authenticate with `npx wrangler login`. Non-interactive environments (including CI or an agent shell) require a `CLOUDFLARE_API_TOKEN` environment variable with permission to deploy Workers; provide it through a secure environment setting, never by committing or sharing the token. The Worker has a Durable Object migration for the arcade rooms, so deploy it before retrying the Pages deployment. The Pages bindings are configured in `wrangler.toml`; Pages does not deploy the room Worker itself.

# Crewplay

A weekly async games night for friend groups. Each crew gets three new games every Monday (Trivia Sprint, The Lockbox escape room, Sketch & Guess), a shared leaderboard and a chat.

Built with **Vite** (build tool), **Firebase** (anonymous sign-in + Realtime Database) and **Netlify** (hosting + Deploy Previews).

## Run it

| What | Command |
|---|---|
| Install | `npm install` |
| Demo mode (no backend, saved in this browser) | `npm run dev` |
| Against a local fake Firebase | `npm run emulators` in one terminal, `npm run dev:emulator` in another |
| Quick tests (no emulator) | `npm test` |
| Database rules + data loading tests (starts the emulator) | `npm run test:emulator` |
| Production build | `npm run build` |
| Publish database rules to the real project | `npm run deploy:rules` |

The emulator needs Java. `firebase-tools` runs through `npx`, so it isn't installed with the project.

## File map

### The app
| File | What it does |
|---|---|
| `index.html` | The page shell. It loads the app and holds the "Loading…" screen and the empty game overlay. |
| `src/main.js` | The app itself: join or create a crew, the home screen (game tiles, leaderboard, chat) and all three games. |
| `src/style.css` | All the styling: colours, layout, tiles, chat, game screens. |
| `src/content.js` | The trivia questions, escape-room puzzles and drawing words. It picks each crew's set for the week, and everyone in the crew gets the same set. |
| `src/week.js` | Works out the current game week. A new week opens **Monday 6am Townsville time (AEST)** for every player, wherever they are. |
| `src/util.js` | Small shared helpers: escaping text, seeded randomness, number and time formatting. |
| `src/store/firebase.js` | Live mode. It signs the player in anonymously, reads and writes the Firebase database, and decides what each phone downloads (see *Keeping it fast* below). |
| `src/store/demo.js` | Demo mode. It acts like the database but saves everything in this browser, and seeds the sample crew `DEMO42`. |

### Firebase
| File | What it does |
|---|---|
| `database.rules.json` | **The security.** It decides who can read and write what. Only members can see a crew, and you can only write your own scores, drawing, guesses, messages and reactions. Each game is one go per week. |
| `firebase.json` | Tells the Firebase tools where the rules are and which ports the local emulator uses. |
| `tests/rules.test.js` | Automated checks that the rules let the right things through and block the rest. |
| `tests/sync.test.js` | Automated checks that opening a crew downloads only this week's drawings and the latest chat. |
| `tests/week.test.js` | Automated checks that the week flips at exactly Monday 6am Townsville time. |

### Settings and config
| File | What it does |
|---|---|
| `.env.production` | The live Firebase project's settings, used by every Netlify build. Not secret. |
| `.env.example` | Template for pointing your own dev server at a Firebase project (copy to `.env.local`). |
| `.firebaserc` | Tells the Firebase tools which project is ours (`crewplay-2213d`). |
| `.env.emulator` | Settings that point the app at the local emulator (used by `npm run dev:emulator`). |
| `netlify.toml` | Netlify build settings: build command, output folder, Node version and caching. |
| `package.json` | Project name, scripts and dependencies. |
| `package-lock.json` | Exact installed versions, so every install is identical. Generated; don't edit by hand. |
| `.gitignore` | Files Git should skip (installed packages, builds, local secrets). |

### History
| File | What it does |
|---|---|
| `prototype/index.html` | The original single-file v1, kept for reference. It isn't used by the app. |

## Dependencies and why

| Package | Type | Why |
|---|---|---|
| `vite` | dev | Dev server with instant reload, plus an optimised production build for Netlify. |
| `firebase` | runtime | The official Firebase SDK. It replaces the prototype's CDN import, so the version is pinned and only the parts we use get bundled. |

## Setting up the live services

### 1. Firebase (once)
1. Go to [console.firebase.google.com](https://console.firebase.google.com) and create a project.
2. Go to **Build → Authentication → Sign-in method**, then turn on **Anonymous**.
3. Go to **Build → Realtime Database**, create a database and start it in **locked mode**.
4. Go to **Project settings → Your apps**, add a **Web app** and copy the config values into `.env.production`.
5. Publish the rules: paste `database.rules.json` into **Realtime Database → Rules** and click **Publish**, or run `npx firebase-tools@15 login`, then `npm run deploy:rules`.

Done for project `crewplay-2213d` (Realtime Database in Singapore).

The web config values aren't secret, because every browser receives them. The rules file is what protects the data.

### 2. Netlify (once)
1. In Netlify, go to **Add new project → Import from Git**, then pick this GitHub repo.
2. Build settings come from `netlify.toml`, so leave the defaults.
3. No environment variables are needed: the Firebase settings are in `.env.production`.
4. Deploy Previews are on by default: every pull request gets its own preview link.

## Keeping it fast (read this before adding a game)
When someone opens the app, their phone downloads the crew's data once, then only receives changes. To stop that first download growing forever, `src/store/firebase.js` sorts the crew's data into three groups:
- **Synced in full:** small things that matter all-time (`members`, `scores`, `guesses`). Season totals come from these.
- **This week only (`WEEKLY`):** big things like drawings. Old weeks stay saved but aren't downloaded.
- **Chat:** only the latest 80 messages.

**Adding a new game:** save its data per week, as `<game>/<week>/...`, the same as `drawings`. If that data is big (pictures, boards, long lists), add the game's name to `WEEKLY`. Save its points under `scores/<week>/<game>/<player>`, so the Season leaderboard counts them without downloading old game data.

## Known limits (v1)
- **Your player is tied to this browser.** If you clear site data or switch phones, you come back as a new player.
- **Deploy Previews share the live database.** Test crews made in a preview are real crews.
- **The week changes when the app is next opened.** If someone leaves it open past Monday 6am, they see last week's games until they reload.
- **Scores are worked out in the browser.** The rules cap them, but a determined friend could still fake one.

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
| `src/main.js` | The app itself: sign-in, profile, joining or creating a crew, the home screen (game tiles, leaderboard, chat) and all three games. |
| `src/style.css` | All the styling: colours, layout, tiles, chat, game screens. |
| `src/content.js` | The trivia questions, escape-room puzzles and drawing words. It picks each crew's set for the week, and everyone in the crew gets the same set. |
| `src/week.js` | Works out the current game week. A new week opens **Monday 6am on the crew's turf clock** for every member, wherever they are. |
| `src/turfs.js` | The list of cities ("turfs") and their timezones. Townsville only for now. |
| `src/util.js` | Small shared helpers: the 10 preset colours, reading hex/RGB colours, picking a readable letter colour, seeded randomness, formatting. |
| `src/store/firebase.js` | Live mode. It handles sign-in (Google or email link), reads and writes the Firebase database, and decides what each phone downloads (see *Keeping it fast* below). |
| `src/store/demo.js` | Demo mode. It acts like the database but saves everything in this browser, and seeds the sample crew `DEMO42`. |

### Firebase
| File | What it does |
|---|---|
| `database.rules.json` | **The security.** It decides who can read and write what. Only members can see a crew, and you can only write your own scores, drawing, guesses, messages and reactions. Each game is one go per week. |
| `firebase.json` | Tells the Firebase tools where the rules are and which ports the local emulator uses. |
| `tests/rules.test.js` | Automated checks that the rules let the right things through and block the rest. |
| `tests/sync.test.js` | Automated checks that opening a crew downloads only this week's drawings and the latest chat. |
| `tests/week.test.js` | Automated checks that the week flips at exactly Monday 6am on the turf's clock. |
| `tests/color.test.js` | Automated checks that typed hex/RGB colours are understood and letters stay readable. |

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
2. Go to **Security → Authentication → Sign-in method** and turn on **Google**, and **Email/Password** with **Email link (passwordless sign-in)** ticked. Leave **Anonymous** on too, so players from before accounts can upgrade.
   Then go to **Settings → Authorized domains** and add `crewplay-tsv.netlify.app`. To test sign-in on a Deploy Preview, also add that preview's address (for example `deploy-preview-2--crewplay-tsv.netlify.app`).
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

## Accounts, profiles and turfs

> **Friends-only for now:** turf screens are hidden (`SHOW_TURFS = false` in `src/main.js`). Everyone is silently saved as Townsville, the tutorial is 3 steps and there's no lock-in prompt. Flip it to `true` when city leaderboards launch. The rules below still apply behind the scenes.
- **Sign-in:** Google, or a one-tap link sent by email. Everyone has one profile, kept on Firebase, so switching phones loses nothing.
- **First time:** a 4-step tutorial (new games Monday, one crew, locked turf, fair play), then the profile. Saving asks you to confirm your turf, because it can't be undone. The tutorial can be replayed from the profile.
- **Profile:** name, colour, home turf and your crew. Stored at `users/<player id>`, readable only by that player. Your crew keeps a copy of your name and colour, which the app updates when you change them.
- **One crew at a time:** your profile points at one crew. Joining, creating and leaving update the profile and the crew in a single write, so they can't disagree. To switch crews, leave first.
- **Turfs:** a crew belongs to one turf. Only players from that turf can join, and its games open Monday 6am on that turf's clock. Home turf and crew turf can't be changed once set, because that keeps city leaderboards fair.
- **Adding a city:** add it to `src/turfs.js` and to the turf check in `database.rules.json` (`newData.val() === 'townsville'`).

## Known limits
- **One profile per account, not per person.** Someone can still make a second Google account.
- **Turf is self-declared.** The app can't check where someone lives. The in-person events are the real check.
- **No profile photos yet.** Just the letter in your colour. The profile has room to add photos later.
- **Deploy Previews share the live database.** Test crews made in a preview are real crews.
- **The week changes when the app is next opened.** If someone leaves it open past Monday 6am, they see last week's games until they reload.
- **Scores are worked out on each phone.** The rules cap them and allow only the first score each week, but a determined player could still fake one. Before scores earn entry to live events, scoring should move to Firebase's servers (needs the Blaze plan).

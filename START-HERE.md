# Start here

Capiture is a pixel-art money-skills life game for elementary and middle school students. Everything is here: the game, its code, the full change history, the launch checklist and the design research.

## Play it and work on it

You need **Node.js 24 or newer** (https://nodejs.org). Then, in this folder:

```sh
npm install      # once: downloads the libraries listed in package-lock.json
npm run dev      # starts the game; open the address it prints (ends in /Capiture/)
```

Edits to files in `src/` show up in the browser right away.

Before handing changes back:

```sh
npm run typecheck   # TypeScript errors
npm test            # all game tests (can take a few minutes)
npm run build       # makes the finished website in dist/
```

## Where things are

| Folder or file | What it holds |
|---|---|
| `src/screens/` | One file per page: Home, Life Road, Learn, Compete, Shop, Profile, Settings |
| `src/components/` | Pieces of those pages (event cards, top bar, bottom bar, tours, shop) |
| `src/campaign/` | The story engine, the money rules and the four lives' events (`content/*.json`) |
| `src/campaign/content/learn-catalog.json` | All 80 lessons and quiz questions, in 3 levels |
| `src/lib/` | Settings, daily challenge and streak, duels, saving |
| `src/state/` | The game's main state and the actions that change it |
| `server/` | An optional local accounts server (not needed for normal play) |
| `LAUNCH-CHECKLIST.md` | What is done and what is still open before a public launch |
| `docs/Game design lessons for Capiture.md` | Research on what BitLife, Duolingo and Retro Bowl do well |
| `*-DRAFT.md` | Privacy, terms and accessibility drafts: not yet reviewed by a lawyer |

`README.md` has the details on the local accounts server and release checks.

## Ground rules

- The game is for children. Keep it free, with no ads, no real-money store, and no adult content.
- Guest play saves only in the browser and sends nothing over the internet. Keep it that way unless the owner agrees.
- Don't publish or deploy anything (for example to the GitHub Pages site) without the owner's OK.
- Use git to save your work (`git add -A` then `git commit -m "what you changed"`) so the owner can see each change.

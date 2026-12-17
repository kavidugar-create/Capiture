# Capiture launch checklist

Status key: **Done** = changed and checked in this repo. **Open** = still needs work. **Needs qualified review** = a question for a qualified adult, school administrator or lawyer. Nothing here is legal advice, and no item says what the law requires.

Last updated: 2026-12-17.

## Fixed in the first batch

| Item | Status |
|---|---|
| Deleting an account works even when the last sync failed (with a warning in the dialog) | Done |
| Choice preview counts unpaid bills taken from income before a later spend | Done |
| Summer pay can no longer become NaN from bad content | Done |
| "Lesson mastery" card renamed "Lessons completed" (it counts lesson explanations read, not correct answers) | Done |
| `Start Capiture.command` no longer borrows Node from ChatGPT.app | Done |
| `npm run content:report` prints reading level and repeated text (report only) | Done |

## Game and code

| Item | Status |
|---|---|
| Two tabs at the same save version can lose progress (`src/lib/saveStore.ts`) | Open |
| Unpaid bills have no fee, interest or borrowing, so going short has no cost to learn from | Open (design decision) |
| Reading level: lessons median about grade 8.7; Adult, Business and Athlete scenarios median grade 11–13 (see `npm run content:report`) | Open |
| Adult, Business and Athlete packs reuse about 76–80 reasons across 280 choices, and every outcome ends with the same sentence | Open |
| Daily coins (20 each) outweigh lesson coins (5 each) and follow the device clock | Open (design decision) |
| Streak, rival with a head start, and 60-second timer: check they suit young players (a 10-minute option exists) | Open (design decision) |
| Main JavaScript chunk is about 1 MB; slow on school Chromebooks or weak networks | Open |
| `#/showcase` page is reachable on the public site | Open |
| Placeholder git identity ("Capiture local") on local commits | Open: set your own name and email |

## Already public

| Item | Status |
|---|---|
| The game is already live on GitHub Pages (`https://5tanv.github.io/Capiture/`). Any fix here reaches players only after a deploy | Open: decide when to redeploy |

## Ownership and licensing

| Item | Status |
|---|---|
| No LICENSE file: decide how others may use the code and content | Needs qualified review |
| Art: who made the scene and sprite images, and do you have rights to use them publicly? No author metadata was found | Needs qualified review |
| Third-party fonts and packages: `licenses.txt` exists; confirm it is complete for what ships | Open |

## Children's privacy and school use

These are questions to bring to a qualified adult or lawyer, not answers.

| Question | Status |
|---|---|
| Does the local account edition (usernames, passwords, saved progress) collect personal information from children under 13, and what consent or notice does that need where you operate (for example COPPA in the US)? | Needs qualified review |
| If schools or your nonprofit run it with students, what do student-privacy rules (for example FERPA, state student-privacy laws) or the school's own policies expect? | Needs qualified review |
| Does the in-game privacy text match what the game actually stores (browser storage, optional local server)? | Needs qualified review |
| Who can delete a child's data, and how does a parent or teacher ask for it? | Needs qualified review |
| Is the financial content accurate and clearly labeled as education, not financial advice? Have a qualified educator check the lessons | Needs qualified review |
| Do the rival, streak and coin features count as engagement pressure that a school or parent would object to? | Needs qualified review |

## Before each release

- [ ] `npm test` passes
- [ ] `npm run test:accounts` passes
- [ ] `npm run build` passes
- [ ] `npm run content:report` reviewed for new hard-to-read text
- [ ] Play one full year on a phone-sized screen and a Chromebook-sized screen

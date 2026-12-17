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
| Two open tabs: already prevented. `src/main.tsx` starts the game in one tab at a time (Web Locks); a second tab waits until the first closes. Only very old browsers without Web Locks fall back to the save merge in `src/lib/saveStore.ts`, which can drop a move | Done (audit corrected) |
| Unpaid bills have no fee or interest. Decision: keep it that way, and the text now says plainly what is still owed and that real late bills can add fees | Done |
| `#/showcase` art sheet now opens only in local development | Done |
| Lessons and quizzes rewritten in easier words and sorted into Level 1 Starter, Level 2 Builder and Level 3 Expert (lesson median about grade 3.3, was 8.7; quizzes about grade 1.3, was 5.9). A qualified educator should still read them | Done (needs educator review) |
| Story scenes in the Adult, Business and Athlete packs rewritten in plain words (scene median about grade 7–8.5, buttons about grade 2). College pack kept as written; 14 lowercase names fixed | Done, needs educator review |
| Adult, Business and Athlete packs reuse about 76–80 reasons across 280 choices, and every outcome ends with the same sentence | Open |
| Daily Challenge now pays 10 FiCoins per correct answer (was 20); coins already earned are kept. It still follows the device clock | Done |
| Streak, rival with a head start, and 60-second timer: check they suit young players (a 10-minute option exists) | Open (design decision) |
| Main JavaScript file is about 1.1 MB, mostly the four story packs, which every life needs at startup. Measured first download is about 290 KB compressed, under a common 300 KB guideline, so it is kept as is for now | Measured, kept |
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

These are questions to bring to a qualified adult or lawyer, not answers. `PRIVACY-FACTS.md` lists what the game stores and sends, to hand to the reviewer.

| Question | Status |
|---|---|
| Does the local account edition (usernames, passwords, saved progress) collect personal information from children under 13, and what consent or notice does that need where you operate (for example COPPA in the US)? | Needs qualified review |
| If schools or your nonprofit run it with students, what do student-privacy rules (for example FERPA, state student-privacy laws) or the school's own policies expect? | Needs qualified review |
| Does the in-game privacy text match what the game actually stores (browser storage, optional local server)? | Needs qualified review |
| Who can delete a child's data, and how does a parent or teacher ask for it? | Needs qualified review |
| Review and finish the public privacy notice in `PRIVACY-NOTICE-DRAFT.md` (fill in the organization, contact and host), then link it from the game | Draft written, needs qualified review |
| Is the financial content accurate and clearly labeled as education, not financial advice? Have a qualified educator check the lessons | Needs qualified review |
| Do the rival, streak and coin features count as engagement pressure that a school or parent would object to? | Needs qualified review |

## Before each release

- [ ] `npm test` passes
- [ ] `npm run test:accounts` passes
- [ ] `npm run build` passes
- [ ] `npm run content:report` reviewed for new hard-to-read text
- [ ] Play one full year on a phone-sized screen and a Chromebook-sized screen

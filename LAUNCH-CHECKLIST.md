# Capiture launch checklist

Status key: **Done** = changed and checked in this repo. **Open** = still needs work. **Needs qualified review** = a question for a qualified adult, school administrator or lawyer. Nothing here is legal advice, and no item says what the law requires.

Last updated: 2026-12-17 (rules section added).

## Fixed in the first batch

| Item | Status |
|---|---|
| Deleting an account works even when the last sync failed (with a warning in the dialog) | Done |
| Choice preview counts unpaid bills taken from income before a later spend | Done |
| Summer pay can no longer become NaN from bad content | Done |
| "Lesson mastery" card renamed "Lessons completed" (it counts lesson explanations read, not correct answers) | Done |
| `Start Capiture.command` no longer borrows Node from ChatGPT.app | Done |
| `npm run content:report` prints reading level and repeated text (report only) | Done |

## Fixed after the game review

| Item | Status |
|---|---|
| First start: the welcome card now leads straight into play (the full profile and shop tour is in Profile → Replay Tutorial) | Done |
| One Settings page (gear at the top of every screen, or Profile → All settings): rival difficulty, default duel time, lesson levels, fewer animations, tours, backup and privacy | Done |
| From the BitLife / Duolingo / Retro Bowl research (reports/Game design lessons for Capiture.md): Question level (Starter / Builder / Expert) for daily questions and duels; Game view (Simple view / Full view), asked once; 2 forgiven missed days a week for the streak; Fix-your-mistakes practice round; a life title at the end of each life, shown on Profile | Done |
| Playtest the words "Simple view" and "Full view" and the life titles with a few students | Open |
| "Start this life" opens the first scene instead of returning to Home | Done |
| Default nickname is "Player", not the game's name; old saves with the old default switch over | Done |
| The game asks the browser to keep guest saves; Profile explains how saves can be lost; button renamed "Download backup" | Done |

## Open from the game review

| Item | Status |
|---|---|
| Lesson appears before the story in every scene; consider story first | Open (design decision) |
| The grown-up stories repeat the same four choices in many scenes, and about 30 scenes per story are "practice on paper" with no effect | Partly done: practice, advice, records and review scenes now each explain their own result; the choices and lack of effect are unchanged |
| No life matches a child's own age (allowance, first small job) | Open (design decision) |
| Basketball Player, likely the favourite, unlocks last | Open (design decision) |
| Progress can still be lost (Safari clears unused sites after about a week; shared school devices). Real fix needs accounts, which means collecting children's data | Open (needs a decision and qualified review) |
| Hosting: GitHub Pages allows about 100 GB of traffic a month. A free host with no traffic cap (for example Cloudflare Pages) suits hundreds of thousands of players | Open (needs your account) |
| No error reporting, so problems on players' devices are invisible. Adding it collects data | Open (decision) |

## Game and code

| Item | Status |
|---|---|
| Two open tabs: already prevented. `src/main.tsx` starts the game in one tab at a time (Web Locks); a second tab waits until the first closes. Only very old browsers without Web Locks fall back to the save merge in `src/lib/saveStore.ts`, which can drop a move | Done (audit corrected) |
| Unpaid bills have no fee or interest. Decision: keep it that way, and the text now says plainly what is still owed and that real late bills can add fees | Done |
| `#/showcase` art sheet now opens only in local development | Done |
| Lessons and quizzes rewritten in easier words and sorted into Level 1 Starter, Level 2 Builder and Level 3 Expert (lesson median about grade 3.3, was 8.7; quizzes about grade 1.3, was 5.9). A qualified educator should still read them | Done (needs educator review) |
| Story scenes in the Adult, Business and Athlete packs rewritten in plain words (scene median about grade 7–8.5, buttons about grade 2). College scenes and outcomes were later put in plain words too, with the same facts, prices and effects; 14 lowercase names fixed | Done, needs educator review |
| Adult, Business and Athlete packs now have about 180 different outcomes across 280 choices (College has 280). The rest still repeat, mostly saving, bill and work scenes | Partly done; new text needs educator review |
| Daily Challenge now pays 10 FiCoins per correct answer (was 20); coins already earned are kept. It still follows the device clock | Done |
| Streak, rival with a head start, and 60-second timer: check they suit young players (a 10-minute option exists) | Open (design decision) |
| Main JavaScript file is about 1.1 MB, mostly the four story packs, which every life needs at startup. The compressed file grew from about 285 KB to 301 KB when the repeated story text was replaced, right at a common 300 KB guideline. Loading each story pack only when its life starts would bring it down | Measured, kept for now |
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

## Rules for a public children's learning game

Researched 2026-12-17. These are pointers for a qualified reviewer, not legal advice.

| Requirement | Where it comes from | What Capiture has | Status |
|---|---|---|---|
| Clear privacy notice for families | US COPPA (children under 13); UK Children's code; general privacy law | In-game Privacy & game data screen; `PRIVACY-NOTICE-DRAFT.md` | Draft ready; fill in operator and contact, review, then link it from the game |
| Parent permission before collecting children's personal information | US COPPA | Guest game collects nothing on a server, so none is asked. Local account edition stores nicknames and passwords and does not ask parents | Needs qualified review before accounts are used with children |
| Written data retention policy and written security program | Amended COPPA rule (compliance date April 22, 2026), for operators that collect children's data | `DATA-RETENTION-AND-SECURITY.md` | Draft ready; name an owner, set the account time limit, review |
| No ads, no selling, no profiling of students; reasonable security; deletion | California SOPIPA and similar state student-privacy laws, for sites designed for K-12 use | No ads, analytics or selling in the code; promises written in the privacy notice draft | Done in code; needs qualified review |
| Ways to see, download and delete data | COPPA parent rights; UK Children's code standard 15 | Profile: Download backup, Restore backup, Clear guest data; local accounts can delete themselves | Done |
| High privacy by default, collect as little as possible | UK Children's code (if the game is offered in the UK) | Guest play by default, optional nickname, no real names asked | Done; confirm whether you will offer it outside the US |
| Cookie consent banner | EU/UK ePrivacy rules | Not needed today: no cookies or tracking, storage only saves the game the player asked for | Done; recheck if analytics are ever added |
| Terms of use, including "not financial advice" | General practice; protects the organization | `TERMS-OF-USE-DRAFT.md`; in-game note now says "This is not financial advice" | Draft ready, needs review |
| Accessibility (WCAG 2.1 AA) | ADA Title II for public schools (deadline extended to April 26, 2027 for larger entities); schools often ask for a VPAT | `ACCESSIBILITY-STATEMENT-DRAFT.md`; keyboard dialogs, reduce-motion support, long timer option | Open: needs an accessibility audit before the statement is published |
| Named operator and contact | Every notice above | Not set | Open: choose who runs Capiture and how families reach you |
| Rights to the art, name and code | Copyright and trademark | Font and library credits in `licenses.txt`; art owner unknown; no LICENSE file; name not checked | Needs qualified review (see Ownership and licensing) |
| App store rules (only if you ship to the Apple or Google stores) | Apple Kids category; Google Families policy | Not applicable to the website | Recheck if you make a store app |

Sources: FTC amended COPPA rule (Federal Register, April 22, 2025); DOJ ADA Title II extension (Federal Register, April 20, 2026); California SOPIPA (Bus. & Prof. Code §§ 22584–22585); UK ICO Age Appropriate Design Code; UK ICO guidance on storage and access technologies.

## Before each release

- [ ] `npm test` passes
- [ ] `npm run test:accounts` passes
- [ ] `npm run build` passes
- [ ] `npm run content:report` reviewed for new hard-to-read text
- [ ] Play one full year on a phone-sized screen and a Chromebook-sized screen

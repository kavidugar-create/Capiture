# Capiture privacy facts

A plain list of what the game stores and sends, taken from the code on 2026-12-17. It is for a parent, school administrator or lawyer to review. It describes facts only and does not say what any law requires.

## Guest play (the public website)

- **Where data lives:** only in the player's own browser storage (`localStorage`). Nothing is sent to a game server.
- **What is stored** (keys in `src/lib/`):
  - `filife.save.v3`: nickname, character looks, story choices and money, lesson answers and FiCoin receipts, shop items.
  - `filife.daily.v1`: up to 400 visit dates (for the streak) and today's Daily Challenge answers.
  - `filife.league.v1`: up to 20 recent practice duels against the computer opponent.
  - `filife.tutorial`, `filife.onboarding`: whether the tours were seen.
  - Older save keys (`filife.save.v1`, `.v2`) are read once to upgrade old saves.
- **Who can see it:** anyone using the same browser profile, and browser extensions or apps with access to that storage.
- **Removing it:** Profile → clear guest data, or clearing the site's data in the browser. Profile can also download a backup copy.
- **Names:** the game suggests a default nickname and asks families to leave out real names, birthdays, contact details and real financial information. It does not check what is typed.

## What leaves the device

- **The host** (GitHub Pages today, or wherever the game is put) receives normal web requests, including the IP address and browser details. The game itself has no analytics, ads, tracking, chat or payments (checked: no payment, analytics or ad code in `src/`).
- **Fonts** are bundled with the game, not loaded from a font service.
- **Library "Learn more" links** open government sites (consumerfinance.gov, fdic.gov, investor.gov, sba.gov) only when the player clicks one. Those sites then get a normal web request.

## Local account edition (optional, runs on one computer)

Only used when someone starts `Start Capiture.command` on their own computer. It is not part of the public website.

- Runs only at `https://127.0.0.1` on that computer (`server/local.mjs`); other devices cannot reach it.
- Accounts need an invite code from the person running it.
- Stored in `accounts.sqlite` on that computer (`server/accounts.mjs`):
  - nickname;
  - password as a salted scrypt hash (the password itself is not stored);
  - the game save, encrypted with AES-256-GCM;
  - first answers to lesson questions (right or wrong);
  - sign-in sessions, which expire after at most one day;
  - a "privacy request" flag the player can set from Profile.
- Deleting the account removes its save, answers and sessions (database rows are deleted with secure delete on).

## Things a reviewer may want to look at

These are open questions, also listed in `LAUNCH-CHECKLIST.md`:

- Whether a nickname, saved progress or the local account edition counts as collecting personal information from children, and what notice or consent that needs where the game is used.
- What a school or nonprofit using it with students would need to tell parents.
- Whether the in-game privacy note (Profile → Privacy & game data) is clear enough for parents and for children.
- Whether lesson content is accurate and clearly framed as education, not financial advice.

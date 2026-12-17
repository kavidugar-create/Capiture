# Capiture data retention and security program (draft)

> **Draft for review.** The amended US children's privacy rule (COPPA, compliance date April 22, 2026) asks any operator that collects children's personal information to keep a **written data retention policy** and a **written information security program**. The public guest game collects no personal information on a server, but the optional local account edition stores nicknames, password hashes and saves. This document covers both, so it is ready if accounts are ever used with children. A lawyer should confirm whether and how the rule applies. Fill in every `[bracket]`.

**Owner of this program:** [name and role] — the person responsible for privacy and security.
**Reviewed:** [date] · **Next review:** at least once a year, and before any change that collects new data.

## 1. What is kept, why, and for how long

| Data | Where | Why | How long | How it is deleted |
|---|---|---|---|---|
| Guest save: nickname, looks, choices, lesson answers, coins, shop items, visit dates, duel results | The player's own browser only | So the player can continue the game | Until the player clears it, or the browser clears site data | Profile → Clear guest data, or browser settings. We never receive it |
| Web requests (IP address, browser type) | The website host's logs | Delivering and protecting the website | The host's own log period: [check host, e.g. Cloudflare or GitHub] | Automatically by the host. We do not copy or analyse these logs |
| **Local account edition only:** nickname, salted password hash, encrypted save, first-answer results, privacy-request flag | `accounts.sqlite` on the one computer running it | Lets an invited player sign in and keep progress there | While the account is in use. [Set a limit, e.g. delete accounts unused for 12 months, or at the end of each program session] | Player: Profile → Delete account. Operator: [steps]. Rows are deleted with secure delete on |
| Local sign-in sessions | Same database | Keeps the player signed in | At most one day | Expire automatically; sign-out ends them |
| Invitation codes | Same computer | One-time sign-up | 24 hours or first use | Expire automatically |

**Rule:** we keep personal information only as long as needed for the purpose above, then delete it. We do not keep data "just in case", sell it, use it for ads, or build profiles of children.

## 2. Security safeguards in place

From the code (see `PRIVACY-FACTS.md`):

- No analytics, ads, chat, payments or third-party trackers in the game.
- Fonts and libraries are bundled; the game does not load code from other websites.
- Local account edition: reachable only at `127.0.0.1` on its own computer; invite-only sign-up; passwords stored as salted scrypt hashes; saves encrypted with AES-256-GCM; sessions expire within a day; the data folder lives outside the website.

## 3. Yearly risk review

At least once a year, and before adding any feature that sends or stores data, the owner checks:

- [ ] Does the game still collect nothing on a server? (search the code for network calls, analytics or new storage keys)
- [ ] Are dependencies up to date, and are there known security problems? (run `npm audit` only with the owner's approval, because it sends the dependency list to npm)
- [ ] Is the local account data folder protected (disk encryption, private folder permissions)?
- [ ] Do the privacy notice and the in-game privacy screen still match what the game does?
- [ ] Who can publish new versions of the website, and is their account protected with two-factor sign-in?

## 4. If something goes wrong

1. Stop the problem (take the site or local server offline if needed).
2. Write down what happened, when, and what data may be involved.
3. Tell [owner] and [organization lead] the same day.
4. Get qualified advice on who must be told (families, schools, regulators) and by when.
5. Fix the cause, then update this document.

## 5. Service providers

| Provider | What it does | What it can see |
|---|---|---|
| [Website host] | Serves the game files | Normal web request details (IP address, browser) |

Before adding any provider that would receive children's data, confirm in writing that it will protect the data and use it only for our purpose.

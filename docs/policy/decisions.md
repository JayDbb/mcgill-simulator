# Social decisions

Decided 2026-12-01 (project date) by the agent that built the server foundation. **Reviewer: pending.** An independent reviewer must approve each before its task is marked done. The tasktree owner should copy these into the parent detail files.

## SEC-301.1 Which social features to build locally

- **Options:** nothing until a policy and moderators exist; safety foundation only; everything in SPEC §15 Phase 3.
- **Choice:** build the foundation locally, all off by default: accounts and sessions, presence relay in rooms, block, report and mute, moderator actions, audit log and retention. Not here: chat (FEAT-302), notes (FEAT-303), leaderboard (FEAT-304), tag (FEAT-305) and the rest of FEAT-301. Mute is stored but has nothing to silence until chat exists.
- **How "off" is enforced:** `SERVER_SOCIAL_ENABLED` must be exactly `true`. Even then the server refuses any non-loopback host, because the only mailer prints links to the terminal. The game client calls the server only from the account and safety dialog, which is off by default and accepts only a loopback address (SEC-302.3, added later).
- **Reason:** safety tools must exist before anything people can abuse. Free text and persistent content carry the most risk, and other tasks own them.
- **Reverse:** delete `server/`, `src/net/`, the `tests/server-*` files, the `ws` packages and the `server` scripts. The client does not change.

## SEC-301.6 Opt-in or opt-out multiplayer

- **Options:** opt-in; opt-out.
- **Choice:** opt-in. `presenceOptIn` starts false for every account. The gateway refuses a connection until the person turns it on, and turning it off ends the connection.
- **Reason:** sharing presence is not needed to explore. Opting in is the cautious reading of the "highest level of confidentiality by default" rule and of the rule that location technology is not on by default (see `law25-review.md`; whether either applies to game-space positions is unverified). Moving from opt-in to opt-out later is a deliberate step; the reverse cannot undo exposure.
- **Reverse:** change the default in `server/auth.ts` after a recorded privacy review. Do not flip existing accounts without their consent.

## SEC-302.1 Magic links or passkeys

- **Options:** passkeys (WebAuthn); emailed magic links; emailed six-digit codes (the reference game, SPEC §8.4); McGill SSO.
- **Choice:** magic links, with a console or test mailer only. No external email is sent.
- **Reason:** links need only Node built-ins. Passkeys need WebAuthn verification (a new security-critical dependency or much new code), a stable domain, and a recovery path that usually returns to email. Short codes are easier to guess. McGill SSO needs institutional approval that does not exist.
- **Costs:** a real launch needs an email provider (a processor, possibly outside Quebec; see `law25-review.md`) and delivery protection. A link is not tied to the browser that asked for it, so someone could send their own link to another person and sign them into the sender's account. Fix this before any launch, for example with a second value held by the requesting browser.
- **Reverse:** add passkeys beside the `/api/auth/*` routes. Sessions, bans and accounts do not change.
- **Not decided here:** McGill eligibility. It is a separate field that nothing can set. An `@mcgill.ca` address must not be treated as verification without a decision and permission.

# FEAT-306 McGill chat, guest presence

Status: [Q]
Updated: 2026-12-02
Tasktree path: phases/p3-social/TASKTREE.md
Spec: SPEC.md §8.1, §8.2

Owner: Justin's lane. Brik is informed and does not take this task.

## Decision

The owner asked for this on 2026-12-01.

- Anyone in a room can see other players and be seen. A login is not required.
- Chat, nearby and campus, is only for an account whose address is `@mcgill.ca` or `@mail.mcgill.ca`.
- Compare the domain when the address is still in hand, at sign-in. Store the result on `mcgill_eligibility`. Do not store the raw address. The hash cannot be checked later.
- Accept only those two domains, after trimming and lower-casing. `alumni.mcgill.ca` and other subdomains do not qualify.
- A guest socket has an ephemeral id. It sends and receives positions. It cannot send chat.
- An account that is signed in but not a McGill address can still be in the room. The server refuses that account's chat.
- The existing hide-me setting still applies to accounts that turn presence off. Guests who join are visible.

## Done when

A guest client receives other poses and appears to them. A `@gmail.com` session can do the same and gets a refusal when it chats. A `@mcgill.ca` or `@mail.mcgill.ca` session can chat. Tests cover all three. Offline play still works with the server stopped.

## Verification

2026-12-02: typecheck, eslint, tests/server-mcgill-chat.test.ts (guest presence, non-McGill refuse, both McGill domains), gateway/storage/social client checks. Independent reviewer APPROVE after guest offline gate fix. Stays [Q] while REL-001 blocked.

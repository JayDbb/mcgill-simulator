# DRAFT retention schedule (SEC-301.5)

> **DRAFT. Engineering proposal, not legal advice.** The periods are not derived from a legal requirement. A person in charge must approve them. A test checks the numbers against `server/retention.ts`.

The server runs the retention job when it starts and every hour, also with social features off. `npm run server:cli -- retention` runs it by hand. **While the server is stopped, nothing is deleted** unless someone runs that command.

| Record | Deleted after | Setting | Counted from |
|---|---|---|---|
| Idle session | 14 days | `sessionIdleMs` | Last use. Every session also ends 30 days after sign-in |
| Closed report | 365 days | `closedReportMs` | When it was resolved. A report cited by a moderation action is also kept this long after that action, even if still open |
| Open report | 365 days | `openReportMs` | When it was filed, even if nobody reviewed it |
| Moderation audit event | 730 days | `auditMs` | The action |
| Expired or lifted ban | 365 days | `endedBanMs` | Expiry or lifting |
| Inactive account (not moderators) | 365 days | `inactiveAccountMs` | Last signed-in use. Its block and mute lists go with it |
| Idle guest device credential (FEAT-309) | 90 days | `deviceIdleMs` | Last use. A credential id, public key and random guest id; no name, email or IP |
| Database backup | 30 days | `BACKUP_KEEP_MS` | File time. Pruned only when the running server's job or the `backup` command runs |

| Record | Rule |
|---|---|
| Sign-in link record | Valid 15 minutes, deleted on use, replaced by a newer one, or removed at the next job |
| Active ban, including one with no end date | Kept while active, even after the account is deleted. Needs periodic human review (not built) |
| Moderator account | Removed by hand |
| Block and mute entries | Until removed or either account is deleted |
| Positions and movement | Never written to disk |
| IP addresses | Rate-limit memory only; cleared on restart or after the limit window by the hourly job |
| Server terminal output | Not rotated by the app. The local mailer prints sign-in links there. Whoever captures logs must set a period |

## One year after a decision (P-39.1 s. 11)

S.Q. 2021, c. 25, s. 109 adds to P-39.1 s. 11: "The information used to make such a decision is kept for at least one year following the decision." The rest of s. 11 was not read, so which decisions "such a decision" covers, and **whether it applies to moderation here, is unverified** ([law25-review.md](law25-review.md)). As a precaution, resolved reports (including dismissed ones) and reports cited by a ban are kept at least 365 days after the action.

Not covered, and to be settled before any launch:

- **Account deletion is immediate.** It removes the account record (display name, keyed email hash, sign-up details, lists) and the reporter's id on reports, even if a decision used them in the past year. Reports, audit events and bans remain.
- The inactive-account job can remove an account less than a year after a decision about it.
- A name reset does not keep the old name unless a report recorded it.
- If a moderator cites no report, whatever they used is kept only for its own period above.
- Automated movement checks and rate limits keep no record of what they used.
- A restore or manual database change can bypass all of this.

## Limits

- Deleted rows are overwritten (`secure_delete`) and the write-ahead log is truncated by the job. This does not erase copies made by the disk, filesystem or other tools.
- **30 days is not a guaranteed maximum for backups.** While the server is stopped, old backups stay unless someone runs `backup`; the `retention` command does not prune them.
- Backups made before a deletion keep the data until they are pruned. After a restore, run the retention job and reapply account deletions made since the backup; **there is no list of those deletions**, so this is a gap.
- Only files named like the app's backups, in the backup folder, are pruned. Copies moved elsewhere are not.
- A legal hold (keeping records for a complaint or investigation) is not supported.
- A confidentiality-incident register is separate from this app and needs its own period ([law25-review.md](law25-review.md)).

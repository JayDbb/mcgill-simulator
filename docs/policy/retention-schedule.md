# DRAFT retention schedule (SEC-301.5)

> **DRAFT. Engineering proposal, not legal advice.** The periods are not derived from a legal requirement. A person in charge must approve them. A test checks the numbers against `server/retention.ts`.

The server runs the retention job when it starts and every hour, also with social features off. `npm run server:cli -- retention` runs it by hand. **While the server is stopped, nothing is deleted** unless someone runs that command.

| Record | Deleted after | Setting | Counted from |
|---|---|---|---|
| Idle session | 14 days | `sessionIdleMs` | Last use. Every session also ends 30 days after sign-in |
| Closed report | 180 days | `closedReportMs` | When it was resolved |
| Open report | 365 days | `openReportMs` | When it was filed, even if nobody reviewed it |
| Moderation audit event | 730 days | `auditMs` | The action |
| Expired or lifted ban | 365 days | `endedBanMs` | Expiry or lifting |
| Inactive account (not moderators) | 365 days | `inactiveAccountMs` | Last signed-in use. Its block and mute lists go with it |
| Database backup | 30 days | `BACKUP_KEEP_MS` | File time. Pruned by the job and by each backup |

| Record | Rule |
|---|---|
| Sign-in link record | Valid 15 minutes, deleted on use, replaced by a newer one, or removed at the next job |
| Active ban, including one with no end date | Kept while active, even after the account is deleted. Needs periodic human review (not built) |
| Moderator account | Removed by hand |
| Block and mute entries | Until removed or either account is deleted |
| Positions and movement | Never written to disk |
| IP addresses | Rate-limit memory only; cleared on restart or after the limit window by the hourly job |
| Server terminal output | Not rotated by the app. The local mailer prints sign-in links there. Whoever captures logs must set a period |

## Limits

- Deleted rows are overwritten (`secure_delete`) and the write-ahead log is truncated by the job. This does not erase copies made by the disk, filesystem or other tools.
- Backups made before a deletion keep the data until they are pruned. After a restore, run the retention job and reapply account deletions made since the backup; **there is no list of those deletions**, so this is a gap.
- Only files named like the app's backups, in the backup folder, are pruned. Copies moved elsewhere are not.
- A legal hold (keeping records for a complaint or investigation) is not supported.
- A confidentiality-incident register is separate from this app and needs its own period ([law25-review.md](law25-review.md)).

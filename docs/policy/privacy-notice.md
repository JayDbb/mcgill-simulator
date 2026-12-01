# DRAFT privacy notice

> **DRAFT, version `draft-2026-12-01`. Not published, not in force, not legal advice.** No social service is offered. It needs legal review, a named person in charge, a French version and an interface that shows it.

McGill Simulator is an independent project. It is not a McGill University service and McGill has not endorsed it.

**Person in charge of personal information:** [name, title and contact: not yet appointed, OPS-900]

## Exploring without an account

The game works offline of our social server. It sends the social server nothing. [Web host logs: to be described once a host is chosen. None is.]

## If social features are ever turned on

| Information | Why | How it is kept |
|---|---|---|
| Email address | To send a sign-in link and to recognise your account | The address is used to send the link and is not saved. We keep a keyed hash of it. The local development mailer prints a masked address and the link to the operator's terminal |
| Random account id and display name | To show you to others and to handle blocks and reports | With your account. A report keeps the name you had when it was filed |
| Age statement (14 or older) and policy version | To record what you declared and which draft you saw | With your account |
| Sessions | To keep you signed in | Only a hash of the sign-in token, with times |
| Last time your account was used | To delete inactive accounts | With your account |
| Block and mute lists | To apply your choices | With your account |
| Reports | So moderators can act | Who reported whom, reason, your text, times. Do not put unnecessary personal details in the text |
| Moderation record and bans | To enforce rules and check moderators | Account ids, action, reason, moderator's note; bans also keep the keyed email hash |
| Your position and movement in the game | To show your avatar to others in your room | The latest second or so of movement is held in memory while you are connected, to check it. Never saved. It is a position in the game world, not your real location |
| IP address | To limit abuse | Held in memory for rate limits and connection limits. The server does not save or log it |

Presence is **off** until you turn it on. While on, others in your room see your display name, account id, avatar position and movement. Blocking hides you and the other person from each other; they may be able to tell. Anyone can run software that records what they receive.

Moderators see reports (including who filed them), account ids, names, restrictions and the moderation record. The operator of the server can read the database. We do not sell information or use it for advertising, analytics or profiling. No outside service provider receives it today; this notice must change before one does, including any provider outside Quebec.

## How long

See the [retention schedule](retention-schedule.md). Backups can keep deleted information. They are removed 30 days after they are made only while the server is running or its backup command is run, so they may last longer.

## Your choices

You can see and download your account data, change your name, turn presence off, sign out everywhere and delete your account. Deleting it removes the account, sessions and your lists, and removes your id from reports you filed (your report text stays). Reports about you, moderation records and bans stay for the periods in the schedule; a ban still applies if you sign up again with the same address.

You may ask for access to or correction of your information, withdraw consent, or complain, by contacting the person in charge. You may also contact the Commission d'accès à l'information du Québec. [Complaint process: not yet written.]

## Changes

A new version gets a new version name, and sign-in asks you to acknowledge it.

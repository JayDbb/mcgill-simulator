# DRAFT: Quebec private-sector privacy obligations (SEC-301.3)

> **DRAFT. Not legal advice.** Written by an AI agent, not reviewed by a lawyer. It does not certify compliance. SPEC §14.2 requires a named person to be responsible for the conclusions; **nobody is named** (OPS-900).

## Sources read (2026-12-01, project date)

1. **S1:** *An Act to modernize legislative provisions as regards the protection of personal information*, S.Q. 2021, c. 25 (Bill 64), English annual statute as assented to: https://www.publicationsduquebec.gouv.qc.ca/fileadmin/Fichiers_client/lois_et_reglements/LoisAnnuelles/en/2021/2021C25A.PDF. SHA-256 of the copy read: `d334679d66bc7dc2bc85b0053adba4820410c7de7350ae53335684747518f2e9`. Parts II (sections 100 onward, amending CQLR c. P-39.1) and section 175 (coming into force) were read in extracted text, only for the provisions cited below. Section numbers below are those of **P-39.1** unless marked "S1 s.".
2. **S2:** Commission d'accès à l'information (CAI), main changes made by Law 25 (French): https://www.cai.gouv.qc.ca/protection-renseignements-personnels/sujets-et-domaines-dinteret/principaux-changements-loi-25. Read through an automated page summary.
3. **S3:** CAI, confidentiality incidents and security measures (French): https://www.cai.gouv.qc.ca/protection-renseignements-personnels/information-entreprises-privees/incidents-confidentialite-mesures-securite-entreprises. Read through an automated page summary.

**Not read:** the current consolidated text of P-39.1. LégisQuébec refused the automated request (HTTP 403). S1 is the 2021 amending Act, so **later amendments are not reflected**. No regulation was read, including the one on confidentiality incidents that S3 names (CQLR c. A-2.1, r. 3.1). Sections of P-39.1 that S1 did not replace (for example the general security duty) were not read. No court or CAI decision was read. Federal law (including PIPEDA and anti-spam law) and law outside Quebec were not researched.

## The first question is open

P-39.1 applies to a person "carrying on an enterprise". **Unverified:** whether this unincorporated, non-commercial student or fan project is one. That turns on the Civil Code definition and facts about the operator, which were not researched. The code is built as if the Act applies.

## Obligations found, and what the code does

"State here" says what the local code does. It never means an obligation is met.

| P-39.1 | Summary of the cited text (S1) | State here | Gap before any launch |
|---|---|---|---|
| s. 3.1 | The enterprise is responsible; the person with highest authority is in charge of protecting personal information unless delegated in writing; title and contact are published | Placeholders in the privacy notice | **Name the person** (OPS-900) |
| s. 3.2 | Governance policies and practices: keeping and destruction, staff roles, complaints; proportionate, approved by the person in charge, with information published | Retention schedule draft | Roles and complaints process not written or approved |
| s. 3.3, 3.4 | Privacy impact assessment for a project to acquire, develop or overhaul an information system involving personal information; consult the person in charge from the outset; support portability | `GET /api/me/export` returns JSON | **No assessment has been done.** Local development started before a person in charge was named |
| s. 3.5 to 3.8 | On a confidentiality incident: reduce harm; if risk of serious injury, promptly notify the CAI and affected people; assess with the person in charge; keep a register | Nothing | No incident plan or register. S3 says register entries are kept at least five years from awareness (regulation not read). The register is **not** the audit log and is not covered by the app's retention |
| s. 4.1 | Personal information of a minor under 14 is not collected from them without consent of the parent or tutor, unless clearly for the minor's benefit | Sign-up requires a self-declared 14+ | Self-declaration verifies nothing; sufficiency **unverified** |
| s. 4, 5 (S1 ss. 104, 105) | Determine purposes before collecting; collect only what is necessary | Email kept only as a keyed hash; no positions, IP addresses or chat stored | Have the purposes reviewed |
| s. 8 | At collection, state purposes, means, access and rectification rights, right to withdraw, and where applicable third parties and possible transfer outside Quebec | Privacy notice draft | No interface shows it. No French version |
| s. 8.1 | Before using technology that identifies, locates or profiles, say so and how to activate those functions | Presence is off until turned on | **Unverified** whether in-game positions or names count. S2 states such functions cannot be on by default |
| s. 8.2 | Publish a confidentiality policy in clear language when collecting by technological means, and notices of changes | Draft only | Nothing is published |
| s. 9.1 | A public technological product with privacy settings defaults to the most confidential level (browser cookies excepted) | Social off; presence opt-in | Review any future setting |
| s. 11 (S1 s. 109) | S1 adds: "The information used to make such a decision is kept for at least one year following the decision." It also replaces "file" with "personal information" in s. 11. **The rest of s. 11, which says what "such a decision" is, was not read** | Resolved and cited reports kept at least 365 days after the action; audit events 730 days; bans 365 days after they end | **Applicability to moderation is unverified.** Immediate account deletion, the inactive-account job and name resets can remove information sooner (see the [retention schedule](retention-schedule.md)). How this fits with deletion requests and s. 23 needs legal advice |
| s. 12 | Use only for the purposes collected, with listed exceptions; express consent for sensitive information | No secondary use in code | Report text can contain sensitive information |
| s. 12.1 | Duties for decisions based exclusively on automated processing | Bans are manual. Movement checks and rate limits act automatically and can drop poses or disconnect | **Unverified** whether those are such decisions |
| s. 13, 14 | No disclosure to third parties without consent or a legal basis; consent is clear, free, informed, specific, requested separately in writing; parental consent under 14 | No third parties | Whether the single sign-up acknowledgement is valid consent is **unverified** |
| s. 17 | Before communicating personal information outside Quebec, or having it kept there, do an assessment and sign a written agreement | Runs on a local machine | Any host, email provider or backup outside Quebec triggers this |
| s. 18.3 | Service providers: written mandate with protection, use and destruction terms | No providers | Needed for any host or email provider |
| s. 23 | When purposes are achieved, destroy or anonymize, subject to legal retention periods | Hourly retention job | The periods are engineering proposals, not legally derived. Anonymization is not used (S2 mentions regulatory criteria, not read) |
| s. 27, 28, 28.1 | Access, copy, structured portability, rectification; ceasing dissemination or de-indexing | Export, name change, account deletion | Reports about a person are not in their export; whether and when they must be is **unverified**. No process to find a person who has no account, or for 28.1 requests |
| s. 30, 32 | Requests go to the person in charge, who replies in writing within 30 days | Nothing | Needs a person and a contact address |
| s. 90.12 | Maximum administrative penalty: $50,000 for a natural person; otherwise $10,000,000 or 2% of worldwide turnover if greater | Not applicable to code | Reason to get real advice |

**Coming into force (S1 s. 175):** 22 September 2023 in general. Exceptions read: S1 s. 103, as far as it enacts ss. 3.1 and 3.5 to 3.8, came into force on 22 September 2022 (s. 175(2)); the third paragraph of s. 27 (structured portability) on 22 September 2024 (s. 175(3)). Other exceptions in s. 175 were not checked provision by provision.

## Questions for a person

1. Does the Act apply to this operator at all?
2. Who is the person in charge?
3. Do game-space positions, display names, keyed email hashes or random account ids count as personal information? This draft treats the hashes and ids as personal information.
4. Is keeping a ban's email hash after account deletion lawful, and for how long?
5. Is 14+ self-declaration enough, or must under-18 users be handled differently under other law?
6. Does the one-year rule in s. 11 cover moderation decisions? If so, must account deletion wait or keep some information?

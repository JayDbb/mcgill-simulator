# DRAFT age rules

> **DRAFT. Not in force, not legal advice.**

- **Exploring** needs no account and collects no age.
- **Accounts and every social feature** are for people **14 or older**. This is a proposed product rule, not a finding that 14 is enough under every law.
- **Why 14:** P-39.1 s. 4.1, as enacted by S.Q. 2021, c. 25, s. 104, bars collecting personal information from a minor under 14 without consent of the person having parental authority or the tutor, unless clearly for the minor's benefit. Section 14 gives consent rules by the same age (source S1 in [law25-review.md](law25-review.md)). We have no way to get or verify parental consent, so under-14s are excluded.
- **What the code does:** sign-up requires `ageAtLeast14: true` and stores when it was declared. No birth date or identity document is collected. **This is self-declaration, not verification.**
- **If we learn an account holder is under 14:** a moderator bans the account; a person then decides how to delete the data, including the ban's email hash. [No command deletes another person's account yet.]

## Open (OPS-900)

Whether self-declaration is sufficient; extra protections or different rules for 14 to 17; laws elsewhere if the service is reachable outside Quebec (not researched); wording a 14-year-old can understand, in English and French.

/**
 * FEAT-306.1: McGill chat eligibility from the address at sign-in.
 * Only `@mcgill.ca` and `@mail.mcgill.ca` qualify. Other McGill subdomains do not.
 * Call while the raw address is still in hand; store only the result on the user.
 */
export function mcgillEligibilityFromEmail(email: string): "verified" | "unverified" {
  const at = email.trim().toLowerCase().lastIndexOf("@");
  if (at < 0) return "unverified";
  const domain = email.trim().toLowerCase().slice(at + 1);
  return domain === "mcgill.ca" || domain === "mail.mcgill.ca" ? "verified" : "unverified";
}

/** Sign-in link delivery. No implementation sends external email. */
export interface Mailer {
  sendSignInLink(to: string, link: string): Promise<void>;
}

/** For local use: prints the link to this terminal. Anyone who reads the log can sign in with it. */
export const consoleMailer: Mailer = {
  async sendSignInLink(to, link) {
    const [local = "", domain = ""] = to.split("@");
    console.log(`[local mailer, nothing was sent] sign-in link for ${local.slice(0, 1)}***@${domain}: ${link}`);
  },
};

export class MemoryMailer implements Mailer {
  readonly sent: { to: string; link: string }[] = [];

  async sendSignInLink(to: string, link: string): Promise<void> {
    this.sent.push({ to, link });
  }
}

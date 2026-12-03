import nodemailer from "nodemailer";
import type { Config } from "./config.ts";

/** Sign-in link delivery. */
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

/** Uses SMTP when configured; local development keeps the convenient console mailer. */
export function createMailer(config: Config): Mailer {
  if (!config.smtpHost) return consoleMailer;
  const transport = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpSecure,
    ...(config.smtpUser ? { auth: { user: config.smtpUser, pass: config.smtpPassword } } : {}),
  });
  return {
    async sendSignInLink(to, link) {
      await transport.sendMail({
        from: config.smtpFrom,
        to,
        subject: "Your McGill Simulator sign-in link",
        text: `Use this link to sign in to McGill Simulator. It expires in 15 minutes and can be used once:\n\n${link}\n`,
        html: `<p>Use this link to sign in to McGill Simulator. It expires in 15 minutes and can be used once:</p><p><a href="${link}">Sign in</a></p>`,
      });
    },
  };
}

export class MemoryMailer implements Mailer {
  readonly sent: { to: string; link: string }[] = [];

  async sendSignInLink(to: string, link: string): Promise<void> {
    this.sent.push({ to, link });
  }
}

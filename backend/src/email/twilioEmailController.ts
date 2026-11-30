import sgMail from "@sendgrid/mail";
import fs from "fs";
import { ENV } from "../utils/config/envConfig";

let isConfigured = false;

const configureSendGrid = (): void => {
  if (isConfigured) return;

  const apiKey = ENV.TWILIO_SENDGRID_API_KEY;
  if (!apiKey) {
    throw new Error("TWILIO_SENDGRID_API_KEY is not configured");
  }

  sgMail.setApiKey(apiKey);
  isConfigured = true;
};

export const getVerifiedFromEmail = (): string => {
  const fromEmail = (ENV.TWILIO_FROM_EMAIL || ENV.SMTP_FROM_EMAIL || "").trim();
  if (!fromEmail) {
    throw new Error("TWILIO_FROM_EMAIL or SMTP_FROM_EMAIL must be configured");
  }
  return fromEmail;
};

export const parseEmailAddress = (value?: string): string | undefined => {
  if (!value) return undefined;
  const trimmed = value.trim();
  const match = trimmed.match(/<([^>]+)>/);
  return (match?.[1] || trimmed).trim();
};

export interface SendTwilioEmailOptions {
  to: string;
  fromName?: string;
  replyTo?: string;
  subject: string;
  html: string;
  attachments?: Array<{
    filename: string;
    path: string;
    contentType?: string;
  }>;
}

const sendEmail = async (options: SendTwilioEmailOptions) => {
  configureSendGrid();

  const verifiedFromEmail = getVerifiedFromEmail();
  const replyTo = (options.replyTo || ENV.TWILIO_REPLY_TO || "").trim();

  const msg: sgMail.MailDataRequired = {
    to: options.to,
    from: {
      email: verifiedFromEmail,
      name: options.fromName || ENV.SMTP_FROM_NAME || ENV.WEB_NAME,
    },
    subject: options.subject,
    html: options.html,
  };

  if (replyTo && replyTo.toLowerCase() !== verifiedFromEmail.toLowerCase()) {
    msg.replyTo = replyTo;
  }

  if (options.attachments?.length) {
    msg.attachments = options.attachments.map((attachment) => ({
      content: fs.readFileSync(attachment.path).toString("base64"),
      filename: attachment.filename,
      type: attachment.contentType || "application/octet-stream",
      disposition: "attachment",
    }));
  }

  const [response] = await sgMail.send(msg);
  return response;
};

export default {
  sendEmail,
  getVerifiedFromEmail,
  parseEmailAddress,
};
